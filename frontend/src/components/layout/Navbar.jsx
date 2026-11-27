import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LayoutDashboard, LogOut, ShieldCheck, Phone, ChevronRight } from 'lucide-react';
import Logo from '../ui/Logo';
import { useAuth, getHomeForRole } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteContext';
import { NAV_LINKS } from '../../data/content';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const supportPhone = useSiteConfig('supportPhone', '');
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu on navigation.
  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const DashboardButton = ({ className = '' }) => (
    <Link to={getHomeForRole(user)} className={`btn-primary ${className}`}>
      {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <LayoutDashboard className="h-4 w-4" />}
      {isAdmin ? 'Admin Panel' : 'Client Area'}
    </Link>
  );

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow ${
        scrolled ? 'border-slate-200 shadow-sm' : 'border-transparent'
      }`}
    >
      <nav className="container-page flex h-16 items-center justify-between gap-6 lg:h-[72px]">
        <Logo />

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              <Link
                to={link.to}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-navy-900"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 lg:flex">
          {supportPhone && (
            <a href={`tel:${supportPhone.replace(/\s/g, '')}`} className="mr-1 hidden items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600 xl:flex">
              <Phone className="h-4 w-4" /> {supportPhone}
            </a>
          )}
          {user ? (
            <>
              <span className="max-w-[140px] truncate text-sm text-slate-500" title={user.email}>
                Hi, <span className="font-semibold text-navy-900">{user.name.split(' ')[0]}</span>
              </span>
              <DashboardButton />
              <button type="button" onClick={handleLogout} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600" title="Log out" aria-label="Log out">
                <LogOut className="h-5 w-5" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline">Login</Link>
              <Link to="/#pricing" className="btn-primary">Get Started</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-navy-900 hover:bg-slate-100 lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div className="animate-fade-in-up border-t border-slate-200 bg-white lg:hidden">
          <ul className="container-page space-y-1 py-4">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="flex items-center justify-between rounded-lg px-3 py-3 font-medium text-navy-900 hover:bg-slate-50">
                  {link.label} <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
            <li className="grid gap-2 pt-3">
              {user ? (
                <>
                  <DashboardButton className="w-full" />
                  <button type="button" onClick={handleLogout} className="btn-outline w-full">
                    <LogOut className="h-4 w-4" /> Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn-outline w-full">Login</Link>
                  <Link to="/register" className="btn-primary w-full">Create Account</Link>
                </>
              )}
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
