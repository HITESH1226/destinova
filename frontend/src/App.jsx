/**
 * Main React application file — maps every URL path to its page component.
 */
import { Component } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import ToastStack from './components/ToastStack';
import { AuthProvider } from './context/AuthContext';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import LandingPage from './pages/LandingPage';
import AdminApprovals from './pages/admin/AdminApprovals';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminLayout from './pages/admin/AdminLayout';
import AdminPlans from './pages/admin/AdminPlans';
import AdminReports from './pages/admin/AdminReports';
import AdminStories from './pages/admin/AdminStories';
import AdminUsers from './pages/admin/AdminUsers';
import DiscoverPage from './pages/user/DiscoverPage';
import InterestsPage from './pages/user/InterestsPage';
import MembershipPage from './pages/user/MembershipPage';
import MessagesPage from './pages/user/MessagesPage';
import MyProfilePage from './pages/user/MyProfilePage';
import NotificationsPage from './pages/user/NotificationsPage';
import PreferencesPage from './pages/user/PreferencesPage';
import ProfileDetailPage from './pages/user/ProfileDetailPage';
import UserDashboard from './pages/user/UserDashboard';

/** Catches unexpected runtime crashes and shows a friendly retry screen. */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container page-shell" style={{ textAlign: 'center', paddingTop: 90 }}>
          <div className="card card-pad" style={{ maxWidth: 460, margin: '0 auto' }}>
            <h1 className="display-serif" style={{ fontSize: '2rem', marginBottom: 8 }}>Something went wrong</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
              Please refresh the page or return to home.
            </p>
            <button className="btn btn-primary" onClick={() => window.location.assign('/')}>
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Shown when the user visits a URL that does not match any route. */
function NotFoundPage() {
  return (
    <div className="container page-shell" style={{ textAlign: 'center', paddingTop: 84 }}>
      <div className="card card-pad" style={{ maxWidth: 460, margin: '0 auto' }}>
        <div className="display-serif" style={{ fontSize: '3.2rem', color: 'var(--primary)', fontWeight: 700 }}>404</div>
        <h1 className="display-serif" style={{ fontSize: '1.85rem', marginBottom: 8 }}>Page Not Found</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          The page you are looking for doesn’t exist or may have moved.
        </p>
        <Link to="/" className="btn btn-primary">Back to Destinova</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <Navbar />
            <div style={{ flex: 1 }}>
              <Routes>
                {/* Public Pages (anyone can visit) */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Member Pages (requires login) */}
                <Route path="/dashboard" element={<ProtectedRoute><UserDashboard /></ProtectedRoute>} />
                <Route path="/discover" element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} />
                <Route path="/profiles/:id" element={<ProtectedRoute><ProfileDetailPage /></ProtectedRoute>} />
                <Route path="/my-profile" element={<ProtectedRoute><MyProfilePage /></ProtectedRoute>} />
                <Route path="/preferences" element={<ProtectedRoute><PreferencesPage /></ProtectedRoute>} />
                <Route path="/interests" element={<ProtectedRoute><InterestsPage /></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><MessagesPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                <Route path="/membership" element={<ProtectedRoute><MembershipPage /></ProtectedRoute>} />

                {/* Admin Module Routes */}
                <Route path="/admin" element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="approvals" element={<AdminApprovals />} />
                  <Route path="reports" element={<AdminReports />} />
                  <Route path="plans" element={<AdminPlans />} />
                  <Route path="stories" element={<AdminStories />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </div>
            <Footer />
            <ToastStack />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
