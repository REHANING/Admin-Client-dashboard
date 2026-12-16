import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import ProtectedRoute, { GuestOnlyRoute } from './components/routing/ProtectedRoute';
import { FullPageSpinner } from './components/ui/Spinner';
import HomePage from './pages/HomePage';

// Route-level code splitting: the homepage loads first, everything else on demand.
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/legal/PrivacyPolicyPage'));
const CookiePolicyPage = lazy(() => import('./pages/legal/CookiePolicyPage'));
const TermsPage = lazy(() => import('./pages/legal/TermsPage'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
// LOCAL DEMO ONLY: a page that crashes on purpose, to test error monitoring.
const DemoCrashPage = import.meta.env.VITE_MONITORING_DEMO === 'true' ? lazy(() => import('./pages/DemoCrashPage')) : null;
const PrivacyDataPage = lazy(() => import('./pages/dashboard/PrivacyDataPage'));
// Admin CMS (Phase 4)
const AdminLayout = lazy(() => import('./components/admin/layout/AdminLayout'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const PlansManagerPage = lazy(() => import('./pages/admin/PlansManagerPage'));
const DomainsManagerPage = lazy(() => import('./pages/admin/DomainsManagerPage'));
const CmsPage = lazy(() => import('./pages/admin/CmsPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const StagingMonitorPage = lazy(() => import('./pages/admin/StagingMonitorPage'));
const MonitoringPage = lazy(() => import('./pages/admin/MonitoringPage'));

// Client Area (Phase 3)
const DashboardLayout = lazy(() => import('./components/dashboard/layout/DashboardLayout'));
const OverviewPage = lazy(() => import('./pages/dashboard/OverviewPage'));
const StagingPage = lazy(() => import('./pages/dashboard/StagingPage'));
const DomainsSslPage = lazy(() => import('./pages/dashboard/DomainsSslPage'));
const BackupsPage = lazy(() => import('./pages/dashboard/BackupsPage'));
const BillingPage = lazy(() => import('./pages/dashboard/BillingPage'));

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        {/* Public marketing site */}
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
          <Route path="register" element={<GuestOnlyRoute><RegisterPage /></GuestOnlyRoute>} />
          <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="cookie-policy" element={<CookiePolicyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="status" element={<StatusPage />} />
          {DemoCrashPage && <Route path="demo/crash" element={<DemoCrashPage />} />}

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin CMS: admins only (others are redirected to their own dashboard) */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="plans" element={<PlansManagerPage />} />
            <Route path="domains" element={<DomainsManagerPage />} />
            <Route path="cms" element={<CmsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="staging" element={<StagingMonitorPage />} />
            <Route path="monitoring" element={<MonitoringPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>

        {/* Client Area: own layout (sidebar + top bar) */}
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="staging" element={<StagingPage />} />
            <Route path="domains" element={<DomainsSslPage />} />
            <Route path="backups" element={<BackupsPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="privacy" element={<PrivacyDataPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
