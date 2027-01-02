/**
 * Logged-in member's home dashboard — shows KPI counts, completeness bar,
 * current membership plan, recent alerts, and top recommended matches.
 */
import { AlertTriangle, Bell, Bookmark, Crown, Eye, Heart, Mail, Sparkles, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import ProfileCard from '../../components/ProfileCard';
import { useAuth } from '../../context/AuthContext';

export default function UserDashboard() {
  const { notify } = useAuth();
  const [data, setData] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    api.get('/api/match/dashboard/')
      .then(setData)
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleInterest = async (profile) => {
    setBusyId(profile.user_id);
    try {
      await api.post('/api/match/interests/', { receiver_id: profile.user_id });
      notify(`Interest sent to ${profile.full_name}`, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleShortlist = async (profile) => {
    setBusyId(profile.user_id);
    try {
      const res = await api.post(`/api/match/shortlist/${profile.user_id}/`);
      notify(res.shortlisted ? 'Added to shortlist' : 'Removed from shortlist', 'info');
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!data) {
    return <div className="container page-shell">Loading dashboard…</div>;
  }

  const s = data.stats;

  return (
    <div className="container page-shell">
      <div className="member-welcome-banner">
        <img src="/images/cta-couple.jpg" alt="Celebration banner" />
        <div className="member-welcome-overlay">
          <div>
            <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E6CA82', fontWeight: 700, marginBottom: 4 }}>
              Profile ID · {data.profile_code}
            </div>
            <h1 className="display-serif" style={{ fontSize: '2.15rem', color: '#fff', marginBottom: 4 }}>
              Welcome back, {data.full_name?.split(' ')[0] || 'Member'}
            </h1>
            <p style={{ margin: 0, color: '#E7D5DB', fontSize: 13.8 }}>
              Here is a curated snapshot of your matches, interests, and profile activity.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link
              to="/my-profile"
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(230,202,130,0.45)', color: '#fff' }}
            >
              Edit Profile
            </Link>
            <Link to="/discover" className="btn btn-gold btn-sm">
              <Sparkles size={15} /> Browse Matches
            </Link>
          </div>
        </div>
      </div>

      {data.approval_status === 'pending' && (
        <div className="banner banner-warning">
          <AlertTriangle size={18} />
          <span>
            <strong>Profile Pending Review:</strong> Complete your details and photos while our Admin team approves your profile for public discovery.
          </span>
        </div>
      )}
      {data.approval_status === 'rejected' && (
        <div className="banner banner-danger">
          <AlertTriangle size={18} />
          <span>
            <strong>Profile Needs Changes:</strong> {data.rejection_reason || 'Please update your profile details.'}
          </span>
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: 24 }}>
        <Link to="/interests" className="card kpi-card">
          <div>
            <div className="kpi-value">{s.received_pending}</div>
            <div className="kpi-label">Pending Interests</div>
          </div>
          <div className="kpi-icon"><Heart size={19} /></div>
        </Link>
        <Link to="/messages" className="card kpi-card">
          <div>
            <div className="kpi-value">{s.accepted_matches}</div>
            <div className="kpi-label">Accepted Matches ({s.unread_messages} unread)</div>
          </div>
          <div className="kpi-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><Mail size={19} /></div>
        </Link>
        <Link to="/discover?tab=shortlisted" className="card kpi-card">
          <div>
            <div className="kpi-value">{s.shortlisted}</div>
            <div className="kpi-label">Shortlisted Profiles</div>
          </div>
          <div className="kpi-icon" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}><Bookmark size={19} /></div>
        </Link>
        <Link to="/notifications" className="card kpi-card">
          <div>
            <div className="kpi-value">{s.profile_views}</div>
            <div className="kpi-label">Profile Viewers</div>
          </div>
          <div className="kpi-icon"><Eye size={19} /></div>
        </Link>
      </div>

      <div className="grid-3" style={{ marginBottom: 28 }}>
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <UserCheck size={18} color="var(--primary)" />
              <h3 style={{ fontSize: '1.18rem' }}>Profile Completeness</h3>
            </div>
            <span className="badge badge-primary">{data.completeness_score}%</span>
          </div>
          <div className="progress-track" style={{ marginBottom: 10 }}>
            <div className="progress-fill" style={{ width: `${data.completeness_score}%` }} />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
            Complete profiles with photos and family details get more quality responses.
          </p>
        </div>

        <div className="card card-pad" style={data.active_plan ? { borderColor: '#A7F3D0', background: '#F7FEFB' } : { borderColor: '#EAD7A4', background: '#FBF7EE' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Crown size={18} color={data.active_plan ? 'var(--success)' : 'var(--accent-dark)'} />
              <h3 style={{ fontSize: '1.18rem' }}>{data.active_plan ? `${data.active_plan.name} Plan` : 'Free Plan'}</h3>
            </div>
            <span className={`badge badge-${data.active_plan ? 'success' : 'gold'}`}>
              {data.active_plan ? 'Active' : `${data.free_message_limit || 3} msgs free`}
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-muted)' }}>
            {data.active_plan
              ? `Unlimited chat · ${data.active_plan.contact_unlocks_remaining} contact unlocks left · Valid until ${new Date(data.active_plan.ends_at).toLocaleDateString()}.`
              : `Your first ${data.free_message_limit || 3} messages per match are free. Upgrade to Silver (₹1) for unlimited messaging.`}
          </p>
          <Link to="/membership" className={`btn btn-sm ${data.active_plan ? 'btn-secondary' : 'btn-gold'}`}>
            {data.active_plan ? 'Manage Plan' : 'Upgrade · ₹1 Silver'}
          </Link>
        </div>

        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ fontSize: '1.18rem' }}>Recent Alerts</h3>
            <Link to="/notifications" style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600 }}>View all</Link>
          </div>
          {data.recent_notifications.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>No notifications yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 9 }}>
              {data.recent_notifications.slice(0, 3).map((n) => (
                <div key={n.id} style={{ display: 'flex', gap: 9, fontSize: 12.8, alignItems: 'flex-start' }}>
                  <Bell size={14} color={n.is_read ? 'var(--text-light)' : 'var(--primary)'} style={{ marginTop: 3, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: n.is_read ? 500 : 700 }}>{n.title}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>{n.body}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ fontSize: '1.9rem' }}>Top Recommended Matches</h2>
        <Link to="/discover" className="btn btn-secondary btn-sm">Explore all</Link>
      </div>

      {data.top_matches.length === 0 ? (
        <div className="card empty-state">
          <Sparkles size={32} color="var(--gold)" />
          <h3>No matches found yet</h3>
          <p>Try broadening your partner preferences to discover more profiles.</p>
          <Link to="/preferences" className="btn btn-primary btn-sm">Update Preferences</Link>
        </div>
      ) : (
        <div className="grid-4">
          {data.top_matches.map((p) => (
            <ProfileCard
              key={p.id}
              profile={p}
              busyId={busyId}
              onSendInterest={handleInterest}
              onToggleShortlist={handleShortlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}
