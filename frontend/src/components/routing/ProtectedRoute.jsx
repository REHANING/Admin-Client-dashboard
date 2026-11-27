import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, getHomeForRole, getPostLoginPath } from '../../context/AuthContext';
import { FullPageSpinner } from '../ui/Spinner';

/**
 * <ProtectedRoute />            → any logged-in user
 * <ProtectedRoute role="admin"/> → admins only (others are sent to their own home)
 */
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={getHomeForRole(user)} replace />;

  return children || <Outlet />;
}

/**
 * For /login and /register. Once a user exists (already logged in, or just
 * logged in on this page) they're redirected: this is the single place that
 * decides the post-login destination.
 */
export function GuestOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner />;
  if (user) return <Navigate to={getPostLoginPath(user, location)} replace />;
  return children;
}
