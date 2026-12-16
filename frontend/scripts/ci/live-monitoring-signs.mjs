// Looks for public signs of error monitoring on a live page. Read-only: normal GET requests, like a browser.
//   node frontend/scripts/ci/live-monitoring-signs.mjs https://www.pkhosting.com/
// It can only see what is public: the CSP header and the page's HTML and JavaScript files.
const url = process.argv[2] || 'https://www.pkhosting.com/';
const res = await fetch(url);
const html = await res.text();
console.log(`GET ${url} -> ${res.status}`);

const csp = res.headers.get('content-security-policy') || '';
const directive = (name) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) || '(not set)';
const connect = directive('connect-src');
console.log(`CSP connect-src allows Sentry (*.sentry.io): ${/sentry\.io/i.test(connect) ? 'yes' : 'no'}`);
console.log(`CSP report-uri / report-to: ${/report-(uri|to)/i.test(csp) ? 'set' : 'not set'}`);

const scripts = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1], url).href))];
let hits = 0;
for (const src of scripts) {
  const js = await (await fetch(src)).text();
  if (/sentry|ingest\.[a-z.]*sentry\.io/i.test(js)) {
    hits += 1;
    console.log(`  mentions Sentry: ${new URL(src).pathname}`);
  }
}
console.log(`HTML mentions Sentry: ${/sentry/i.test(html) ? 'yes' : 'no'}`);
console.log(`JavaScript files checked: ${scripts.length}, mentioning Sentry: ${hits}`);
