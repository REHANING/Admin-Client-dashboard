// @ts-check
/**
 * Removes personal data from a browser error event before it is sent (Sentry `beforeSend`).
 * No e-mails, tokens, cookies, query strings or user details leave the browser.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const TOKEN = /\b(eyJ[\w-]+\.[\w-]+\.[\w-]+|Bearer\s+[\w.-]+)\b/g;

/** @param {unknown} s */
const clean = (s) => (typeof s === 'string' ? s.replace(EMAIL, '[email]').replace(TOKEN, '[token]') : s);
/** @param {unknown} url */
const stripQuery = (url) => (typeof url === 'string' ? url.split('?')[0].split('#')[0] : url);

/**
 * @param {any} event  a Sentry event
 * @returns {any}
 */
export const scrubEvent = (event) => {
  if (!event) return event;
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.query_string;
    event.request.url = stripQuery(event.request.url);
    if (event.request.headers) delete event.request.headers.Cookie;
  }
  event.message = clean(event.message);
  for (const ex of event.exception?.values || []) ex.value = clean(ex.value);
  for (const b of event.breadcrumbs || []) {
    b.message = clean(b.message);
    if (b.data?.url) b.data.url = stripQuery(b.data.url);
    if (b.data?.to) b.data.to = stripQuery(b.data.to);
    if (b.data?.from) b.data.from = stripQuery(b.data.from);
  }
  return event;
};
