/**
 * Fallback content used when the API is unreachable or a CMS key is missing.
 * The UI always merges live data OVER these defaults, so deleting/renaming a
 * setting in the admin never leaves a blank or broken section.
 */
export const FALLBACK_CONFIG = {
  siteName: 'PKHosting',
  heroTitle: 'Fast, Secure & Reliable Web Hosting in Pakistan',
  heroSubtitle:
    'Launch your website with free SSL, NVMe SSD storage, 1-click staging and 24/7 local support.',
  heroCtaText: 'Get Started Now',
  heroCtaLink: '/#pricing',
  promoBannerActive: true,
  promoBannerText: '🔥 Limited-time offer: big savings on all hosting plans!',
  promoBannerLink: '/#pricing',
  promoEndsAt: '',
  announcementActive: false,
  announcementText: '',
  supportPhone: '',
  supportEmail: '',
  whatsappNumber: '',
  supportHours: '24/7/365',
  officeAddress: 'Lahore, Punjab, Pakistan',
  uptimeGuarantee: '99.9%',
  moneyBackDays: 30,
  footerText: `© ${new Date().getFullYear()} PKHosting. All rights reserved.`,
  socialLinks: {},
  maintenanceMode: false,
  privacyContactEmail: 'privacy@pkhosting.com',
  companyLegalName: 'PK Hosting',
  policyVersion: '2026-11',
  policyLastUpdated: '30 November 2026',
};

export const FALLBACK_DOMAINS = [
  { _id: 'fb-com', tld: '.com', registerPricePKR: 3299, billingCycleYears: 1 },
  { _id: 'fb-pk', tld: '.pk', registerPricePKR: 3899, billingCycleYears: 2 },
  { _id: 'fb-compk', tld: '.com.pk', registerPricePKR: 3899, billingCycleYears: 2 },
  { _id: 'fb-orgpk', tld: '.org.pk', registerPricePKR: 3899, billingCycleYears: 2 },
  { _id: 'fb-netpk', tld: '.net.pk', registerPricePKR: 3899, billingCycleYears: 2 },
];

const sharedSpecs = (websitesCount, storageSSD, emailAccounts, backupRetentionDays, freeDomain) => ({
  websitesCount, storageSSD, bandwidth: -1, emailAccounts, backupRetentionDays, freeSSL: true, freeDomain,
});

/** Shown read-only (ordering disabled) when the API is down. */
export const FALLBACK_PLANS = [
  { _id: 'fb-1', name: 'Personal Hosting', category: 'shared', tagline: 'Everything you need to launch your first website', monthlyPricePKR: 499, yearlyPricePKR: 4490, originalPricePKR: 6990, specs: sharedSpecs(1, 20, 10, 7, false), features: [], isFallback: true },
  { _id: 'fb-2', name: 'Business Hosting', category: 'shared', tagline: 'The best choice for growing businesses', monthlyPricePKR: 1299, yearlyPricePKR: 11990, originalPricePKR: 19990, specs: sharedSpecs(10, 50, 50, 14, true), features: [], isPopular: true, isFallback: true },
  { _id: 'fb-3', name: 'Professional Hosting', category: 'shared', tagline: 'Maximum power for high-traffic websites', monthlyPricePKR: 2499, yearlyPricePKR: 23990, originalPricePKR: 39990, specs: sharedSpecs(-1, 100, -1, 30, true), features: [], isFallback: true },
];
