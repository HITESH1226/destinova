/**
 * Top navigation bar — shows different links for Visitors, Members, and Admins,
 * plus a mobile hamburger menu drawer on small screens.
 */
import { Bell, Heart, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to={user ? (user.is_admin ? '/admin' : '/dashboard') : '/'} className="brand" onClick={closeMenu}>
          <span className="brand-mark">
            <Heart size={18} fill="currentColor" />
          </span>
          <span>Destinova</span>
        </Link>

        {user ? (
          user.is_admin ? (
            <nav className="nav-links">
              <NavLink to="/admin" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <ShieldCheck size={15} /> Overview
              </NavLink>
              <NavLink to="/admin/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Members
              </NavLink>
              <NavLink to="/admin/approvals" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Approvals
              </NavLink>
              <NavLink to="/admin/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Reports
              </NavLink>
              <NavLink to="/admin/plans" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Payments
              </NavLink>
            </nav>
          ) : (
            <nav className="nav-links">
              <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Home
              </NavLink>
              <NavLink to="/discover" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Discover
              </NavLink>
              <NavLink to="/interests" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Interests
              </NavLink>
              <NavLink to="/messages" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Messages
                {user.unread_messages > 0 && <span className="nav-pill-count">{user.unread_messages}</span>}
              </NavLink>
              <NavLink to="/preferences" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Preferences
              </NavLink>
              <NavLink to="/membership" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Plans
              </NavLink>
            </nav>
          )
        ) : (
          <nav className="nav-links">
            <a href="/#how-it-works" className="nav-link">How it works</a>
            <a href="/#stories" className="nav-link">Success Stories</a>
            <a href="/#plans" className="nav-link">Membership</a>
          </nav>
        )}

        <div className="nav-actions">
          {user ? (
            <>
              {!user.is_admin && (
                <>
                  <Link to="/notifications" className="icon-btn" title="Notifications">
                    <Bell size={17} />
                    {user.unread_notifications > 0 && (
                      <span className="dot-badge">{user.unread_notifications > 9 ? '9+' : user.unread_notifications}</span>
                    )}
                  </Link>
                  <Link
                    to="/my-profile"
                    className="btn btn-secondary btn-sm desktop-only"
                    style={{ padding: '4px 12px 4px 5px', borderRadius: 999, gap: 8 }}
                  >
                    <Avatar name={user.full_name || user.username} url={user.avatar_url} size={26} />
                    <span>{user.full_name?.split(' ')[0] || 'Profile'}</span>
                  </Link>
                </>
              )}
              {user.is_admin && (
                <span className="badge badge-gold desktop-only">
                  <ShieldCheck size={13} /> Admin
                </span>
              )}
              <button onClick={handleLogout} className="btn btn-ghost btn-sm desktop-only" title="Sign out">
                <LogOut size={15} /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm desktop-only">Sign in</Link>
              <Link to="/register" className="btn btn-primary btn-sm desktop-only">Create Free Profile</Link>
            </>
          )}
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-drawer">
          <div className="container" style={{ display: 'grid', gap: 6, padding: '12px 24px 18px' }}>
            {user ? (
              user.is_admin ? (
                <>
                  <Link to="/admin" onClick={closeMenu} className="mobile-nav-item">Admin Overview</Link>
                  <Link to="/admin/users" onClick={closeMenu} className="mobile-nav-item">Members</Link>
                  <Link to="/admin/approvals" onClick={closeMenu} className="mobile-nav-item">Approvals Queue</Link>
                  <Link to="/admin/reports" onClick={closeMenu} className="mobile-nav-item">Reports & Safety</Link>
                  <Link to="/admin/plans" onClick={closeMenu} className="mobile-nav-item">Plans & Payments</Link>
                  <Link to="/admin/stories" onClick={closeMenu} className="mobile-nav-item">Success Stories CMS</Link>
                </>
              ) : (
                <>
                  <Link
                    to="/my-profile"
                    onClick={closeMenu}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px 12px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}
                  >
                    <Avatar name={user.full_name || user.username} url={user.avatar_url} size={38} />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--ink-navy)', fontSize: 14 }}>{user.full_name || user.username}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{user.profile_code}</div>
                    </div>
                  </Link>
                  <Link to="/dashboard" onClick={closeMenu} className="mobile-nav-item">Home Dashboard</Link>
                  <Link to="/discover" onClick={closeMenu} className="mobile-nav-item">Discover Matches</Link>
                  <Link to="/interests" onClick={closeMenu} className="mobile-nav-item">Interests</Link>
                  <Link to="/messages" onClick={closeMenu} className="mobile-nav-item">
                    Messages {user.unread_messages > 0 ? `(${user.unread_messages})` : ''}
                  </Link>
                  <Link to="/preferences" onClick={closeMenu} className="mobile-nav-item">Partner Preferences</Link>
                  <Link to="/membership" onClick={closeMenu} className="mobile-nav-item">Membership & Payments</Link>
                  <Link to="/my-profile" onClick={closeMenu} className="mobile-nav-item">My Profile & Settings</Link>
                </>
              )
            ) : (
              <>
                <a href="/#how-it-works" onClick={closeMenu} className="mobile-nav-item">How it works</a>
                <a href="/#stories" onClick={closeMenu} className="mobile-nav-item">Success Stories</a>
                <a href="/#plans" onClick={closeMenu} className="mobile-nav-item">Membership</a>
                <Link to="/login" onClick={closeMenu} className="btn btn-secondary" style={{ marginTop: 6 }}>Sign in</Link>
                <Link to="/register" onClick={closeMenu} className="btn btn-primary">Create Free Profile</Link>
              </>
            )}
            {user && (
              <button onClick={handleLogout} className="btn btn-danger" style={{ marginTop: 6 }}>
                <LogOut size={15} /> Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
