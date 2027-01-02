/**
 * Private 1-to-1 chat for accepted matches.
 * Free users get 3 messages per conversation; the 4th shows an upgrade paywall.
 */
import { Crown, Lock, MessageCircle, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../context/AuthContext';

export default function MessagesPage() {
  const { user, notify, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [threads, setThreads] = useState([]);
  const [activeUserId, setActiveUserId] = useState(
    searchParams.get('user') ? Number(searchParams.get('user')) : null
  );
  const [messages, setMessages] = useState([]);
  const [quota, setQuota] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const loadThreads = useCallback(async () => {
    try {
      const data = await api.get('/api/match/conversations/');
      setThreads(data || []);
      if (!activeUserId && data?.length > 0) {
        setActiveUserId(data[0].other_user_id);
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [activeUserId, notify]);

  const loadMessages = useCallback(async (uid) => {
    if (!uid) return;
    try {
      const data = await api.get(`/api/match/conversations/${uid}/messages/`);
      if (Array.isArray(data)) {
        setMessages(data);
        setQuota(null);
      } else {
        setMessages(data.messages || []);
        setQuota(data.quota || null);
      }
    } catch {
      // ignore polling transient errors
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!activeUserId) return;
    loadMessages(activeUserId);
    const timer = setInterval(() => loadMessages(activeUserId), 6000);
    return () => clearInterval(timer);
  }, [activeUserId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeThread = threads.find((t) => t.other_user_id === activeUserId);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !activeUserId) return;
    setSending(true);
    try {
      const res = await api.post(`/api/match/conversations/${activeUserId}/messages/`, { body: draft });
      setMessages((prev) => [...prev, res]);
      if (res.quota) setQuota(res.quota);
      setDraft('');
      loadThreads();
      refreshUser();
    } catch (err) {
      if (err.status === 402 && err.data?.quota) {
        setQuota(err.data.quota);
      }
      notify(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Messages</h1>
          <p>First <strong>3 messages per match are free</strong>. Upgrade to Silver (₹1), Gold, or Platinum for unlimited chat.</p>
        </div>
        {!user?.active_plan && !user?.is_admin && (
          <Link to="/membership" className="btn btn-gold btn-sm">
            <Crown size={14} /> Go Unlimited · ₹1
          </Link>
        )}
      </div>

      {threads.length === 0 ? (
        <div className="card empty-state">
          <MessageCircle size={34} color="var(--gold)" />
          <h3>No conversations yet</h3>
          <p>Accept a match interest to unlock private messaging (3 free messages included per match).</p>
          <Link to="/interests" className="btn btn-primary btn-sm">View Interests</Link>
        </div>
      ) : (
        <div className="card chat-shell">
          <div className="chat-sidebar">
            {threads.map((t) => (
              <button
                key={t.conversation_id}
                className={`chat-thread-item ${t.other_user_id === activeUserId ? 'active' : ''}`}
                onClick={() => setActiveUserId(t.other_user_id)}
              >
                <Avatar name={t.full_name} url={t.avatar_url} size={44} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.full_name}
                    </strong>
                    {t.unread_count > 0 && <span className="badge badge-primary">{t.unread_count}</span>}
                  </div>
                  <div style={{ fontSize: 12.2, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.last_message || 'Say hello!'}
                  </div>
                  {t.quota && (
                    <div style={{ marginTop: 4 }}>
                      {t.quota.is_premium ? (
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--success)' }}>Unlimited</span>
                      ) : t.quota.locked ? (
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--danger)' }}>Upgrade required</span>
                      ) : (
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent-dark)' }}>
                          {t.quota.remaining_free} of {t.quota.free_limit} free left
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>

          <div className="chat-main">
            {activeThread && (
              <div className="chat-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar name={activeThread.full_name} url={activeThread.avatar_url} size={40} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                      <Link to={`/profiles/${activeThread.profile_id}`}>{activeThread.full_name}</Link>
                      {activeThread.is_verified && <ShieldCheck size={14} color="var(--success)" />}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {activeThread.profile_code} · {activeThread.city}
                    </div>
                  </div>
                </div>
                <Link to={`/profiles/${activeThread.profile_id}`} className="btn btn-secondary btn-sm">View Profile</Link>
              </div>
            )}

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 40, fontSize: 13.5 }}>
                  Start the conversation with a warm introduction! Your first 3 messages are free.
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.sender === user?.id;
                  return (
                    <div key={m.id} className={`bubble-row ${mine ? 'mine' : ''}`}>
                      <div className={`bubble ${mine ? 'mine' : 'theirs'}`}>
                        <div>{m.body}</div>
                        <div className="bubble-time">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {quota && !quota.locked && (
              <div className={`chat-quota-bar ${quota.is_premium ? 'premium' : ''}`}>
                {quota.is_premium ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={13} /> Unlimited messaging active with your membership
                  </span>
                ) : (
                  <>
                    <span>
                      <strong>{quota.remaining_free}</strong> of {quota.free_limit} free message{quota.remaining_free === 1 ? '' : 's'} remaining in this chat
                    </span>
                    <Link to="/membership" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                      Upgrade for ₹1 →
                    </Link>
                  </>
                )}
              </div>
            )}

            {quota?.locked ? (
              <div className="chat-paywall">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: 'rgba(201,162,75,0.22)',
                      color: '#F3DC9B',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Lock size={18} />
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>
                      You’ve used all 3 free messages in this chat
                    </div>
                    <div style={{ fontSize: 12.5, color: '#E7D5DB' }}>
                      Upgrade to <strong>Silver (₹1)</strong>, Gold, or Platinum to continue messaging {activeThread?.full_name || 'your match'}.
                    </div>
                  </div>
                  <Link to="/membership" className="btn btn-gold btn-sm">
                    <Crown size={14} /> Upgrade Membership
                  </Link>
                </div>
              </div>
            ) : (
              <form className="chat-composer" onSubmit={sendMessage}>
                <input
                  className="input"
                  placeholder="Write a respectful message…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={2000}
                />
                <button className="btn btn-primary" type="submit" disabled={sending || !draft.trim()}>
                  <Send size={15} /> Send
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
