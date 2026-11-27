/**
 * Mock domain availability checker.
 * A domain is "taken" if it is already registered in our DB, is a reserved/
 * well-known name, or (deterministically) hashes into the "taken" bucket.
 * Replace `isRegisteredExternally` with a real registrar/WHOIS API (e.g. PKNIC
 * for .pk, a reseller API for gTLDs) when going live.
 */
const { Subscription } = require('../models');
const { hashString } = require('./domain');

const RESERVED = new Set([
  'google', 'facebook', 'youtube', 'amazon', 'microsoft', 'apple', 'twitter', 'instagram',
  'whatsapp', 'pkhosting', 'daraz', 'jazz', 'telenor', 'zong', 'ufone', 'hbl', 'meezan',
  'pakistan', 'gov', 'test', 'example', 'admin', 'mail', 'www',
]);

const isRegisteredExternally = (sld, fullDomain) => {
  if (RESERVED.has(sld)) return true;
  if (sld.length <= 3) return true; // short names are almost always gone
  return hashString(fullDomain) % 100 < 30; // ~30% of names "taken"
};

/**
 * @param {string} sld     second-level label, e.g. "mystore"
 * @param {Array}  extensions DomainExtension docs to check against
 * @returns {Promise<Array>} one result per extension
 */
const checkAvailability = async (sld, extensions) => {
  const fullDomains = extensions.map((ext) => `${sld}${ext.tld}`);
  const registered = await Subscription.find({ type: 'domain', domainName: { $in: fullDomains } })
    .select('domainName')
    .lean();
  const registeredSet = new Set(registered.map((r) => r.domainName));

  return extensions.map((ext) => {
    const domain = `${sld}${ext.tld}`;
    const available = !registeredSet.has(domain) && !isRegisteredExternally(sld, domain);
    return {
      domain,
      tld: ext.tld,
      available,
      registerPricePKR: ext.registerPricePKR,
      originalPricePKR: ext.originalPricePKR,
      renewPricePKR: ext.renewPricePKR,
      billingCycleYears: ext.billingCycleYears,
      promoBadge: ext.promoBadge,
    };
  });
};

const suggestionVariants = (sld) =>
  [`get${sld}`, `${sld}online`, `${sld}pk`, `my${sld}`, `${sld}hub`, `the${sld}`].filter((s) => s.length <= 63);

module.exports = { checkAvailability, suggestionVariants };
