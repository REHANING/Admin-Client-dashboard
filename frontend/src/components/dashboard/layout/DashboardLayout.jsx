import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import SafeSection from '../../ui/SafeSection';
import { DashboardProvider } from '../../../context/DashboardContext';

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <DashboardProvider>
      <div className="min-h-screen bg-slate-50">
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
        <div className="lg:pl-72">
          <Topbar onMenu={() => setMenuOpen(true)} />
          <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <SafeSection key={pathname} name={pathname}>
              <Outlet />
            </SafeSection>
          </main>
        </div>
      </div>
    </DashboardProvider>
  );
}
