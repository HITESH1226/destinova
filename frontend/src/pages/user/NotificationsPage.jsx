/**
 * Displays in-app notifications and the list of members who viewed your profile.
 */
import { Bell, CheckCheck, Eye } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../context/AuthContext';

export default function NotificationsPage() {
  const { notify } = useAuth();
  const [notifs, setNotifs] = useState([]);
  const [viewers, setViewers] = useState([]);
  const [tab, setTab] = useState('alerts');

  const load = useCallback(async () => {
    try {
      const [n, v] = await Promise.all([
        api.get('/api/match/notifications/'),
        api.get('/api/match/views/'),
      ]);
      setNotifs(n || []);
      setViewers(v || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await api.post('/api/match/notifications/mark-read/', {});
    notify('All notifications marked as read.', 'info');
    load();
  };

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Alerts & Profile Activity</h1>
          <p>Stay updated on interests, matches, moderation decisions, and profile viewers.</p>
        </div>
        {tab === 'alerts' && notifs.some((n) => !n.is_read) && (
          <button className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'alerts' ? 'active' : ''}`} onClick={() => setTab('alerts')}>
          <Bell size={14} /> Notifications ({notifs.length})
        </button>
        <button className={`tab-btn ${tab === 'viewers' ? 'active' : ''}`} onClick={() => setTab('viewers')}>
          <Eye size={14} /> Who Viewed Me ({viewers.length})
        </button>
      </div>

      {tab === 'alerts' ? (
        notifs.length === 0 ? (
          <div className="card empty-state"><Bell size={30} /><h3>All caught up</h3><p>No alerts right now.</p></div>
        ) : (
          <div className="card">
            {notifs.map((n, idx) => (
              <div
                key={n.id}
                style={{
                  padding: '16px 20px',
                  borderBottom: idx < notifs.length - 1 ? '1px solid var(--border)' : 'none',
                  background: n.is_read ? 'transparent' : 'var(--primary-soft)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-neutral">{n.category}</span>
                    <strong>{n.title}</strong>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 4 }}>{n.body}</div>
                </div>
                {n.link && <Link to={n.link} className="btn btn-secondary btn-sm">Open</Link>}
              </div>
            ))}
          </div>
        )
      ) : viewers.length === 0 ? (
        <div className="card empty-state"><Eye size={30} /><h3>No profile views yet</h3></div>
      ) : (
        <div className="grid-3">
          {viewers.map((v) => (
            <Link key={v.id} to={`/profiles/${v.id}`} className="card card-pad-sm" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar name={v.full_name} url={v.avatar_url} locked={v.photos_locked} size={52} />
              <div>
                <div style={{ fontWeight: 700 }}>{v.full_name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {[v.age ? `${v.age} yrs` : null, v.city].filter(Boolean).join(' · ')}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--primary)', marginTop: 2 }}>
                  Viewed {new Date(v.viewed_at).toLocaleDateString()}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
