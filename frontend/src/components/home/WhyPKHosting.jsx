import { Link } from 'react-router-dom';
import { ArrowRight, Activity, Cpu, HardDrive, ShieldCheck, Layers } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import { useSite } from '../../context/SiteContext';
import { STATS, WHY_REASONS } from '../../data/content';
import { asNumber, asString } from '../../utils/format';

/** Decorative "server dashboard" illustration made with plain markup. */
function ServerPanel() {
  const bars = [62, 38, 74, 51, 85, 44, 67, 58, 79, 41, 70, 55];
  return (
    <div className="relative">
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-brand-500/30 to-electric-600/30 blur-2xl" />
      <div className="relative rounded-2xl border border-white/10 bg-navy-800/80 p-6 shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-500 shadow-[0_0_10px] shadow-brand-500" />
            <span className="text-sm font-semibold text-white">lhr-web-07 · All systems operational</span>
          </div>
          <Activity className="h-4 w-4 text-brand-400" />
        </div>
        <div className="mt-6 flex h-32 items-end gap-1.5">
          {bars.map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-brand-600 to-brand-400 opacity-90" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[
            { icon: Cpu, label: 'CPU load', value: '23%' },
            { icon: HardDrive, label: 'NVMe I/O', value: '1.2 GB/s' },
            { icon: ShieldCheck, label: 'Threats blocked', value: '14,302' },
            { icon: Layers, label: 'Staging sites', value: 'Ready' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl bg-white/5 p-3">
              <div className="flex items-center gap-2 text-xs text-slate-400"><Icon className="h-3.5 w-3.5" /> {label}</div>
              <div className="mt-1 font-display text-lg font-bold text-white">{value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WhyPKHosting() {
  const { config } = useSite();
  const siteName = asString(config.siteName, 'PKHosting');
  const statValue = (v) => {
    if (v === 'uptime') return asString(config.uptimeGuarantee, '99.9%');
    if (v === 'moneyBack') return `${asNumber(config.moneyBackDays, 30)} days`;
    return v;
  };

  return (
    <section id="why" className="relative scroll-mt-20 overflow-hidden bg-navy-900 py-20 sm:py-24">
      <div className="pointer-events-none absolute inset-0 bg-hero-grid bg-[size:48px_48px] opacity-60 [mask-image:linear-gradient(to_bottom,transparent,black,transparent)]" />
      <div className="container-page relative">
        <SectionHeading
          light
          eyebrow={`Why ${siteName}`}
          title="Pakistan’s hosting partner for growing businesses"
          subtitle="Local infrastructure knowledge, global-grade performance, and support that actually picks up the phone."
        />

        <div className="mt-14 grid items-center gap-12 lg:grid-cols-2">
          <div className="grid gap-5 sm:grid-cols-2">
            {WHY_REASONS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-brand-500/40 hover:bg-white/[0.06]">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/15 text-brand-400">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </div>
            ))}
          </div>
          <ServerPanel />
        </div>

        <dl className="mt-16 grid grid-cols-2 gap-6 rounded-2xl border border-white/10 bg-white/[0.03] p-8 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col-reverse text-center">
              <dt className="mt-1 text-sm text-slate-400">{s.label}</dt>
              <dd className="font-display text-3xl font-extrabold text-white sm:text-4xl">{statValue(s.value)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 text-center">
          <Link to="/#pricing" className="btn-primary px-8 py-3.5 text-base">
            View hosting plans <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
