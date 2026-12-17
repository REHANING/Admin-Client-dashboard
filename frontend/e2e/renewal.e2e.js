// Renewal: the seeded demo client has demo-store.com expiring in 18 days with auto-renew OFF (demo seed
// data, not a real customer). The client must see it coming up, and turning auto-renew on must stick.
import { test, expect } from './fixtures.js';
import { DEMO_CLIENT, logIn } from './helpers.js';

const DOMAIN = 'demo-store.com';

test.describe('Renewal', () => {
  test.beforeEach(async ({ page }) => {
    await logIn(page, DEMO_CLIENT);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('a domain expiring soon is shown on the overview and in billing, with a manual-renewal warning', async ({ page }) => {
    const panel = page.getByRole('region', { name: 'Upcoming renewals' });
    const item = panel.getByRole('listitem').filter({ hasText: DOMAIN });
    await expect(item).toBeVisible();
    await expect(item).toContainText(/1[78] days left/); // 18 days, or 17 around midnight
    await expect(item).toContainText('Auto-renew off: renew manually');

    await page.goto('/dashboard/billing');
    const upcoming = page.getByRole('listitem').filter({ hasText: DOMAIN });
    await expect(upcoming).toContainText('manual renewal');
  });

  test('turning auto-renew on is saved and removes the warning everywhere; turning it off brings it back', async ({ page }) => {
    await page.goto('/dashboard/domains');
    const toggle = page.getByRole('switch', { name: `Auto-renew ${DOMAIN}` });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(page.getByText(`Auto-renew enabled for ${DOMAIN}`)).toBeVisible();

    // Saved on the server, not only on screen: still on after a full reload.
    await page.reload();
    await expect(page.getByRole('switch', { name: `Auto-renew ${DOMAIN}` })).toHaveAttribute('aria-checked', 'true');

    await page.goto('/dashboard');
    const item = page.getByRole('region', { name: 'Upcoming renewals' }).getByRole('listitem').filter({ hasText: DOMAIN });
    await expect(item).toContainText('Auto-renew on');
    await page.goto('/dashboard/billing');
    await expect(page.getByRole('listitem').filter({ hasText: DOMAIN })).toContainText('auto-renews');

    // Back to the seeded state, and the warning returns.
    await page.goto('/dashboard/domains');
    await page.getByRole('switch', { name: `Auto-renew ${DOMAIN}` }).click();
    await expect(page.getByText(`Auto-renew disabled for ${DOMAIN}`)).toBeVisible();
    await page.goto('/dashboard');
    await expect(page.getByRole('region', { name: 'Upcoming renewals' }).getByRole('listitem').filter({ hasText: DOMAIN })).toContainText('renew manually');
  });
});
