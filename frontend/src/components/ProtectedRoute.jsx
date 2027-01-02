/**
 * Route guard — redirects guests to /login and blocks regular users from /admin pages.
 */
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container page-shell" style={{ textAlign: 'center', paddingTop: 90, color: 'var(--text-muted)' }}>
        Loading your workspace…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (adminOnly && !user.is_admin) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
