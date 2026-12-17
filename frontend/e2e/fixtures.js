// Shared test setup: a first-time visitor sees the cookie banner, which can cover buttons at the bottom of the
// screen. Like a real visitor, the tests answer it ("Reject all") whenever it appears.
import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, provide) => {
    const banner = page.getByRole('region', { name: 'Cookie consent' });
    await page.addLocatorHandler(banner, async () => {
      await banner.getByRole('button', { name: 'Reject all' }).click();
    });
    await provide(page);
  },
});

export { expect };
