import { expect, type Page } from "@playwright/test";
import { PASSWORD } from "./stack";

export const ALICE = "e2e/.auth/alice.json";
export const BOB = "e2e/.auth/bob.json";

export async function logIn(page: Page, username: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export function quantityOf(page: Page, sku: string) {
  return page.getByLabel(`Quantity of ${sku}`);
}

export function availableOf(page: Page, sku: string) {
  return page.getByRole("row", { name: sku }).getByRole("cell").nth(3);
}

export function placeOrderButton(page: Page) {
  return page.getByRole("button", { name: "Place order" });
}

/** Orders through the products page and returns the new order's id. */
export async function placeOrder(page: Page, sku: string, quantity: number) {
  await page.goto("/products");
  await quantityOf(page, sku).fill(String(quantity));
  await placeOrderButton(page).click();
  await expect(page).toHaveURL(/\/orders\/\d+$/);
  return page.url().split("/").at(-1)!;
}
