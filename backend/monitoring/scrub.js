/**
 * Removes personal data from an error event before it leaves the server (Sentry `beforeSend`).
 * Data minimisation (GDPR Art. 5(1)(c), PECA-aware): no e-mails, cookies, auth headers,
 * query strings, request bodies or user details are sent to error monitoring.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const TOKEN = /\b(eyJ[\w-]+\.[\w-]+\.[\w-]+|Bearer\s+[\w.-]+)\b/g;

const clean = (s) => (typeof s === 'string' ? s.replace(EMAIL, '[email]').replace(TOKEN, '[token]') : s);
const stripQuery = (url) => (typeof url === 'string' ? url.split('?')[0] : url);

const scrubEvent = (event) => {
  if (!event) return event;
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.query_string;
    event.request.url = stripQuery(event.request.url);
    if (event.request.headers) {
      for (const h of Object.keys(event.request.headers)) {
        if (/^(authorization|cookie|x-forwarded-for|x-real-ip)$/i.test(h)) delete event.request.headers[h];
      }
    }
  }
  event.message = clean(event.message);
  for (const ex of event.exception?.values || []) ex.value = clean(ex.value);
  for (const b of event.breadcrumbs || []) {
    b.message = clean(b.message);
    if (b.data?.url) b.data.url = stripQuery(b.data.url);
  }
  return event;
};

module.exports = { scrubEvent };
