// Checkout: domain and hosting orders from search/pricing to a paid order in the client area.
// Payment is mocked in the demo ("Demo mode: your service activates immediately"); no real money or gateway.
// Each test uses its own new account, so orders never mix with other tests.
import { test, expect } from './fixtures.js';
import { E2E_API_PORT } from '../playwright.config.js';
import { logIn, newUser, resultRow, rupees, searchDomain, signUp } from './helpers.js';

const API = `http://localhost:${E2E_API_PORT}/api`;
const dialog = (page) => page.getByRole('dialog');
/**
 * What the server actually charged, to the paisa. The screen rounds to whole rupees, so a small difference
 * (like the Rs 32,990 vs Rs 32,989.86 seen on the live site) is only visible here.
 */
const chargedAmounts = async (page, request) => {
  const token = await page.evaluate(() => localStorage.getItem('pk_token'));
  const res = await request.get(`${API}/client/subscriptions`, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).data.map((s) => ({ domain: s.domainName, type: s.type, amount: s.pricePaidPKR }));
};
const totalDue = async (page) => rupees(await dialog(page).getByText('Total due today').locator('xpath=following-sibling::*[1]').innerText());

test.describe('Checkout', () => {
  test('domain order: search → register → pay with JazzCash → order and invoice show the same total', async ({ page, request }) => {
    const domain = 'islamabadtutors.pk';
    await signUp(page, newUser('domain-order'));

    await page.goto('/');
    await searchDomain(page, domain);
    await resultRow(page, domain).getByRole('button', { name: 'Register' }).click();

    await expect(dialog(page).getByRole('heading', { name: 'Domain Registration' })).toBeVisible();
    await expect(dialog(page)).toContainText(new RegExp(`${domain.replaceAll('.', '\\.')}\\s*Available!`));
    const total = await totalDue(page);
    expect(total).toBe(3899);

    await dialog(page).getByRole('button', { name: /Continue to payment/ }).click();
    // A wrong wallet number is caught before anything is charged.
    await page.locator('#pay-mobile').fill('12345');
    await dialog(page).getByRole('button', { name: /^Pay / }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('Enter a valid mobile number');

    await page.locator('#pay-mobile').fill('0300-1234567');
    await expect(dialog(page).getByRole('button', { name: /^Pay / })).toContainText(/Rs\s?3,899/);
    await dialog(page).getByRole('button', { name: /^Pay / }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Payment successful!' })).toBeVisible();
    await dialog(page).getByRole('button', { name: /Go to Client Area/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // The amount charged must equal the checkout total, in the order list and on the invoice.
    await page.goto('/dashboard/billing');
    const row = page.getByRole('row').filter({ hasText: domain });
    await expect(row).toBeVisible();
    expect(rupees(await row.getByRole('cell').nth(4).innerText())).toBe(total);
    await row.getByRole('button', { name: 'Invoice' }).click();
    const invoice = page.getByRole('dialog');
    await expect(invoice).toContainText('PAID');
    expect(rupees(await invoice.getByText('Total paid').locator('xpath=following-sibling::*[1]').innerText())).toBe(total);
    expect(await chargedAmounts(page, request)).toEqual([{ domain, type: 'domain', amount: total }]);

    // Once bought, the same name is no longer offered to anyone.
    await page.goto('/');
    await searchDomain(page, domain);
    await expect(resultRow(page, domain)).toContainText('Taken');
  });

  test('hosting order: monthly plan plus a domain, paid by card; both orders add up to the checkout total', async ({ page, request }) => {
    await signUp(page, newUser('hosting-order'));
    await page.goto('/#pricing');

    const card = page.getByRole('article').filter({ has: page.getByRole('button', { name: 'Order Now' }) }).first();
    const planName = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    await card.getByRole('button', { name: 'Order Now' }).click();
    await expect(dialog(page).getByRole('heading', { name: planName })).toBeVisible();

    await dialog(page).getByText('Monthly', { exact: true }).click();
    const domainField = dialog(page).getByRole('textbox', { name: 'Domain for your hosting' });
    await domainField.fill('e2eshop.pk');
    await dialog(page).getByRole('button', { name: 'Check', exact: true }).click();
    await dialog(page).getByText(/is available! Register it too/).click();
    await expect(dialog(page)).toContainText('Domain registration: e2eshop.pk');
    const total = await totalDue(page);

    await dialog(page).getByRole('button', { name: /Continue to payment/ }).click();
    await dialog(page).getByText('Debit / Credit Card', { exact: true }).click();
    await page.locator('#pay-name').fill('E2E TEST');
    await page.locator('#pay-card').fill('4242 4242 4242 4242');
    await page.locator('#pay-exp').fill('13/40'); // invalid month
    await page.locator('#pay-cvc').fill('123');
    await dialog(page).getByRole('button', { name: /^Pay / }).click();
    await expect(dialog(page).getByRole('alert')).toContainText('Expiry must be in MM/YY format');

    await page.locator('#pay-exp').fill('12/40');
    await dialog(page).getByRole('button', { name: /^Pay / }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Payment successful!' })).toBeVisible();
    await dialog(page).getByRole('button', { name: /Go to Client Area/ }).click();

    await page.goto('/dashboard/billing');
    const hostingRow = page.getByRole('row').filter({ hasText: `${planName} (1 month)` });
    const domainRow = page.getByRole('row').filter({ hasText: '.pk Domain Registration' });
    await expect(hostingRow).toBeVisible();
    await expect(domainRow).toBeVisible();
    const charged = rupees(await hostingRow.getByRole('cell').nth(4).innerText()) + rupees(await domainRow.getByRole('cell').nth(4).innerText());
    expect(charged).toBe(total);
    const exact = await chargedAmounts(page, request);
    expect(exact).toHaveLength(2);
    expect(exact.reduce((sum, o) => sum + o.amount, 0)).toBe(total);
  });

  test('a visitor who is not logged in keeps the order through login', async ({ page, request }) => {
    const user = newUser('guest-order');
    const res = await request.post(`${API}/auth/register`, { data: { ...user, acceptTerms: true } });
    expect(res.ok()).toBeTruthy();

    const domain = 'quettadryfruit.pk';
    await page.goto('/');
    await searchDomain(page, domain);
    await resultRow(page, domain).getByRole('button', { name: 'Register' }).click();
    await dialog(page).getByRole('button', { name: /Log in to continue/ }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('Log in to complete your order. Your cart is saved.')).toBeVisible();
    await logIn(page, user);

    // The checkout opens again with the same domain, ready for payment.
    await expect(dialog(page).getByRole('heading', { name: 'Domain Registration' })).toBeVisible();
    await expect(dialog(page)).toContainText(new RegExp(`${domain.replaceAll('.', '\\.')}\\s*Available!`));
    await expect(dialog(page).getByRole('button', { name: /Continue to payment/ })).toBeVisible();
  });
});
