import { NavLink } from 'react-router-dom';
import { Gauge, Package, Globe, FileEdit, Users, GitBranch, ShieldAlert, Activity, X } from 'lucide-react';
import Logo from '../../ui/Logo';

export const ADMIN_NAV = [
  { to: '/admin', end: true, label: 'Admin Overview', icon: Gauge },
  { to: '/admin/plans', label: 'Hosting Plans Manager', icon: Package },
  { to: '/admin/domains', label: 'Domain Pricing Manager', icon: Globe },
  { to: '/admin/cms', label: 'Website Content (CMS)', icon: FileEdit },
  { to: '/admin/users', label: 'Users & Subscriptions', icon: Users },
  { to: '/admin/staging', label: 'Global Staging & Logs', icon: GitBranch },
  { to: '/admin/monitoring', label: 'Monitoring & Alerts', icon: Activity },
];

export default function AdminSidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-navy-950/60 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/5 bg-navy-950 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Logo light />
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <ShieldAlert className="h-4 w-4" /> Admin Mode
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Admin">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Management</p>
          {ADMIN_NAV.map(({ to, end, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-electric-600 text-white shadow-lg shadow-electric-600/25' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" /> {label}
            </NavLink>
          ))}
        </nav>

        <p className="m-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-slate-400">
          Changes are validated server-side and go live instantly. Existing customer subscriptions are never affected by catalog edits.
        </p>
      </aside>
    </>
  );
}
