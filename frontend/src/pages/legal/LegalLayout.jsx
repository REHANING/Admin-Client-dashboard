import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ShieldCheck, Cookie, FileText, Settings2 } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useConsent } from '../../context/ConsentContext';
import { asString } from '../../utils/format';

const LINKS = [
  { to: '/privacy-policy', label: 'Privacy Policy', icon: ShieldCheck },
  { to: '/cookie-policy', label: 'Cookie Policy', icon: Cookie },
  { to: '/terms', label: 'Terms of Service', icon: FileText },
];

/** Shared shell for legal pages: title, version stamp, table of contents, nav. */
export default function LegalLayout({ title, intro, sections }) {
  const { config } = useSite();
  const { openPreferences } = useConsent();
  const updated = asString(config.policyLastUpdated, '30 November 2026');
  const version = asString(config.policyVersion, '2026-11');

  useEffect(() => {
    document.title = `${title} | ${asString(config.siteName, 'PKHosting')}`;
  }, [title, config.siteName]);

  return (
    <div className="bg-slate-50">
      <div className="bg-navy-900 py-14">
        <div className="container-page">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-400">Legal</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{title}</h1>
          <p className="mt-3 text-sm text-slate-400">Last updated {updated} · Version {version}</p>
        </div>
      </div>

      <div className="container-page grid gap-10 py-12 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav className="space-y-1" aria-label="Legal pages">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white'}`}>
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
            <button type="button" onClick={openPreferences} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white">
              <Settings2 className="h-4 w-4" /> Cookie settings
            </button>
          </nav>
          <div className="mt-6 hidden rounded-xl border border-slate-200 bg-white p-4 lg:block">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">On this page</p>
            <ol className="mt-2 space-y-1.5 text-sm">
              {sections.map((s, i) => (
                <li key={s.id}><a href={`#${s.id}`} className="text-slate-600 hover:text-brand-600">{i + 1}. {s.title}</a></li>
              ))}
            </ol>
          </div>
        </aside>

        <article className="card p-6 sm:p-10">
          {intro && <div className="mb-8 border-b border-slate-100 pb-6 text-slate-600">{intro}</div>}
          <div className="space-y-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="text-xl font-bold">{i + 1}. {s.title}</h2>
                <div className="legal-prose mt-3 space-y-3 text-[15px] leading-relaxed text-slate-700">{s.body}</div>
              </section>
            ))}
          </div>
          <p className="mt-12 border-t border-slate-100 pt-6 text-sm text-slate-500">
            Questions? Contact our privacy team at{' '}
            <a href={`mailto:${asString(config.privacyContactEmail, 'privacy@pkhosting.com')}`} className="font-semibold text-brand-600">{asString(config.privacyContactEmail, 'privacy@pkhosting.com')}</a>
            {' '}or manage your data from the <Link to="/dashboard/privacy" className="font-semibold text-brand-600">Privacy & Data</Link> page in your Client Area.
          </p>
        </article>
      </div>
    </div>
  );
}
