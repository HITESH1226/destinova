/**
 * Admin safety queue for reviewing member reports (resolve, resolve + suspend, or dismiss).
 */
import { AlertTriangle, Ban, Check, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function AdminReports() {
  const { notify } = useAuth();
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('open');

  const load = useCallback(() => {
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    api.get(`/api/admin/reports/${qs}`)
      .then(setReports)
      .catch((err) => notify(err.message, 'error'));
  }, [statusFilter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (reportId, action, suspendUser = false) => {
    const note = window.prompt(
      suspendUser ? 'Suspension note:' : 'Admin resolution note (optional):',
      suspendUser ? 'Account suspended after report review.' : 'Reviewed by moderation team.'
    );
    if (note === null) return;
    try {
      await api.post(`/api/admin/reports/${reportId}/resolve/`, {
        action,
        admin_note: note,
        suspend_user: suspendUser,
      });
      notify(suspendUser ? 'Report resolved & user suspended.' : `Report ${action}d.`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reports & Safety</h1>
          <p>Investigate member-submitted abuse, fake profile, and spam reports.</p>
        </div>
      </div>

      <div className="tabs">
        {[['open', 'Open'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed'], ['', 'All']].map(([val, label]) => (
          <button key={label} className={`tab-btn ${statusFilter === val ? 'active' : ''}`} onClick={() => setStatusFilter(val)}>
            {label}
          </button>
        ))}
      </div>

      {reports.length === 0 ? (
        <div className="card empty-state">
          <AlertTriangle size={30} color="var(--success)" />
          <h3>No {statusFilter || ''} reports</h3>
          <p>The safety queue is clear.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {reports.map((r) => (
            <div key={r.id} className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="badge badge-danger">{r.reason_label}</span>
                    <span className={`badge badge-${r.status === 'open' ? 'warning' : r.status === 'resolved' ? 'success' : 'neutral'}`}>{r.status}</span>
                    {r.reported_is_suspended && <span className="badge badge-danger">Already Suspended</span>}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    Reported: {r.reported_name} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({r.reported_code} · {r.reported_email})</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    Filed by {r.reporter_name} ({r.reporter_email}) on {new Date(r.created_at).toLocaleDateString()}
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: 13.5 }}>{r.description}</p>
                  {r.admin_note && (
                    <div style={{ fontSize: 12.5, color: 'var(--primary)', marginTop: 8 }}>
                      <strong>Admin note:</strong> {r.admin_note}
                    </div>
                  )}
                </div>

                {r.status === 'open' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn btn-success btn-sm" onClick={() => resolve(r.id, 'resolve', false)}>
                      <Check size={13} /> Resolve
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => resolve(r.id, 'resolve', true)}>
                      <Ban size={13} /> Resolve & Suspend
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => resolve(r.id, 'dismiss', false)}>
                      <X size={13} /> Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
