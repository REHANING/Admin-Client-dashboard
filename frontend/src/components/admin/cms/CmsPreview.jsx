import { useState } from 'react';
import { Megaphone, Clock, Search, Server, Phone, Mail, MapPin, Monitor, Smartphone, Sparkles } from 'lucide-react';

/**
 * Faithful mini-render of the homepage top (promo bar, announcement, navbar,
 * hero) and footer contact strip, driven by the unsaved CMS draft values.
 */
export default function CmsPreview({ values }) {
  const [device, setDevice] = useState('desktop');
  const v = values;
  const siteName = v.siteName || 'PKHosting';
  const brand = /^([A-Z]{2,3})(.+)$/.exec(siteName);
  const promoOn = v.promoBannerActive !== false && v.promoBannerText?.trim();
  const announceOn = v.announcementActive === true && v.announcementText?.trim();
  const mobile = device === 'mobile';

  let countdown = null;
  const end = v.promoEndsAt ? Date.parse(v.promoEndsAt) : NaN;
  if (Number.isFinite(end) && end > Date.now()) {
    const s = Math.floor((end - Date.now()) / 1000);
    countdown = `${Math.floor(s / 86400)}d ${String(Math.floor((s % 86400) / 3600)).padStart(2, '0')}h`;
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Live preview (unsaved changes)</p>
        <div className="flex rounded-lg bg-slate-100 p-0.5">
          {[['desktop', Monitor], ['mobile', Smartphone]].map(([d, Icon]) => (
            <button key={d} type="button" onClick={() => setDevice(d)} className={`rounded-md px-2 py-1 ${device === d ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`} aria-label={`${d} preview`} aria-pressed={device === d}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className={`mx-auto overflow-hidden rounded-xl border border-slate-300 bg-white shadow-card transition-all ${mobile ? 'max-w-[300px]' : 'w-full'}`} data-testid="cms-preview">
        {/* browser chrome */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
          <span className="ml-2 flex-1 truncate rounded bg-white px-2 py-0.5 text-[10px] text-slate-500">{siteName.toLowerCase()}.com</span>
        </div>

        {promoOn && (
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-gradient-to-r from-navy-900 via-[#0b3b3a] to-navy-900 px-3 py-1.5 text-center text-[11px] text-white">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-1.5 py-0.5 text-[9px] font-bold"><Megaphone className="h-2.5 w-2.5" /> OFFER</span>
            <span className="font-medium">{v.promoBannerText}</span>
            {countdown && <span className="inline-flex items-center gap-1 font-mono text-[10px] text-brand-400"><Clock className="h-2.5 w-2.5" />{countdown}</span>}
          </div>
        )}
        {announceOn && <div className="bg-electric-50 px-3 py-1 text-center text-[11px] font-medium text-electric-700">{v.announcementText}</div>}

        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
          <span className="flex items-center gap-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-gradient-to-br from-brand-500 to-electric-600"><Server className="h-3.5 w-3.5 text-white" /></span>
            <span className="font-display text-sm font-extrabold text-navy-900">{brand ? <><span className="text-brand-500">{brand[1]}</span>{brand[2]}</> : siteName}</span>
          </span>
          {!mobile && <span className="hidden gap-3 whitespace-nowrap text-[10px] text-slate-500 sm:flex"><span>Hosting</span><span>VPS</span><span>Domains</span></span>}
          <span className="whitespace-nowrap rounded-md bg-brand-500 px-2 py-1 text-[10px] font-semibold text-white">Get Started</span>
        </div>

        <div className="relative overflow-hidden bg-navy-900 px-5 py-8 text-center">
          <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative">
            {promoOn && (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-[10px] text-brand-400">
                <Sparkles className="h-3 w-3 shrink-0" /> <span className="truncate">{v.promoBannerText.replace(/^[^\w\s]*\s*/u, '')}</span>
              </span>
            )}
            <h3 className={`mt-3 font-extrabold leading-tight text-white ${mobile ? 'text-lg' : 'text-2xl'}`} data-testid="preview-hero-title">{v.heroTitle || <span className="text-slate-500">Hero headline…</span>}</h3>
            <p className="mx-auto mt-2 max-w-md text-[11px] leading-relaxed text-slate-300">{v.heroSubtitle}</p>
            <div className="mx-auto mt-4 flex max-w-sm gap-1.5 rounded-lg bg-white p-1">
              <span className="flex flex-1 items-center gap-1.5 px-2 text-[10px] text-slate-400"><Search className="h-3 w-3" /> Find your perfect domain…</span>
              <span className="rounded-md bg-brand-500 px-2.5 py-1.5 text-[10px] font-semibold text-white">Search</span>
            </div>
            {v.heroCtaText && <span className="mt-3 inline-block rounded-md border border-white/20 px-3 py-1 text-[10px] font-semibold text-white">{v.heroCtaText} →</span>}
          </div>
        </div>

        <div className="space-y-1 bg-navy-900 px-4 py-3 text-[10px] text-slate-400" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <p className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-brand-500" /> {v.officeAddress || '—'}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {v.supportPhone && <span className="flex items-center gap-1.5"><Phone className="h-3 w-3 text-brand-500" /> {v.supportPhone}</span>}
            {v.supportEmail && <span className="flex items-center gap-1.5"><Mail className="h-3 w-3 text-brand-500" /> {v.supportEmail}</span>}
          </p>
          <p className="pt-1 text-slate-500">{v.footerText}</p>
        </div>
      </div>
    </div>
  );
}
