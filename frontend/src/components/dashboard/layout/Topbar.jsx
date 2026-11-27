import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, ExternalLink, LogOut, ChevronDown, ShieldCheck, Plus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DASHBOARD_NAV } from './Sidebar';

export default function Topbar({ onMenu }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  const current = [...DASHBOARD_NAV].reverse().find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));
  const initials = (user?.name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  useEffect(() => {
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onMenu} className="rounded-lg p-2 text-navy-900 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <p className="truncate font-display text-base font-bold text-navy-900">{current?.label || 'Client Area'}</p>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link to="/#pricing" className="btn-primary hidden px-3 py-2 md:inline-flex">
          <Plus className="h-4 w-4" /> New Service
        </Link>
        <Link to="/" className="btn-outline px-3 py-2">
          <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">Back to Main Site</span>
        </Link>

        <div className="relative" ref={menuRef}>
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100" aria-expanded={open} aria-haspopup="menu">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-electric-600 text-sm font-bold text-white">{initials}</span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-sm font-semibold text-navy-900">{user?.name}</span>
              <span className="block text-xs text-slate-500">{user?.email}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-60 animate-scale-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-card-hover" role="menu">
              <div className="border-b border-slate-100 px-3 py-2.5 md:hidden">
                <p className="text-sm font-semibold text-navy-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              {isAdmin && (
                <Link to="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" role="menuitem">
                  <ShieldCheck className="h-4 w-4 text-electric-600" /> Admin Panel
                </Link>
              )}
              <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50" role="menuitem">
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
