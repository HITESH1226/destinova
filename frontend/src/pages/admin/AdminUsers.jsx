/**
 * Admin member management — search users, approve profiles, verify badges, suspend, or delete accounts.
 */
import { Ban, CheckCircle, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function AdminUsers() {
  const { notify } = useAuth();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (statusFilter) params.set('status', statusFilter);
    try {
      const res = await api.get(`/api/admin/users/?${params.toString()}`);
      setUsers(res.results || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [q, statusFilter, notify]);

  useEffect(() => {
    load();
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const doAction = async (userId, action, reason = '') => {
    try {
      await api.post(`/api/admin/users/${userId}/action/`, { action, reason });
      notify(`Updated member (${action.replace('_', ' ')}).`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`Permanently delete ${u.full_name} (${u.email})? This cannot be undone.`)) return;
    try {
      await api.del(`/api/admin/users/${u.id}/action/`);
      notify('Member deleted.', 'info');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Member Management</h1>
          <p>Search members, grant verified badges, approve profiles, suspend accounts, or remove spam users.</p>
        </div>
      </div>

      <form
        className="card card-pad-sm"
        style={{ marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <input className="input" style={{ flex: 1, minWidth: 220 }} placeholder="Search name, email, DST-1001, city…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" style={{ width: 170 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="verified">Verified</option>
          <option value="suspended">Suspended</option>
        </select>
        <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> Search</button>
      </form>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Member</th><th>Details</th><th>Plan</th><th>Profile Status</th><th>Account</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.full_name}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.profile_code} · {u.email}</div>
                </td>
                <td>
                  <div style={{ fontSize: 13 }}>{[u.gender, u.age ? `${u.age}y` : null, u.city].filter(Boolean).join(' · ')}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.religion} · {u.completeness_score}% complete</div>
                </td>
                <td><span className="badge badge-gold">{u.active_plan}</span></td>
                <td>
                  <span className={`badge badge-${u.approval_status === 'approved' ? 'success' : u.approval_status === 'rejected' ? 'danger' : 'warning'}`}>
                    {u.approval_status}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {u.is_verified && <span className="badge badge-primary">Verified</span>}
                    {u.is_suspended && <span className="badge badge-danger">Suspended</span>}
                    {!u.is_verified && !u.is_suspended && <span className="badge badge-neutral">Standard</span>}
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {u.approval_status !== 'approved' && (
                      <button className="btn btn-success btn-sm" onClick={() => doAction(u.id, 'approve_profile')} title="Approve profile">
                        <CheckCircle size={13} />
                      </button>
                    )}
                    <button
                      className={`btn btn-sm ${u.is_verified ? 'btn-secondary' : 'btn-soft'}`}
                      onClick={() => doAction(u.id, u.is_verified ? 'unverify' : 'verify')}
                      title={u.is_verified ? 'Remove verified badge' : 'Verify member'}
                    >
                      <ShieldCheck size={13} />
                    </button>
                    <button
                      className={`btn btn-sm ${u.is_suspended ? 'btn-success' : 'btn-danger'}`}
                      onClick={() => doAction(u.id, u.is_suspended ? 'unsuspend' : 'suspend', 'Moderated by admin')}
                      title={u.is_suspended ? 'Unsuspend' : 'Suspend'}
                    >
                      <Ban size={13} />
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u)} title="Delete member">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && <div className="empty-state">No members match your search.</div>}
      </div>
    </div>
  );
}
