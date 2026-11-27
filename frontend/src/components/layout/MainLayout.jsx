import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import TopPromoBar from './TopPromoBar';
import Navbar from './Navbar';
import Footer from './Footer';
import { useSite } from '../../context/SiteContext';

/**
 * Scrolls to `#hash` targets after navigation. "#pricing-vps" scrolls to
 * the #pricing section (PricingPlansSection reads the suffix to pick the tab).
 */
function ScrollToHash() {
  const { pathname, hash } = useLocation();
  const { loading } = useSite();

  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!hash) return undefined;
    const id = hash.slice(1).startsWith('pricing') ? 'pricing' : hash.slice(1);
    // Wait a tick so lazily rendered sections exist.
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    return () => clearTimeout(t);
  }, [pathname, hash, loading]);

  return null;
}

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToHash />
      <TopPromoBar />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
