import LegalLayout from './LegalLayout';
import { useConsent } from '../../context/ConsentContext';

/** Exact inventory of what this site stores in the browser. Keep in sync with the code. */
const STORAGE_ITEMS = [
  { name: 'pk_consent', type: 'Local storage', category: 'Strictly necessary', purpose: 'Remembers your cookie choices and consent ID', duration: '12 months' },
  { name: 'pk_token', type: 'Local storage', category: 'Strictly necessary', purpose: 'Keeps you logged in to the Client Area', duration: 'Until you log out (session expires after 7 days)' },
  { name: 'pk_pending_checkout', type: 'Session storage', category: 'Strictly necessary', purpose: 'Saves your cart if you log in during checkout', duration: 'Until the browser tab is closed' },
  { name: 'pk_promo_dismissed:*', type: 'Session storage', category: 'Preferences', purpose: 'Remembers that you closed the offer banner', duration: 'Until the browser tab is closed' },
  { name: '_ga, _ga_*', type: 'Cookie (Google Analytics)', category: 'Analytics', purpose: 'Anonymous usage statistics (only if analytics is enabled on this site and you opt in)', duration: 'Up to 2 years' },
];

export default function CookiePolicyPage() {
  const { openPreferences, categories, consentRecord } = useConsent();

  const sections = [
    {
      id: 'what',
      title: 'What are cookies and similar technologies?',
      body: <p>Cookies, local storage and session storage are small pieces of data a website saves in your browser. In this policy, “cookies” covers all of them.</p>,
    },
    {
      id: 'list',
      title: 'What we use',
      body: (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Purpose</th><th className="px-4 py-3">Duration</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {STORAGE_ITEMS.map((c) => (
                <tr key={c.name}>
                  <td className="px-4 py-3 font-mono text-xs text-navy-900">{c.name}</td>
                  <td className="px-4 py-3">{c.type}</td>
                  <td className="px-4 py-3"><span className={`badge ${c.category === 'Strictly necessary' ? 'bg-slate-100 text-slate-700' : 'bg-brand-50 text-brand-700'}`}>{c.category}</span></td>
                  <td className="px-4 py-3">{c.purpose}</td>
                  <td className="px-4 py-3 text-slate-500">{c.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'consent',
      title: 'Your choices',
      body: (
        <>
          <p>Strictly necessary items don’t need consent because the site can’t work without them. Everything else is <strong>off until you opt in</strong>, and “Reject all” is always one click.</p>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4">
            <span className="text-sm">
              Your current choice:{' '}
              {consentRecord
                ? Object.entries(categories).filter(([k]) => k !== 'necessary').map(([k, v]) => `${k} ${v ? 'on' : 'off'}`).join(' · ')
                : 'not set yet'}
            </span>
            <button type="button" onClick={openPreferences} className="btn-primary ml-auto px-4 py-2">Change cookie settings</button>
          </div>
        </>
      ),
    },
    {
      id: 'third-party',
      title: 'Third parties',
      body: <p>We self-host our fonts and don’t load third-party trackers by default. Analytics scripts are only loaded after you give consent.</p>,
    },
    {
      id: 'browser',
      title: 'Browser controls',
      body: <p>You can also delete or block cookies in your browser settings. Blocking strictly necessary storage will prevent logging in and checkout.</p>,
    },
  ];

  return <LegalLayout title="Cookie Policy" intro={<p>This page lists every cookie and storage item our website uses, why, and for how long.</p>} sections={sections} />;
}
