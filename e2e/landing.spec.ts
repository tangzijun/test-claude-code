import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test("should display the landing page for unauthenticated users", async ({
    page,
  }) => {
    await page.goto("/");

    // Should show the main heading
    await expect(
      page.getByRole("heading", { name: /Build Custom AI Skills/i })
    ).toBeVisible();

    // Should show the tagline
    await expect(
      page.getByText(/Create personalized AI assistants/i)
    ).toBeVisible();

    // Should show feature cards
    await expect(page.getByText("Custom Skills")).toBeVisible();
    await expect(page.getByText("Knowledge Base")).toBeVisible();
    await expect(page.getByText("Multi-Model")).toBeVisible();

    // Should show Sign In button in header
    await expect(
      page.getByRole("link", { name: /Sign In/i }).first()
    ).toBeVisible();

    // Should show Get Started button
    await expect(
      page.getByRole("link", { name: /Get Started/i })
    ).toBeVisible();
  });

  test("should have correct page title", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/AI Skills Chat/i);
  });

  test("Sign In link should navigate to login page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Sign In/i }).first().click();
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test("Get Started link should navigate to login page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Get Started/i }).click();
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
