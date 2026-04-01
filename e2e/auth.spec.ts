import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("login page should display OAuth buttons", async ({ page }) => {
    await page.goto("/auth/login");

    // Should show welcome message
    await expect(
      page.getByRole("heading", { name: /Welcome to AI Skills Chat/i })
    ).toBeVisible();

    // Should show description
    await expect(
      page.getByText(/Sign in to create custom AI skills/i)
    ).toBeVisible();

    // Should show GitHub OAuth button
    await expect(
      page.getByRole("button", { name: /Continue with GitHub/i })
    ).toBeVisible();

    // Should show Google OAuth button
    await expect(
      page.getByRole("button", { name: /Continue with Google/i })
    ).toBeVisible();
  });

  test("protected routes should redirect to login", async ({ page }) => {
    // Console should redirect to login
    await page.goto("/console");
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test("org route should redirect to login", async ({ page }) => {
    // Org agents page should redirect to login
    await page.goto("/orgs/test-org/agents");
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
