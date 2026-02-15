import { test, expect } from "@playwright/test";

/**
 * Dashboard E2E tests.
 *
 * These tests require an authenticated session. To run them:
 * 1. Configure .env.local with valid Supabase credentials
 * 2. Create a test user in Supabase
 * 3. Set up auth state via storageState (see setup below)
 *
 * For now, these tests document expected behavior and serve as
 * a test plan for manual or CI testing with proper auth setup.
 */

test.describe("Dashboard (requires auth)", () => {
  // Skip if no auth is configured
  test.skip(
    () => !process.env.TEST_AUTH_CONFIGURED,
    "Skipped: TEST_AUTH_CONFIGURED not set"
  );

  test("should display My Skills heading", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /My Skills/i })
    ).toBeVisible();
  });

  test("should show empty state when no skills exist", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByText(/No skills yet/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Create Your First Skill/i })
    ).toBeVisible();
  });

  test("should navigate to create skill page", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByRole("link", { name: /Create Skill/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/skills\/new/);
  });

  test("create skill form should have required fields", async ({ page }) => {
    await page.goto("/dashboard/skills/new");

    await expect(page.getByLabel(/Name/i)).toBeVisible();
    await expect(page.getByLabel(/Description/i)).toBeVisible();
    await expect(page.getByLabel(/System Prompt/i)).toBeVisible();
    await expect(page.getByText(/Model/i)).toBeVisible();
    await expect(page.getByText(/Temperature/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Create Skill/i })
    ).toBeVisible();
  });

  test("should create a new skill", async ({ page }) => {
    await page.goto("/dashboard/skills/new");

    await page.getByLabel(/Name/i).fill("Test Skill");
    await page.getByLabel(/Description/i).fill("A test skill for E2E testing");
    await page.getByLabel(/System Prompt/i).fill("You are a helpful test assistant.");

    await page.getByRole("button", { name: /Create Skill/i }).click();

    // Should redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/);
    // Should show the new skill card
    await expect(page.getByText("Test Skill")).toBeVisible();
  });

  test("should edit an existing skill", async ({ page }) => {
    await page.goto("/dashboard");

    // Click Edit on the first skill
    await page.getByRole("link", { name: /Edit/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/skills\/.+/);

    // Should show Edit Skill heading
    await expect(
      page.getByRole("heading", { name: /Edit Skill/i })
    ).toBeVisible();

    // Should show Knowledge Base Documents section
    await expect(
      page.getByRole("heading", { name: /Knowledge Base Documents/i })
    ).toBeVisible();
  });

  test("should delete a skill with confirmation", async ({ page }) => {
    await page.goto("/dashboard");

    // Click delete icon button
    const deleteButton = page.locator("button.text-destructive").first();
    await deleteButton.click();

    // Confirmation dialog should appear
    await expect(page.getByText(/Are you sure you want to delete/i)).toBeVisible();

    // Cancel should close dialog
    await page.getByRole("button", { name: /Cancel/i }).click();
    await expect(page.getByText(/Are you sure you want to delete/i)).not.toBeVisible();
  });
});
