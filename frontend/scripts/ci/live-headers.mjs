// Prints the public response headers of a live page that show how it is built and served.
// Read-only: one HEAD request, the same as a browser's first request.
//   node frontend/scripts/ci/live-headers.mjs https://www.pkhosting.com/
const url = process.argv[2] || 'https://www.pkhosting.com/';
const keep = /^(date|server|cf-ray|cf-cache-status|cache-control|x-nextjs-.*|x-vercel-.*|x-powered-by)$/i;
const res = await fetch(url, { method: 'HEAD', redirect: 'manual' });
console.log(`HEAD ${url} -> ${res.status}`);
for (const [k, v] of res.headers) if (keep.test(k)) console.log(`${k}: ${v}`);
