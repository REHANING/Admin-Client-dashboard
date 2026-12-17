// Domain search on the homepage: available and taken names, prices, extension pills and bad input.
import { test, expect } from './fixtures.js';
import { DOMAINS, resultRow, searchDomain, rupees } from './helpers.js';

test.describe('Domain search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('an available .pk name is shown first with its price and a Register button', async ({ page }) => {
    const domain = `${DOMAINS.available}.pk`;
    await searchDomain(page, domain);

    await expect(page.getByRole('heading', { name: `Results for “${DOMAINS.available}”` })).toBeVisible();
    const first = page.getByRole('listitem').filter({ hasText: /Available!|Taken/ }).first();
    await expect(first).toContainText(domain); // exact match comes first
    await expect(first).toContainText('Available!');
    await expect(first.getByRole('button', { name: 'Register' })).toBeVisible();
    // .pk is sold in 2-year blocks: the price must say so.
    await expect(first).toContainText(/Rs\s?3,899/);
    await expect(first).toContainText('/2 yrs');
  });

  test('a taken name is marked Taken and cannot be registered', async ({ page }) => {
    await searchDomain(page, DOMAINS.takenPk);
    const row = resultRow(page, DOMAINS.takenPk);
    await expect(row).toContainText('Taken');
    await expect(row.getByRole('button', { name: 'Register' })).toHaveCount(0);
  });

  test('reserved names are taken on every extension', async ({ page }) => {
    await searchDomain(page, DOMAINS.reserved);
    const rows = page.getByRole('listitem').filter({ hasText: /^google\./ });
    await expect(rows.first()).toBeVisible();
    for (const row of await rows.all()) await expect(row).toContainText('Taken');
  });

  test('clicking an extension pill searches that extension', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Domain name' }).fill(DOMAINS.available);
    await page.getByRole('button', { name: /^\.com\b/ }).first().click();
    const first = page.getByRole('listitem').filter({ hasText: /Available!|Taken/ }).first();
    await expect(first).toContainText(`${DOMAINS.available}.com`);
  });

  test('the price shown in results matches the price on the extension pill', async ({ page }) => {
    const pill = page.getByRole('button', { name: /^\.com\.pk\b/ }).first();
    const pillPrice = rupees((await pill.innerText()).match(/Rs\s?[\d,]+(?!.*Rs)/s)[0]);
    await searchDomain(page, `${DOMAINS.available}.com.pk`);
    const row = resultRow(page, `${DOMAINS.available}.com.pk`);
    await expect(row).toContainText('Available!');
    const rowText = await row.innerText();
    const prices = [...rowText.matchAll(/Rs\s?([\d,]+)/g)].map((m) => rupees(m[1]));
    expect(prices.at(-1)).toBe(pillPrice); // last price in the row is the current (not crossed-out) one
  });

  test('invalid characters and unsupported extensions show a clear error', async ({ page }) => {
    await searchDomain(page, 'my shop!.pk');
    await expect(page.getByText(/may only contain letters, numbers and hyphens/)).toBeVisible();

    await searchDomain(page, `${DOMAINS.available}.xyz`);
    await expect(page.getByText(/We don't offer "\.xyz" yet/)).toBeVisible();
  });
});
