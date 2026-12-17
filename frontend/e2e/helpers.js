import { expect } from '@playwright/test';

/** Seeded demo client (backend/seed/data.js). Demo-only credentials, not a real customer. */
export const DEMO_CLIENT = { email: 'user@pkhosting.com', password: 'User@123' };

/**
 * Domain names whose mock availability is fixed (backend/utils/domainAvailability.js decides by a hash):
 * checked once and written down here so the tests do not depend on luck.
 */
export const DOMAINS = {
  available: 'lahorebakery', // .pk, .com.pk, .com, .net, .org all free
  takenPk: 'sialkotsports.pk', // hashes into the "taken" bucket
  reserved: 'google.pk', // reserved name
};

/** A new, unique test account for tests that change data, so they do not affect each other. */
export const newUser = (label) => {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return { name: `E2E ${label}`, email: `e2e-${label}-${id}@example.test`, password: 'E2eTest123' };
};

/** Parse "Rs 3,899" / "PKR 3,899" style text into a number. */
export const rupees = (text) => Number(String(text).replace(/[^0-9.]/g, ''));

export async function signUp(page, user) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(user.name);
  await page.getByLabel('Email address').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password').fill(user.password);
  await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function logIn(page, { email, password }) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

/** Search on the homepage hero and wait for the results card. */
export async function searchDomain(page, query) {
  await page.getByRole('textbox', { name: 'Domain name' }).fill(query);
  await page.getByRole('button', { name: 'Search Domain' }).click();
}

export const resultRow = (page, domain) =>
  page.getByRole('listitem').filter({ has: page.getByText(domain, { exact: true }) }).first();
