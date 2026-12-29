import { expect, test } from "@playwright/test";
import { ALICE, BOB, logIn } from "./pages";

for (const [username, file] of [["alice", ALICE], ["bob", BOB]]) {
  test(`log in as ${username}`, async ({ page }) => {
    await logIn(page, username);
    await expect(page).toHaveURL("/products");
    await page.context().storageState({ path: file });
  });
}
