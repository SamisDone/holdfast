import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { ALICE, availableOf, BOB, placeOrder, placeOrderButton, quantityOf } from "./pages";
import { createProduct, endHoldIn, runDjango } from "./stack";

test.use({ storageState: ALICE });

test("order, confirm and download the invoice", async ({ page }) => {
  const sku = await createProduct(5);
  const id = await placeOrder(page, sku, 2);
  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);

  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Status: Confirmed")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download invoice" }).click();

  expect((await download).suggestedFilename()).toBe(`order-${id}.pdf`);
  const pdf = await readFile(await (await download).path());
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  expect(await runDjango(`print(Product.objects.get(sku="${sku}").on_hand)`)).toBe("3");
});

test("two products go into one order", async ({ page }) => {
  const [first, second] = await Promise.all([createProduct(5), createProduct(5)]);
  await page.goto("/products");
  await quantityOf(page, first).fill("1");
  await quantityOf(page, second).fill("2");
  await placeOrderButton(page).click();

  await expect(page.getByRole("row", { name: `${first} 1 10.00` })).toBeVisible();
  await expect(page.getByRole("row", { name: `${second} 2 10.00` })).toBeVisible();
});

test("cancelling gives the units back", async ({ page }) => {
  const sku = await createProduct(5);
  await placeOrder(page, sku, 5);

  let sendCancel = () => {};
  const held = new Promise<void>((resolve) => (sendCancel = resolve));
  await page.route("**/cancel", async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Confirm" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancelling" })).toBeDisabled();
  sendCancel();

  await expect(page.getByText("Status: Cancelled")).toBeVisible();
  await page.getByRole("link", { name: "Products" }).click();
  await expect(availableOf(page, sku)).toHaveText("5");
});

test("not enough stock is explained and the choices are kept", async ({ page }) => {
  const sku = await createProduct(5);
  await page.goto("/products");
  await quantityOf(page, sku).fill("5");
  await quantityOf(page, "GLOVE-L").fill("3");
  await runDjango(`Product.objects.filter(sku="${sku}").update(on_hand=2)`);
  await placeOrderButton(page).click();

  await expect(page.getByText(`Not enough stock: ${sku} (requested 5, available 2)`)).toBeVisible();
  await expect(availableOf(page, sku)).toHaveText("2");
  await expect(quantityOf(page, sku)).toHaveValue("5");
  await expect(quantityOf(page, "GLOVE-L")).toHaveValue("3");
});

test("an expired hold can no longer be confirmed", async ({ page }) => {
  const sku = await createProduct(5);
  const id = await placeOrder(page, sku, 5);
  await endHoldIn(id, 8);
  await page.reload();
  await expect(page.getByRole("timer")).toHaveText(/^0:0\d$/);

  const reload = page.waitForRequest(`**/api/orders/${id}`);
  await expect(page.getByText("The hold has run out")).toBeVisible({ timeout: 15_000 });
  await reload;
  await expect(page.getByRole("button", { name: "Confirm" })).not.toBeEnabled();

  await page.getByRole("link", { name: "Products" }).click();
  await expect(availableOf(page, sku)).toHaveText("5");
});

test("the server refuses a hold that ended while the page was offline", async ({ page }) => {
  const id = await placeOrder(page, await createProduct(5), 1);
  await page.route(`**/api/orders/${id}`, (route) => route.abort());
  await endHoldIn(id, -1);

  await page.getByRole("button", { name: "Confirm" }).click();

  await expect(page.getByText("The hold on this order has expired.")).toBeVisible();
});

test("a wrong computer clock does not change the countdown", async ({ page }) => {
  await page.addInitScript(() => {
    const now = Date.now;
    Date.now = () => now() + 3 * 60 * 60 * 1000;
    globalThis.Date = new Proxy(Date, {
      construct: (target, args) => (args.length ? new target(...(args as [])) : new target(target.now())),
    });
  });
  await placeOrder(page, await createProduct(5), 1);

  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);
  await expect(page.getByRole("button", { name: "Confirm" })).toBeEnabled();
});

test("availability refreshes while the page is open", async ({ page }) => {
  const sku = await createProduct(5);
  await page.goto("/products");
  await quantityOf(page, sku).fill("2");
  await runDjango(`Product.objects.filter(sku="${sku}").update(on_hand=44)`);

  await expect(availableOf(page, sku)).toHaveText("44");
  await expect(quantityOf(page, sku)).toHaveValue("2");
});

