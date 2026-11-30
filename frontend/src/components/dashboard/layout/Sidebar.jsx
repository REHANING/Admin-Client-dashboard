import { NavLink } from 'react-router-dom';
import { LayoutDashboard, GitBranch, Globe, ShieldCheck, Receipt, Headphones, X, Lock } from 'lucide-react';
import Logo from '../../ui/Logo';
import { useSiteConfig } from '../../../context/SiteContext';

export const DASHBOARD_NAV = [
  { to: '/dashboard', end: true, label: 'Overview & My Services', icon: LayoutDashboard },
  { to: '/dashboard/staging', label: 'Staging & Deployments', icon: GitBranch, badge: 'New' },
  { to: '/dashboard/domains', label: 'Domains & SSL', icon: Globe },
  { to: '/dashboard/backups', label: 'Backups & Security', icon: ShieldCheck },
  { to: '/dashboard/billing', label: 'Billing & Orders', icon: Receipt },
  { to: '/dashboard/privacy', label: 'Privacy & Data', icon: Lock },
];

export default function Sidebar({ open, onClose }) {
  const phone = useSiteConfig('supportPhone', '');
  const whatsapp = useSiteConfig('whatsappNumber', '');

  return (
    <>
      {/* Mobile backdrop */}
      {open && <div className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-navy-900 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Logo light />
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Client area">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Client Area</p>
          {DASHBOARD_NAV.map(({ to, end, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/20' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="flex-1">{label}</span>
              {badge && <span className="rounded-full bg-electric-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">{badge}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Headphones className="h-4 w-4 text-brand-400" /> Need help?
          </div>
          <p className="mt-1 text-xs text-slate-400">Our local experts are available 24/7.</p>
          {phone && <a href={`tel:${phone.replace(/\s/g, '')}`} className="mt-3 block text-sm font-semibold text-brand-400 hover:text-brand-300">{phone}</a>}
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-slate-300 hover:text-white">
              WhatsApp support →
            </a>
          )}
        </div>
      </aside>
    </>
  );
}
