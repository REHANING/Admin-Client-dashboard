import { CheckCircle2 } from 'lucide-react';
import Logo from '../ui/Logo';
import { useSiteConfig } from '../../context/SiteContext';

const POINTS = [
  'Manage hosting, domains & SSL from one dashboard',
  '1-click staging environments & deployments',
  'Pay in PKR via JazzCash, EasyPaisa or card',
  '24/7 local support from real humans',
];

export default function AuthLayout({ title, subtitle, children }) {
  const uptime = useSiteConfig('uptimeGuarantee', '99.9%');
  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-hero-grid bg-[size:40px_40px] opacity-70" />
        <div className="pointer-events-none absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-brand-500/25 blur-[100px]" />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative">
          <h2 className="text-3xl font-extrabold leading-tight text-white">Your website deserves<br />a faster home.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-slate-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-500" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-500">{uptime} uptime · Free SSL · NVMe SSD</p>
      </aside>

      <div className="flex items-center justify-center bg-slate-50 px-4 py-12 sm:px-8">
        <div className="w-full max-w-md animate-fade-in-up">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
