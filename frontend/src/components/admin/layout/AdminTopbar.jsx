import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, ExternalLink, LogOut, ChevronDown, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { ADMIN_NAV } from './AdminSidebar';

export default function AdminTopbar({ onMenu }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = [...ADMIN_NAV].reverse().find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  useEffect(() => {
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onMenu} className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <span className="badge hidden bg-amber-100 text-amber-800 sm:inline-flex"><ShieldCheck className="h-3 w-3" /> ADMIN</span>
        <p className="truncate font-display text-base font-bold text-navy-900">{current?.label || 'Admin'}</p>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <a href="/" target="_blank" rel="noreferrer" className="btn-electric px-3 py-2">
          <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">View Live Site</span>
        </a>
        <div className="relative" ref={ref}>
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100" aria-haspopup="menu" aria-expanded={open}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-electric-600 text-sm font-bold text-white">
              {(user?.name || 'A').charAt(0).toUpperCase()}
            </span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-sm font-semibold text-navy-900">{user?.name}</span>
              <span className="block text-xs text-slate-500">{user?.email}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
          </button>
          {open && (
            <div className="absolute right-0 mt-2 w-56 animate-scale-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-card-hover" role="menu">
              <Link to="/dashboard" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" role="menuitem">
                <LayoutDashboard className="h-4 w-4" /> My Client Area
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                role="menuitem"
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
