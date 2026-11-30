/**
 * Default website content (SiteConfig). Single source of truth used by:
 *   - the seeder (initial content)
 *   - POST /api/admin/site-config/reset ("Reset to Default PKHosting Content")
 *   - bulk updates, which can create a missing default key on older databases
 *
 * isSystem: true → the frontend depends on this key; it can be edited but not
 * deleted or retyped from the admin CMS.
 * Contact details are placeholders: replace them from the Admin dashboard.
 */
const SITE_DEFAULTS = [
  // Hero
  { key: 'heroTitle', section: 'hero', type: 'string', isSystem: true, label: 'Hero title', value: 'Fast, Secure & Reliable Web Hosting in Pakistan' },
  { key: 'heroSubtitle', section: 'hero', type: 'text', isSystem: true, label: 'Hero subtitle', value: 'Launch your website with free SSL, NVMe SSD storage, 1-click staging and 24/7 local support. Plans start at just Rs 4,490/year.' },
  { key: 'heroCtaText', section: 'hero', type: 'string', isSystem: true, label: 'Hero button text', value: 'Get Started Now' },
  { key: 'heroCtaLink', section: 'hero', type: 'url', isSystem: true, label: 'Hero button link', value: '/#pricing' },

  // Promo bar
  { key: 'promoBannerActive', section: 'promo', type: 'boolean', isSystem: true, label: 'Show promo bar', value: true },
  { key: 'promoBannerText', section: 'promo', type: 'string', isSystem: true, label: 'Promo banner text', value: '🔥 Black Friday Sale: Up to 40% OFF on all hosting plans. Limited time only!' },
  { key: 'promoBannerLink', section: 'promo', type: 'url', label: 'Promo banner link', value: '/#pricing' },
  { key: 'promoEndsAt', section: 'promo', type: 'string', label: 'Promo end date (ISO)', value: '2026-12-02T23:59:59+05:00' },

  // Announcement strip
  { key: 'announcementActive', section: 'announcement', type: 'boolean', isSystem: true, label: 'Show announcement bar', value: true },
  { key: 'announcementText', section: 'announcement', type: 'string', label: 'Announcement text', value: 'New: 1-click staging environments are now available on Business & Professional plans.' },

  // Support / contact
  { key: 'supportPhone', section: 'support', type: 'phone', isSystem: true, label: 'Support phone', value: '+92 300 0000000' },
  { key: 'supportEmail', section: 'support', type: 'email', isSystem: true, label: 'Support email', value: 'support@pkhosting.com' },
  { key: 'whatsappNumber', section: 'support', type: 'phone', label: 'WhatsApp number', value: '+92 300 0000000' },
  { key: 'supportHours', section: 'support', type: 'string', label: 'Support hours', value: '24/7/365' },
  { key: 'officeAddress', section: 'support', type: 'string', isSystem: true, label: 'Office address', value: 'Lahore, Punjab, Pakistan' },

  // Company / footer
  { key: 'siteName', section: 'general', type: 'string', isSystem: true, label: 'Site name', value: 'PKHosting' },
  { key: 'uptimeGuarantee', section: 'general', type: 'string', label: 'Uptime guarantee', value: '99.9%' },
  { key: 'moneyBackDays', section: 'general', type: 'number', label: 'Money-back guarantee (days)', value: 30 },
  { key: 'footerText', section: 'general', type: 'string', label: 'Footer copyright', value: '© 2026 PKHosting. All rights reserved.' },
  { key: 'socialLinks', section: 'general', type: 'json', label: 'Social links', value: { facebook: '', instagram: '', x: '', linkedin: '', youtube: '' } },

  // SEO
  { key: 'metaTitle', section: 'seo', type: 'string', label: 'Default meta title', value: 'PKHosting | Fast & Affordable Web Hosting in Pakistan' },
  { key: 'metaDescription', section: 'seo', type: 'text', label: 'Default meta description', value: 'Affordable shared hosting, Cloud VPS and .pk domains with free SSL, NVMe storage and 24/7 local support.' },

  // Legal & privacy
  { key: 'privacyContactEmail', section: 'legal', type: 'email', isSystem: true, label: 'Privacy / data-protection contact', value: 'privacy@pkhosting.com' },
  { key: 'policyVersion', section: 'legal', type: 'string', isSystem: true, label: 'Privacy & cookie policy version (change to re-ask consent)', value: '2026-11' },
  { key: 'policyLastUpdated', section: 'legal', type: 'string', isSystem: true, label: 'Policy last updated (shown on legal pages)', value: '30 November 2026' },
  { key: 'companyLegalName', section: 'legal', type: 'string', label: 'Legal entity name', value: 'PK Hosting' },

  // System
  { key: 'maintenanceMode', section: 'system', type: 'boolean', isSystem: true, isPublic: true, label: 'Maintenance mode', value: false },
  { key: 'internalNotes', section: 'system', type: 'text', isPublic: false, label: 'Internal admin notes', value: 'Not exposed via /api/public/site-config.' },
];

const SITE_DEFAULTS_BY_KEY = new Map(SITE_DEFAULTS.map((d) => [d.key, d]));

module.exports = { SITE_DEFAULTS, SITE_DEFAULTS_BY_KEY };
