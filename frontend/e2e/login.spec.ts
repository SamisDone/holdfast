import { expect, test } from "@playwright/test";
import { logIn } from "./pages";
import { PASSWORD } from "./stack";

test("a partner logs in, sees the products and logs out", async ({ page, context }) => {
  await logIn(page, "alice");
  await expect(page).toHaveURL("/products");
  await expect(page.getByRole("row", { name: "LADDER-3M" })).toContainText("119.00");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  expect(await context.cookies()).toEqual([]);

  await page.goBack();
  await expect(page).toHaveURL("/login");
});

test("anyone can read how it works before logging in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "How it works" }).click();

  await expect(page.getByRole("heading", { name: "How Holdfast works" })).toBeVisible();
  await page.getByRole("link", { name: "Go to products" }).click();
  await expect(page).toHaveURL("/login");
});

test("a wrong password shows a message and keeps the username", async ({ page }) => {
  await logIn(page, "alice", "not-the-password");

  await expect(page.getByText("Wrong username or password.")).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveValue("alice");
  await expect(page.getByLabel("Password")).toHaveValue("");
});

test.describe("after too many failed logins", () => {
  // An address of its own, so this test does not block the others.
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "203.0.113.50" } });

  test("the right password is refused for a while", async ({ page }) => {
    await page.goto("/login");
    for (let i = 0; i < 10; i++) {
      await page.getByLabel("Username").fill("alice");
      await page.getByLabel("Password").fill("not-the-password");
      const answer = page.waitForResponse((response) => response.request().method() === "POST");
      await page.getByRole("button", { name: "Log in" }).click();
      await answer;
      await expect(page.getByLabel("Password")).toHaveValue("");
    }

    await logIn(page, "alice");

    await expect(page.getByText("Too many failed logins.")).toBeVisible();
  });
});

test("an account without a partner is told why it cannot order", async ({ page }) => {
  await logIn(page, "staff");

  await expect(page.getByText("not linked to a partner")).toBeVisible();
});

test("a missing or rejected token leads to login", async ({ page, context }) => {
  await page.goto("/orders");
  await expect(page).toHaveURL("/login");

  await logIn(page, "alice");
  await expect(page).toHaveURL("/products");
  const [cookie] = await context.cookies();
  await context.addCookies([{ ...cookie, value: "0".repeat(40) }]);
  await page.goto("/products");
  await expect(page).toHaveURL("/login");
});

test("the token and the internal cost never reach browser code", async ({ page, context }) => {
  const bodies: Promise<string>[] = [];
  const hosts = new Set<string>();
  page.on("response", (response) => {
    hosts.add(new URL(response.url()).host);
    bodies.push(response.text().catch(() => ""));
  });

  await logIn(page, "alice");
  await expect(page.getByRole("table")).toBeVisible();
  await page.waitForResponse("**/api/products");

  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(await page.evaluate(() => document.cookie)).toBe("");
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  const received = (await Promise.all(bodies)).join("\n");
  expect(received).toContain("LADDER-3M");
  expect(received).not.toContain(cookie.value);
  expect(received).not.toContain("internal_cost");
  expect([...hosts]).toEqual(["localhost:3100"]);
});

test("a login sent from another origin is refused", async ({ request }) => {
  for (const origin of ["https://evil.example", "null", undefined]) {
    const response = await request.post("/login", {
      headers: origin ? { origin } : {},
      form: { username: "alice", password: PASSWORD },
    });
    expect(response.status()).toBe(403);
  }
});
