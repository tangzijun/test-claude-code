import { test, expect } from "@playwright/test";

/**
 * Chat E2E tests.
 *
 * These tests require:
 * 1. Authenticated session
 * 2. At least one skill created
 * 3. Valid AI Gateway API key for streaming tests
 *
 * Set TEST_AUTH_CONFIGURED=true to enable.
 */

test.describe("Org Conversations (requires auth)", () => {
  test.skip(
    () => !process.env.TEST_AUTH_CONFIGURED,
    "Skipped: TEST_AUTH_CONFIGURED not set"
  );

  test("should redirect console to the current org agents page", async ({ page }) => {
    await page.goto("/console");
    await expect(page).toHaveURL(/\/orgs\/.+\/agents$/);
    await expect(
      page.getByRole("heading", { name: /企业 Agent/i })
    ).toBeVisible();
  });

  test("should open an agent detail page from the org agents list", async ({
    page,
  }) => {
    await page.goto("/console");
    const firstCard = page.locator(".cursor-pointer").first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();

    await expect(page).toHaveURL(/\/orgs\/.+\/agents\/.+/);
    await expect(
      page.getByRole("button", { name: /开始对话/i })
    ).toBeVisible();
  });

  test("should send a message and receive AI response", async ({ page }) => {
    test.skip(
      () => !process.env.AI_GATEWAY_API_KEY,
      "Skipped: AI_GATEWAY_API_KEY not set"
    );

    await page.goto("/console");
    await page.locator(".cursor-pointer").first().click();
    await page.getByRole("button", { name: /开始对话/i }).click();
    await expect(page).toHaveURL(/\/orgs\/.+\/conversations\/.+/);

    // Type and send a message
    const input = page.getByPlaceholder(/Type a message/i);
    await input.fill("Hello, this is a test message.");
    await page.getByRole("button", { name: /Send/i }).click();

    // User message should appear
    await expect(page.getByText("Hello, this is a test message.")).toBeVisible();

    // Wait for AI response (may take a few seconds)
    await expect(
      page.locator('[class*="bg-muted"]').last()
    ).toBeVisible({ timeout: 30000 });
  });

  test("should show conversation in sidebar after sending message", async ({
    page,
  }) => {
    test.skip(
      () => !process.env.AI_GATEWAY_API_KEY,
      "Skipped: AI_GATEWAY_API_KEY not set"
    );

    await page.goto("/console");
    await page.locator(".cursor-pointer").first().click();
    await page.getByRole("button", { name: /开始对话/i }).click();
    await expect(page).toHaveURL(/\/orgs\/.+\/conversations\/.+/);

    const input = page.getByPlaceholder(/Type a message/i);
    await input.fill("Test conversation title");
    await page.getByRole("button", { name: /Send/i }).click();

    // After page reload, conversation should appear in sidebar
    await page.reload();
    await expect(page.getByText("Test conversation title")).toBeVisible({
      timeout: 10000,
    });
  });
});
