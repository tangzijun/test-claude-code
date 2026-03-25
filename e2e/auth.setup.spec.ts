import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { test, expect } from "@playwright/test";

const storageStatePath =
  process.env.PLAYWRIGHT_STORAGE_STATE || "playwright/.auth/user.json";

test.describe("Playwright auth setup", () => {
  test("save authenticated browser state", async ({ page, context, baseURL }) => {
    test.setTimeout(15 * 60 * 1000);

    await mkdir(dirname(storageStatePath), { recursive: true });

    await page.goto("/auth/login");

    console.log("");
    console.log("Playwright auth setup");
    console.log(`Base URL: ${baseURL}`);
    console.log(`Storage state path: ${storageStatePath}`);
    console.log("Please complete login in the opened browser window.");
    console.log("After login succeeds and you leave /auth/login, the session will be saved automatically.");
    console.log("");

    await page.waitForURL((url) => !url.pathname.startsWith("/auth/login"), {
      timeout: 0,
    });
    await page.waitForTimeout(1500);

    await expect(page).not.toHaveURL(/\/auth\/login/);
    await context.storageState({ path: storageStatePath });

    console.log(`Saved authenticated storage state to ${storageStatePath}`);
  });
});
