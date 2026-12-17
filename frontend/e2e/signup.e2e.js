// Signup: a visitor creates an account and lands in the client area; bad input is caught.
import { test, expect } from './fixtures.js';
import { newUser, signUp, DEMO_CLIENT } from './helpers.js';

test.describe('Signup', () => {
  test('a new visitor creates an account and lands in the client area', async ({ page }) => {
    const user = newUser('signup');
    await signUp(page, user);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Logged in: the account survives a reload (session kept), and the register page is no longer offered.
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/register');
    await expect(page).not.toHaveURL(/\/register/);
  });

  test('empty form shows what is missing and creates nothing', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Please enter your full name')).toBeVisible();
    await expect(page.getByText('Please enter a valid email')).toBeVisible();
    await expect(page.getByText('Password does not meet the requirements')).toBeVisible();
    await expect(page.getByText('Please accept the Terms of Service and Privacy Policy to continue')).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test('weak password, mismatched confirmation and missing consent are refused', async ({ page }) => {
    const user = newUser('weak');
    await page.goto('/register');
    await page.getByLabel('Full name').fill(user.name);
    await page.getByLabel('Email address').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByLabel('Confirm password').fill('different');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Password does not meet the requirements')).toBeVisible();
    await expect(page.getByText('Passwords do not match')).toBeVisible();
    await expect(page.getByText('Please accept the Terms of Service and Privacy Policy to continue')).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test('an email that already has an account is refused with a clear message', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Full name').fill('E2E Duplicate');
    await page.getByLabel('Email address').fill(DEMO_CLIENT.email);
    await page.getByLabel('Password', { exact: true }).fill('E2eTest123');
    await page.getByLabel('Confirm password').fill('E2eTest123');
    await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('alert')).toContainText('already exists');
    await expect(page).toHaveURL(/\/register/);
  });
});
