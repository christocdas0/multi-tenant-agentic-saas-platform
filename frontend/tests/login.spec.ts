import { test, expect, Page } from '@playwright/test';

// ── E2E: Login flow ───────────────────────────────────────────────────────────
// Playwright coverage for the authentication flow.

test.describe('Login flow', () => {
  test('redirects to /login when unauthenticated', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /sign in/i }).click();
    // Zod validation fires before API call
    await expect(page.getByText(/invalid email/i)).toBeVisible();
  });

  test('logs in successfully and lands on dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@platform.test');
    await page.getByLabel(/password/i).fill('testpassword');
    await page.getByRole('button', { name: /sign in/i }).click();

    // After login, should redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Welcome back/i)).toBeVisible();
  });

  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('wrong@test.com');
    await page.getByLabel(/password/i).fill('wrongpass');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  });
});

// ── E2E: Language switcher ────────────────────────────────────────────────────
test.describe('i18n', () => {
  test('switches to Arabic (RTL)', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.getByText('عربي').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });
});

async function loginAs(page: Page, _role: string) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill('admin@platform.test');
  await page.getByLabel(/password/i).fill('testpassword');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/);
}
