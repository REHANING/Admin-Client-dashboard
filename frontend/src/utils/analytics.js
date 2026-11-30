/**
 * Consent-gated analytics loader. Called by ConsentProvider ONLY after the
 * visitor has opted in to "Analytics". No analytics script exists on the page
 * before that, so nothing is set or sent without consent.
 *
 * Configure with VITE_GA_ID (e.g. G-XXXXXXX). If it's not set, this does nothing.
 */
let loaded = false;

export function loadAnalytics() {
  const id = import.meta.env.VITE_GA_ID;
  if (loaded || !id || typeof document === 'undefined') return;
  loaded = true;

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { anonymize_ip: true });
}
