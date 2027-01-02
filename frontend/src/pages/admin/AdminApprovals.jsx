/**
 * Admin moderation queue for approving or rejecting new member profiles and uploaded photos.
 */
import { Check, CheckCircle2, Image, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function AdminApprovals() {
  const { notify } = useAuth();
  const [queue, setQueue] = useState({ profiles: [], photos: [] });

  const load = useCallback(() => {
    api.get('/api/admin/approvals/')
      .then(setQueue)
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const moderateProfile = async (userId, action) => {
    const reason = action === 'reject_profile'
      ? (window.prompt('Rejection note for the member:', 'Please complete your bio and verify details.') || '')
      : '';
    if (action === 'reject_profile' && !reason) return;
    try {
      await api.post(`/api/admin/users/${userId}/action/`, { action, reason });
      notify(action === 'approve_profile' ? 'Profile approved & live!' : 'Profile returned for changes.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const moderatePhoto = async (photoId, action) => {
    try {
      await api.post(`/api/admin/photos/${photoId}/moderate/`, { action });
      notify(`Photo ${action}d.`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Approvals Queue</h1>
          <p>Review newly registered member profiles and uploaded photos before they become publicly visible.</p>
        </div>
      </div>

      <h2 style={{ fontSize: '1.65rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
        <ShieldCheck size={20} color="var(--primary)" /> Pending Profiles ({queue.profiles.length})
      </h2>

      {queue.profiles.length === 0 ? (
        <div className="card empty-state" style={{ marginBottom: 28 }}>
          <CheckCircle2 size={30} color="var(--success)" />
          <h3>All profiles reviewed</h3>
          <p>No pending profiles waiting in the queue.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14, marginBottom: 32 }}>
          {queue.profiles.map((p) => (
            <div key={p.id} className="card card-pad" style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '1.5rem' }}>{p.full_name}</h3>
                  <span className="badge badge-neutral">{p.profile_code}</span>
                  <span className="badge badge-warning">{p.completeness_score}% complete</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                  {p.email} · {[p.gender, p.age ? `${p.age} yrs` : null, p.city, p.religion, p.profession].filter(Boolean).join(' · ')}
                </div>
                {p.about_me && <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>{p.about_me}</p>}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={() => moderateProfile(p.user_id, 'approve_profile')}>
                  <Check size={14} /> Approve
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => moderateProfile(p.user_id, 'reject_profile')}>
                  <X size={14} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{ fontSize: '1.65rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Image size={20} color="var(--primary)" /> Pending Photos ({queue.photos.length})
      </h2>

      {queue.photos.length === 0 ? (
        <div className="card empty-state">
          <CheckCircle2 size={30} color="var(--success)" />
          <h3>All photos moderated</h3>
          <p>Uploaded profile photos will appear here for approval.</p>
        </div>
      ) : (
        <div className="grid-3">
          {queue.photos.map((ph) => (
            <div key={ph.id} className="card" style={{ overflow: 'hidden' }}>
              <img src={ph.url} alt="" style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }} />
              <div className="card-pad-sm">
                <div style={{ fontWeight: 700 }}>{ph.full_name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>{ph.profile_code}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => moderatePhoto(ph.id, 'approve')}>
                    <Check size={13} /> Approve
                  </button>
                  <button className="btn btn-danger btn-sm" style={{ flex: 1 }} onClick={() => moderatePhoto(ph.id, 'reject')}>
                    <X size={13} /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
