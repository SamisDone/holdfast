import { chromium, expect, test, type Page } from "@playwright/test";
import { ALICE, BOB, placeOrderButton, quantityOf } from "./pages";
import { createProduct, runDjango } from "./stack";

test("two browsers order the last units at the same moment", async ({ baseURL, headless }, testInfo) => {
  const sku = await createProduct(5);
  const browsers = await Promise.all([chromium.launch({ headless }), chromium.launch({ headless })]);
  const pages = await Promise.all(
    [ALICE, BOB].map((storageState, i) => browsers[i].newPage({ baseURL, storageState })),
  );

  // Holds both requests back until the second one is sent, then lets them go together.
  let waiting = 0;
  let sendBoth = () => {};
  const bothSent = new Promise<void>((resolve) => (sendBoth = resolve));
  for (const page of pages) {
    await page.route("**/api/orders", async (route) => {
      waiting += 1;
      if (waiting === 2) sendBoth();
      await bothSent;
      await route.continue();
    });
    await page.goto("/products");
    await quantityOf(page, sku).fill("5");
  }
  await Promise.all(pages.map((page) => placeOrderButton(page).click()));

  const outcome = async (page: Page) => {
    const ordered = page.getByText("Status: Held");
    const refused = page.getByText(`Not enough stock: ${sku} (requested 5, available 0)`);
    await expect(ordered.or(refused)).toBeVisible();
    return (await ordered.isVisible()) ? "ordered" : "refused";
  };
  const outcomes = await Promise.all(pages.map(outcome));
  for (const [i, page] of pages.entries()) {
    await testInfo.attach(`${["alice", "bob"][i]}: ${outcomes[i]}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  }
  await Promise.all(browsers.map((browser) => browser.close()));

  expect(outcomes.sort()).toEqual(["ordered", "refused"]);
  expect(await runDjango(`print(OrderItem.objects.filter(product__sku="${sku}").count())`)).toBe("1");
});
