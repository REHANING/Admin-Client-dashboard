/**
 * Domain-name helpers (normalisation, splitting into SLD + TLD).
 */
const SLD_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const FULL_DOMAIN_REGEX = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

const normalizeDomain = (input = '') =>
  input
    .toString()
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');

const isValidDomain = (domain) => FULL_DOMAIN_REGEX.test(normalizeDomain(domain));
const isValidSld = (sld) => SLD_REGEX.test(sld);

/**
 * Splits "mystore.com.pk" into { sld: "mystore", tld: ".com.pk" } using the list
 * of known TLDs (longest match wins). Falls back to the last label.
 */
const splitDomain = (domain, knownTlds = []) => {
  const clean = normalizeDomain(domain);
  const sorted = [...knownTlds].sort((a, b) => b.length - a.length);
  const match = sorted.find((tld) => clean.endsWith(tld) && clean.length > tld.length);
  if (match) return { sld: clean.slice(0, -match.length), tld: match };

  const firstDot = clean.indexOf('.');
  if (firstDot === -1) return { sld: clean, tld: null };
  return { sld: clean.slice(0, firstDot), tld: clean.slice(firstDot) };
};

/** Small deterministic hash so the availability mock is stable between calls. */
const hashString = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
};

module.exports = { normalizeDomain, isValidDomain, isValidSld, splitDomain, hashString };
