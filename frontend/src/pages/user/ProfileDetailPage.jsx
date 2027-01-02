/**
 * Full profile view for one member — displays biodata, match breakdown,
 * contact privacy unlock, shortlist/ignore/block, and safety report modal.
 */
import { ArrowLeft, Ban, Bookmark, CheckCircle2, EyeOff, Flag, Heart, Lock, Mail, MessageCircle, Phone, ShieldCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import Avatar from '../../components/Avatar';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';

export default function ProfileDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, notify } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [interestNote, setInterestNote] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ reason: 'fake_profile', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/api/profiles/${id}/`);
      setProfile(data);
    } catch (err) {
      notify(err.message, 'error');
      navigate('/discover');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, notify]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !profile) {
    return <div className="container page-shell">Loading profile…</div>;
  }

  const isOwner = user?.id === profile.user_id;
  const rel = profile.relationship || {};

  const sendInterest = async () => {
    try {
      await api.post('/api/match/interests/', { receiver_id: profile.user_id, message: interestNote });
      notify('Interest sent successfully!', 'success');
      setInterestNote('');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleAction = async (endpoint, msgFn) => {
    try {
      const res = await api.post(endpoint);
      notify(msgFn(res), 'info');
      if (endpoint.includes('/block/') && res.blocked) navigate('/discover');
      else load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const unlockContact = async () => {
    try {
      await api.post(`/api/match/unlock-contact/${profile.user_id}/`);
      notify('Contact details unlocked!', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const submitReport = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/match/report/', {
        reported_user: profile.user_id,
        ...reportForm,
      });
      notify(res.message, 'success');
      setReportOpen(false);
      setReportForm({ reason: 'fake_profile', description: '' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const row = (label, value) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5, gap: 16 }}>
      <span style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontWeight: 600, textAlign: 'right' }}>{value || '—'}</span>
    </div>
  );

  return (
    <div className="container page-shell">
      <Link to="/discover" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} /> Back to Discover
      </Link>

      <div className="grid-2" style={{ gridTemplateColumns: '340px 1fr', alignItems: 'start', gap: 24 }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ overflow: 'hidden' }}>
            <Avatar name={profile.full_name} url={profile.avatar_url} locked={profile.photos_locked} gender={profile.gender} size="card" />
            <div className="card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge badge-neutral">{profile.profile_code}</span>
                {profile.is_verified && <span className="badge badge-success"><ShieldCheck size={12} /> Verified</span>}
              </div>
              <h1 style={{ fontSize: '2rem', marginTop: 10 }}>{profile.full_name}</h1>
              <p style={{ margin: '4px 0 14px', color: 'var(--text-muted)', fontSize: 13.5 }}>
                {[profile.age ? `${profile.age} yrs` : null, profile.height_cm ? `${profile.height_cm} cm` : null, profile.city].filter(Boolean).join(' · ')}
              </p>

              {!isOwner && !user?.is_admin && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {rel.is_accepted ? (
                    <Link to={`/messages?user=${profile.user_id}`} className="btn btn-success">
                      <MessageCircle size={15} /> Open Private Chat
                    </Link>
                  ) : rel.sent_interest?.status === 'pending' ? (
                    <button className="btn btn-soft" disabled>Interest Sent (Pending)</button>
                  ) : (
                    <>
                      <textarea
                        className="textarea"
                        style={{ minHeight: 68 }}
                        placeholder="Optional introduction note…"
                        value={interestNote}
                        onChange={(e) => setInterestNote(e.target.value)}
                      />
                      <button className="btn btn-primary" onClick={sendInterest}>
                        <Heart size={15} /> Express Interest
                      </button>
                    </>
                  )}

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className={`btn btn-sm ${rel.is_shortlisted ? 'btn-gold' : 'btn-secondary'}`}
                      style={{ flex: 1 }}
                      onClick={() => toggleAction(`/api/match/shortlist/${profile.user_id}/`, (r) => r.shortlisted ? 'Shortlisted' : 'Removed from shortlist')}
                    >
                      <Bookmark size={14} /> {rel.is_shortlisted ? 'Shortlisted' : 'Shortlist'}
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleAction(`/api/match/ignore/${profile.user_id}/`, (r) => r.ignored ? 'Hidden from Discover' : 'Restored to Discover')}
                      title="Ignore"
                    >
                      <EyeOff size={14} />
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => toggleAction(`/api/match/block/${profile.user_id}/`, (r) => r.blocked ? 'Member blocked' : 'Unblocked')}
                      title="Block"
                    >
                      <Ban size={14} />
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => setReportOpen(true)} title="Report profile">
                      <Flag size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: '1.35rem', marginBottom: 10 }}>Contact Details</h3>
            {profile.contact_info?.visible ? (
              <div style={{ display: 'grid', gap: 8, fontSize: 13.5 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={15} color="var(--primary)" /> {profile.contact_info.phone}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={15} color="var(--primary)" /> {profile.contact_info.email}</div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', gap: 8, color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
                  <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{profile.contact_info?.reason}</span>
                </div>
                {!isOwner && (
                  <button className="btn btn-gold btn-sm" style={{ width: '100%' }} onClick={unlockContact}>
                    Unlock Contact Details
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 20 }}>
          {profile.about_me && (
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.65rem', marginBottom: 8 }}>About {profile.full_name.split(' ')[0]}</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>{profile.about_me}</p>
              {profile.hobbies && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                  {profile.hobbies.split(',').map((h) => (
                    <span key={h} className="badge badge-primary">{h.trim()}</span>
                  ))}
                </div>
              )}
            </div>
          )}

          {profile.match_details && profile.match_details.breakdown?.length > 0 && !isOwner && (
            <div className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ fontSize: '1.65rem' }}>Preference Compatibility</h2>
                <span className="badge badge-primary">{profile.match_details.score}% Match</span>
              </div>
              <div className="progress-track" style={{ marginBottom: 14 }}>
                <div className="progress-fill" style={{ width: `${profile.match_details.score}%` }} />
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                {profile.match_details.breakdown.map((b) => (
                  <div key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    {b.matched ? <CheckCircle2 size={16} color="var(--success)" /> : <XCircle size={16} color="var(--text-light)" />}
                    <span><strong>{b.label}:</strong> {b.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card card-pad">
            <h2 style={{ fontSize: '1.65rem', marginBottom: 8 }}>Background & Lifestyle</h2>
            <div className="grid-2" style={{ gap: '0 28px' }}>
              <div>
                {row('Marital Status', profile.marital_status?.replace('_', ' '))}
                {row('Religion', profile.religion)}
                {row('Community', profile.community)}
                {row('Mother Tongue', profile.mother_tongue)}
                {row('Diet', profile.diet?.replace('_', ' '))}
                {row('Smoking / Drinking', `${profile.smoking} / ${profile.drinking}`)}
              </div>
              <div>
                {row('Education', profile.education)}
                {row('Profession', profile.profession)}
                {row('Company', profile.company)}
                {row('Annual Income', profile.annual_income_lpa ? `₹${profile.annual_income_lpa} LPA` : 'Not disclosed')}
                {row('Family Type', profile.family_type)}
                {row('Family Values', profile.family_values)}
              </div>
            </div>
          </div>

          {(profile.rashi || profile.nakshatra || profile.birth_place || profile.father_occupation || profile.mother_occupation) && (
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.65rem', marginBottom: 8 }}>Family & Horoscope</h2>
              <div className="grid-2" style={{ gap: '0 28px' }}>
                <div>
                  {row("Father's Occupation", profile.father_occupation)}
                  {row("Mother's Occupation", profile.mother_occupation)}
                  {row('Siblings', profile.siblings_count)}
                  {row('Family Location', profile.family_location)}
                </div>
                <div>
                  {row('Rashi', profile.rashi)}
                  {row('Nakshatra', profile.nakshatra)}
                  {row('Birth Place', profile.birth_place)}
                  {row('Manglik', profile.manglik?.replace('_', ' '))}
                </div>
              </div>
            </div>
          )}

          {profile.photos?.length > 1 && (
            <div className="card card-pad">
              <h2 style={{ fontSize: '1.65rem', marginBottom: 12 }}>Photos</h2>
              <div className="grid-3">
                {profile.photos.map((ph) => (
                  <img key={ph.id} src={ph.url} alt="" style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 12 }} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={reportOpen} title="Report Profile" onClose={() => setReportOpen(false)}>
        <form onSubmit={submitReport} style={{ display: 'grid', gap: 14 }}>
          <div className="field">
            <label>Reason</label>
            <select className="select" value={reportForm.reason} onChange={(e) => setReportForm((f) => ({ ...f, reason: e.target.value }))}>
              <option value="fake_profile">Fake Profile</option>
              <option value="harassment">Harassment</option>
              <option value="scam">Financial Scam / Fraud</option>
              <option value="inappropriate_photo">Inappropriate Photo</option>
              <option value="spam">Spam / Solicitation</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="field">
            <label>Details</label>
            <textarea
              className="textarea"
              required
              placeholder="Briefly explain why you are reporting this profile…"
              value={reportForm.description}
              onChange={(e) => setReportForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-danger">Submit Report</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
