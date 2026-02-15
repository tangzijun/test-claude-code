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

test.describe("Chat (requires auth)", () => {
  test.skip(
    () => !process.env.TEST_AUTH_CONFIGURED,
    "Skipped: TEST_AUTH_CONFIGURED not set"
  );

  test("should display skill selection page", async ({ page }) => {
    await page.goto("/chat");
    await expect(
      page.getByRole("heading", { name: /Start a New Chat/i })
    ).toBeVisible();
    await expect(
      page.getByText(/Select a skill to begin/i)
    ).toBeVisible();
  });

  test("should create a new conversation when selecting a skill", async ({
    page,
  }) => {
    await page.goto("/chat");

    // Click the first skill's Start Chat button
    await page.getByRole("button", { name: /Start Chat/i }).first().click();

    // Should redirect to a conversation page
    await expect(page).toHaveURL(/\/chat\/.+/);

    // Should show the empty conversation prompt
    await expect(page.getByText(/Start a conversation/i)).toBeVisible();

    // Should show message input
    await expect(
      page.getByPlaceholder(/Type a message/i)
    ).toBeVisible();

    // Should show Send button
    await expect(
      page.getByRole("button", { name: /Send/i })
    ).toBeVisible();
  });

  test("should show chat sidebar with New Chat button", async ({ page }) => {
    await page.goto("/chat");
    await expect(
      page.getByRole("link", { name: /New Chat/i })
    ).toBeVisible();
  });

  test("should send a message and receive AI response", async ({ page }) => {
    test.skip(
      () => !process.env.AI_GATEWAY_API_KEY,
      "Skipped: AI_GATEWAY_API_KEY not set"
    );

    await page.goto("/chat");

    // Select first skill
    await page.getByRole("button", { name: /Start Chat/i }).first().click();
    await expect(page).toHaveURL(/\/chat\/.+/);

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

    await page.goto("/chat");
    await page.getByRole("button", { name: /Start Chat/i }).first().click();
    await expect(page).toHaveURL(/\/chat\/.+/);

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
