/**
 * Interests inbox/outbox — Received, Sent, Accepted Matches, and Declined requests.
 */
import { Check, Heart, MessageCircle, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../context/AuthContext';

const BOXES = [
  { id: 'received', label: 'Received' },
  { id: 'sent', label: 'Sent' },
  { id: 'accepted', label: 'Accepted Matches' },
  { id: 'declined', label: 'Declined' },
];

export default function InterestsPage() {
  const { user, notify } = useAuth();
  const [box, setBox] = useState('received');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/api/match/interests/?box=${box}`);
      setItems(data || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [box, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (interestId, action) => {
    try {
      await api.post(`/api/match/interests/${interestId}/respond/`, { action });
      notify(
        action === 'accept' ? 'Interest accepted! Chat unlocked.' : action === 'decline' ? 'Interest declined.' : 'Interest withdrawn.',
        action === 'accept' ? 'success' : 'info'
      );
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Interests & Connections</h1>
          <p>Respond to incoming requests, track sent interests, and start chatting with accepted matches.</p>
        </div>
      </div>

      <div className="tabs">
        {BOXES.map((b) => (
          <button key={b.id} className={`tab-btn ${box === b.id ? 'active' : ''}`} onClick={() => setBox(b.id)}>
            {b.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card empty-state">Loading interests…</div>
      ) : items.length === 0 ? (
        <div className="card empty-state">
          <Heart size={32} color="var(--gold)" />
          <h3>No {box} interests</h3>
          <p>Visit Discover to find compatible profiles and start connecting.</p>
          <Link to="/discover" className="btn btn-primary btn-sm">Browse Matches</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {items.map((item) => {
            const other = item.sender === user?.id ? item.receiver_profile : item.sender_profile;
            if (!other) return null;
            return (
              <div key={item.id} className="card card-pad" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 250 }}>
                  <Link to={`/profiles/${other.id}`}>
                    <Avatar name={other.full_name} url={other.avatar_url} locked={other.photos_locked} size={60} />
                  </Link>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Link to={`/profiles/${other.id}`}><h3 style={{ fontSize: '1.45rem' }}>{other.full_name}</h3></Link>
                      <span className="badge badge-neutral">{other.profile_code}</span>
                      <span className={`badge badge-${item.status === 'accepted' ? 'success' : item.status === 'declined' ? 'danger' : 'warning'}`}>
                        {item.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                      {[other.age ? `${other.age} yrs` : null, other.profession, other.city].filter(Boolean).join(' · ')}
                    </div>
                    {item.message && (
                      <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 6, fontStyle: 'italic' }}>
                        “{item.message}”
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {box === 'received' && item.status === 'pending' && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => respond(item.id, 'accept')}>
                        <Check size={14} /> Accept
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => respond(item.id, 'decline')}>
                        <X size={14} /> Decline
                      </button>
                    </>
                  )}
                  {box === 'sent' && item.status === 'pending' && (
                    <button className="btn btn-secondary btn-sm" onClick={() => respond(item.id, 'withdraw')}>
                      <Undo2 size={14} /> Withdraw
                    </button>
                  )}
                  {item.status === 'accepted' && (
                    <Link to={`/messages?user=${other.user_id}`} className="btn btn-success btn-sm">
                      <MessageCircle size={14} /> Chat Now
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
