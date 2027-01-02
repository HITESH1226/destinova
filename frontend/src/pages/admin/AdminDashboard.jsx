/**
 * Admin Overview page — KPI summary cards, religion/city bar charts, and recent signups.
 */
import { AlertTriangle, CreditCard, HeartHandshake, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function AdminDashboard() {
  const { notify } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/admin/overview/')
      .then(setData)
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  if (!data) return <div>Loading admin analytics…</div>;

  const k = data.kpis;
  const maxRel = Math.max(1, ...(data.distributions.religion || []).map((r) => r.count));
  const maxCity = Math.max(1, ...(data.distributions.city || []).map((c) => c.count));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Admin Overview</h1>
          <p>Live platform metrics, pending moderation queues, and recent member signups.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/approvals" className="btn btn-primary btn-sm">
            Review Approvals ({k.pending_profiles + k.pending_photos})
          </Link>
          <Link to="/admin/reports" className="btn btn-danger btn-sm">
            Open Reports ({k.open_reports})
          </Link>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="card kpi-card">
          <div>
            <div className="kpi-value">{k.total_users}</div>
            <div className="kpi-label">Total Members ({k.verified_users} verified)</div>
          </div>
          <div className="kpi-icon"><Users size={19} /></div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="kpi-value">{k.pending_profiles + k.pending_photos}</div>
            <div className="kpi-label">Pending Approvals</div>
          </div>
          <div className="kpi-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}><ShieldCheck size={19} /></div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="kpi-value">{k.accepted_matches}</div>
            <div className="kpi-label">Mutual Matches ({k.total_interests} interests)</div>
          </div>
          <div className="kpi-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><HeartHandshake size={19} /></div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="kpi-value">₹{k.total_revenue.toLocaleString('en-IN')}</div>
            <div className="kpi-label">Revenue ({k.active_subscriptions} active plans)</div>
          </div>
          <div className="kpi-icon" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}><CreditCard size={19} /></div>
        </div>
      </div>

      {(k.open_reports > 0 || k.pending_profiles > 0 || k.awaiting_payments > 0) && (
        <div className="banner banner-warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={18} />
            <span>
              Action needed: <strong>{k.awaiting_payments || 0}</strong> UPI payment(s) to verify, <strong>{k.pending_profiles}</strong> pending profile(s), <strong>{k.pending_photos}</strong> photo(s), and <strong>{k.open_reports}</strong> open report(s).
            </span>
          </div>
          {k.awaiting_payments > 0 && (
            <Link to="/admin/plans" className="btn btn-primary btn-sm">Verify Payments</Link>
          )}
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card card-pad">
          <h2 style={{ fontSize: '1.5rem', marginBottom: 14 }}>Members by Religion</h2>
          <div style={{ display: 'grid', gap: 11 }}>
            {data.distributions.religion.map((item) => (
              <div key={item.religion} className="bar-row">
                <span style={{ fontWeight: 500 }}>{item.religion}</span>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(item.count / maxRel) * 100}%` }} />
                </div>
                <strong style={{ textAlign: 'right' }}>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="card card-pad">
          <h2 style={{ fontSize: '1.5rem', marginBottom: 14 }}>Top Cities</h2>
          <div style={{ display: 'grid', gap: 11 }}>
            {data.distributions.city.map((item) => (
              <div key={item.city} className="bar-row">
                <span style={{ fontWeight: 500 }}>{item.city}</span>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(item.count / maxCity) * 100}%`, background: 'linear-gradient(90deg, #1F7A5A, #66B296)' }} />
                </div>
                <strong style={{ textAlign: 'right' }}>{item.count}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.5rem' }}>Recent Signups</h2>
          <Link to="/admin/users" className="btn btn-secondary btn-sm">Manage all members</Link>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Profile ID</th><th>Name</th><th>Email</th><th>City</th><th>Status</th><th>Joined</th></tr>
            </thead>
            <tbody>
              {data.recent_users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.profile_code}</strong></td>
                  <td>{u.full_name}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{u.email}</td>
                  <td>{u.city || '—'}</td>
                  <td>
                    {u.is_suspended ? (
                      <span className="badge badge-danger">Suspended</span>
                    ) : (
                      <span className={`badge badge-${u.approval_status === 'approved' ? 'success' : u.approval_status === 'rejected' ? 'danger' : 'warning'}`}>
                        {u.approval_status}
                      </span>
                    )}
                    {u.is_verified && <span className="badge badge-primary" style={{ marginLeft: 6 }}>Verified</span>}
                  </td>
                  <td>{new Date(u.date_joined).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
