/**
 * Simulated WHOIS / DNS / SSL lookups. Results are deterministic per domain so
 * repeated checks look consistent. Swap these for real backend endpoints later:
 * the UI only depends on the returned shapes.
 */
import { hashString } from './format';

const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmtDate = (d) => d.toISOString().slice(0, 10);

const REGISTRARS = ['PKHosting Registrar', 'Namecheap, Inc.', 'GoDaddy.com, LLC', 'Tucows Domains Inc.'];
const NS_PROVIDERS = ['pkhosting.com', 'cloudflare.com', 'domaincontrol.com'];

export async function simulateWhois(domain) {
  await sleep(700 + Math.random() * 500);
  const h = hashString(domain);
  const registered = h % 100 >= 25 || domain.split('.')[0].length <= 3;
  if (!registered) return { domain, registered: false };

  const isPk = domain.endsWith('.pk');
  const created = new Date(Date.UTC(2006 + (h % 18), h % 12, 1 + (h % 27)));
  const expires = new Date(Date.now() + ((h % 700) + 30) * DAY);
  const provider = NS_PROVIDERS[h % NS_PROVIDERS.length];

  return {
    domain,
    registered: true,
    registrar: isPk ? 'PKNIC (via accredited registrar)' : REGISTRARS[h % REGISTRARS.length],
    createdOn: fmtDate(created),
    updatedOn: fmtDate(new Date(Date.now() - (h % 200) * DAY)),
    expiresOn: fmtDate(expires),
    status: ['clientTransferProhibited', 'clientUpdateProhibited'],
    nameservers: [`ns1.${provider}`, `ns2.${provider}`],
    dnssec: h % 3 === 0 ? 'signed' : 'unsigned',
  };
}

export const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'];
export const DNS_LOCATIONS = [
  { city: 'Lahore', country: 'Pakistan' },
  { city: 'Karachi', country: 'Pakistan' },
  { city: 'Islamabad', country: 'Pakistan' },
  { city: 'Dubai', country: 'UAE' },
  { city: 'Frankfurt', country: 'Germany' },
  { city: 'London', country: 'UK' },
  { city: 'New York', country: 'USA' },
  { city: 'Singapore', country: 'Singapore' },
];

const dnsValue = (domain, type, h) => {
  switch (type) {
    case 'A': return `104.21.${h % 255}.${(h >> 8) % 255}`;
    case 'AAAA': return `2606:4700:3030::${(h % 65535).toString(16)}`;
    case 'CNAME': return `${domain}.cdn.pkhosting.com`;
    case 'MX': return `10 mail.${domain}`;
    case 'TXT': return 'v=spf1 include:_spf.pkhosting.com ~all';
    case 'NS': return `ns1.${NS_PROVIDERS[h % NS_PROVIDERS.length]}`;
    default: return '-';
  }
};

/** Calls onResult(locationIndex, result) as each location "responds". */
export async function simulateDnsPropagation(domain, type, onResult) {
  const h = hashString(`${domain}:${type}`);
  const pendingIndex = h % 5 === 0 ? (h % DNS_LOCATIONS.length) : -1; // ~20%: one location still propagating
  await Promise.all(
    DNS_LOCATIONS.map(async (loc, i) => {
      await sleep(300 + ((h >> i) % 9) * 120);
      const resolved = i !== pendingIndex;
      onResult(i, { resolved, value: resolved ? dnsValue(domain, type, h) : null, ms: 12 + ((h >> (i + 2)) % 180) });
    })
  );
}

export async function simulateSsl(domain) {
  await sleep(800 + Math.random() * 500);
  const h = hashString(`ssl:${domain}`);
  if (h % 10 === 0) return { domain, hasSsl: false };

  const validFrom = new Date(Date.now() - (h % 75) * DAY);
  const validTo = new Date(validFrom.getTime() + 90 * DAY);
  const daysRemaining = Math.ceil((validTo - Date.now()) / DAY);

  return {
    domain,
    hasSsl: true,
    valid: daysRemaining > 0,
    issuer: h % 3 === 0 ? 'Sectigo RSA Domain Validation CA' : "Let's Encrypt (R11)",
    commonName: domain,
    sans: [domain, `www.${domain}`],
    validFrom: fmtDate(validFrom),
    validTo: fmtDate(validTo),
    daysRemaining,
    protocol: 'TLS 1.3',
    keyType: h % 2 ? 'RSA 2048-bit' : 'ECDSA P-256',
    grade: daysRemaining > 14 ? 'A+' : 'A',
    chainComplete: true,
  };
}