test("a quantity typed before the page has finished loading is kept", async ({ page }) => {
  const sku = await createProduct(5);
  let finishLoading = () => {};
  const loading = new Promise<void>((resolve) => (finishLoading = resolve));
  await page.route("**/_next/**/*.js*", async (route) => {
    await loading;
    await route.continue();
  });
  await page.goto("/products", { waitUntil: "commit" });
  await quantityOf(page, sku).fill("2");
  await expect(placeOrderButton(page)).toBeDisabled();
  finishLoading();
  await placeOrderButton(page).click();

  await expect(page.getByRole("row", { name: `${sku} 2 10.00` })).toBeVisible();
});

test("a lost connection does not claim that nothing was ordered", async ({ page }) => {
  const sku = await createProduct(5);
  await page.goto("/products");
  await quantityOf(page, sku).fill("1");
  await page.route("**/api/**", (route) => route.abort());
  await placeOrderButton(page).click();

  await expect(page.getByText("Check your orders before trying again.")).toBeVisible();
  await expect(quantityOf(page, sku)).toHaveValue("1");
});

test("a slow invoice stops being checked and can be retried", async ({ page }) => {
  await page.clock.install();
  let ready = false;
  await page.route("**/invoice", (route) => route.fulfill({ status: ready ? 200 : 404 }));
  await placeOrder(page, await createProduct(5), 1);
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Preparing invoice")).toBeVisible();

  const checkAgain = page.getByRole("button", { name: "Check again" });
  await expect(async () => {
    await page.clock.runFor(2_000);
    await expect(checkAgain).toBeVisible({ timeout: 50 });
  }).toPass({ intervals: [10] });

  ready = true;
  await checkAgain.click();
  await expect(page.getByRole("link", { name: "Download invoice" })).toBeVisible();
});

test("the order list has pages", async ({ page }) => {
  const sku = await createProduct(5);
  await runDjango(`
alice = User.objects.get(username="alice")
product = Product.objects.get(sku="${sku}")
for _ in range(51):
    order = Order.objects.create(partner=alice.partner, created_by=alice, status="CANCELLED", hold_expires_at=timezone.now())
    order.items.create(product=product, quantity=1, unit_price=1)
`);
  await page.goto("/orders");
  await expect(page.getByRole("row")).toHaveCount(51);
  await expect(page.getByRole("cell", { name: "Cancelled" }).first()).toBeVisible();

  await page.getByRole("link", { name: "Older" }).click();
  await expect(page).toHaveURL("/orders?page=2");
  await expect(page.getByText("Page 2")).toBeVisible();
});

test("the whole order can be placed and confirmed by keyboard", async ({ page }) => {
  const sku = await createProduct(5);
  await page.goto("/products");
  await quantityOf(page, sku).focus();
  await page.keyboard.type("1");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/orders\/\d+$/);

  const confirm = page.getByRole("button", { name: "Confirm" });
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(confirm).toBeFocused({ timeout: 50 });
  }).toPass({ intervals: [10] });
  await page.keyboard.press("Enter");

  await expect(page.getByText("Status: Confirmed")).toBeFocused();
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  test("no screen scrolls sideways", async ({ page }) => {
    const sku = await createProduct(5);
    const sidewaysScroll = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    await page.goto("/products");
    await expect(quantityOf(page, sku)).toBeVisible();
    expect(await sidewaysScroll()).toBe(0);
    await placeOrder(page, sku, 1);
    expect(await sidewaysScroll()).toBe(0);
    await page.goto("/orders");
    await expect(page.getByRole("table")).toBeVisible();
    expect(await sidewaysScroll()).toBe(0);
    await page.getByRole("link", { name: "How it works" }).click();
    await expect(page.getByRole("heading", { name: "How Holdfast works" })).toBeVisible();
    expect(await sidewaysScroll()).toBe(0);
  });
});

test.describe("another partner's order", () => {
  test("Bob gets a 404 for every request on Alice's order", async ({ page, browser, baseURL }) => {
    const id = await placeOrder(page, await createProduct(5), 1);

    const bob = await browser.newContext({ storageState: BOB, extraHTTPHeaders: { origin: baseURL! } });
    const bobsPage = await bob.newPage();
    expect((await bobsPage.goto(`/orders/${id}`))?.status()).toBe(404);
    await expect(bobsPage.getByText("This page does not exist.")).toBeVisible();
    const responses = await Promise.all([
      bob.request.get(`/api/orders/${id}`),
      bob.request.post(`/api/orders/${id}/confirm`),
      bob.request.post(`/api/orders/${id}/cancel`),
      bob.request.get(`/api/orders/${id}/invoice`),
    ]);
    expect(responses.map((response) => response.status())).toEqual([404, 404, 404, 404]);
    await bob.close();

    await page.reload();
    await expect(page.getByText("Status: Held")).toBeVisible();
  });
});
