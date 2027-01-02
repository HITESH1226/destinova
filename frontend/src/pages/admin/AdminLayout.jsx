/**
 * Sidebar shell shared by all Admin Panel pages (/admin/...).
 */
import { AlertTriangle, BookHeart, CreditCard, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

const ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Members', icon: Users },
  { to: '/admin/approvals', label: 'Approvals Queue', icon: ShieldCheck },
  { to: '/admin/reports', label: 'Reports & Safety', icon: AlertTriangle },
  { to: '/admin/plans', label: 'Plans & Payments', icon: CreditCard },
  { to: '/admin/stories', label: 'Success Stories', icon: BookHeart },
];

export default function AdminLayout() {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-label">Administration</div>
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
          >
            <item.icon size={17} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </aside>
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}
