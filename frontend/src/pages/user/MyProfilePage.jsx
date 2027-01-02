/**
 * Member's own profile editor with 6 tabs: Basic Info, Family & Lifestyle,
 * Horoscope, Photos, Privacy, and Account & Safety (including strong password change).
 */
import { Ban, Camera, KeyRound, Star, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setToken } from '../../api';
import Avatar from '../../components/Avatar';
import PasswordRules, { getPasswordError } from '../../components/PasswordRules';
import { useAuth } from '../../context/AuthContext';

export default function MyProfilePage() {
  const { notify, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('basic');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [deactivatePw, setDeactivatePw] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api.get('/api/profiles/me/');
      setProfile(data);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (tab === 'account') {
      api.get('/api/match/blocks/').then(setBlockedUsers).catch(() => {});
    }
  }, [tab]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const pwError = getPasswordError(pwForm.new_password);
    if (pwError) {
      notify(pwError, 'error');
      return;
    }
    try {
      const res = await api.post('/api/auth/change-password/', pwForm);
      if (res.token) setToken(res.token);
      setPwForm({ current_password: '', new_password: '' });
      notify('Password updated successfully!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const unblockMember = async (uid) => {
    try {
      await api.post(`/api/match/block/${uid}/`);
      setBlockedUsers((prev) => prev.filter((b) => b.user_id !== uid));
      notify('Member unblocked.', 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeactivate = async (e) => {
    e.preventDefault();
    if (!window.confirm('Deactivate your account? You will be signed out immediately.')) return;
    try {
      await api.post('/api/auth/deactivate/', { password: deactivatePw });
      notify('Account deactivated.', 'info');
      await logout();
      navigate('/');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  if (!profile) return <div className="container page-shell">Loading your profile…</div>;

  const set = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setProfile((p) => ({ ...p, [key]: val }));
  };

  const formatDateYearsAgo = (years) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years);
    return d.toISOString().split('T')[0];
  };
  const maxDob = formatDateYearsAgo(18);
  const minDob = formatDateYearsAgo(100);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...profile };
      ['photos', 'email', 'phone', 'is_verified', 'profile_created_by', 'approval_status', 'rejection_reason', 'completeness_score', 'age', 'profile_code'].forEach((k) => delete payload[k]);
      ['date_of_birth', 'height_cm', 'annual_income_lpa', 'siblings_count'].forEach((k) => {
        if (payload[k] === '') payload[k] = null;
      });
      const updated = await api.patch('/api/profiles/me/', payload);
      setProfile(updated);
      await refreshUser();
      notify('Profile updated successfully!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('image', file);
    try {
      await api.post('/api/profiles/photos/', fd);
      notify('Photo uploaded! Pending admin moderation.', 'success');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const setPrimary = async (photoId) => {
    try {
      await api.patch(`/api/profiles/photos/${photoId}/`, {});
      notify('Primary photo updated.', 'success');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deletePhoto = async (photoId) => {
    try {
      await api.del(`/api/profiles/photos/${photoId}/`);
      notify('Photo removed.', 'info');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const primaryPhoto = profile.photos?.find((ph) => ph.is_primary) || profile.photos?.[0];

  return (
    <div className="container page-shell">
      <div className="page-header" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <button
            type="button"
            onClick={() => setTab('photos')}
            title="Manage profile photos"
            style={{
              position: 'relative',
              background: 'transparent',
              border: '2px solid var(--gold)',
              borderRadius: '50%',
              padding: 3,
              cursor: 'pointer',
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <Avatar name={profile.full_name} url={primaryPhoto?.url || null} size={72} />
            <span
              style={{
                position: 'absolute',
                right: 0,
                bottom: 0,
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: 'var(--primary)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                border: '2px solid #fff',
              }}
            >
              <Camera size={12} />
            </span>
          </button>
          <div>
            <h1>{profile.full_name || 'My Profile'}</h1>
            <p>
              {profile.profile_code} · Completeness: <strong>{profile.completeness_score}%</strong> · Status:{' '}
              <span className={`badge badge-${profile.approval_status === 'approved' ? 'success' : profile.approval_status === 'rejected' ? 'danger' : 'warning'}`}>
                {profile.approval_status}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="tabs">
        {[
          ['basic', 'Basic & Career'],
          ['family', 'Family & Lifestyle'],
          ['astro', 'Horoscope (Optional)'],
          ['photos', `Photos (${profile.photos?.length || 0})`],
          ['privacy', 'Privacy Settings'],
          ['account', 'Account & Safety'],
        ].map(([id, label]) => (
          <button key={id} className={`tab-btn ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'photos' ? (
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: '1.65rem' }}>Profile Photo Gallery</h2>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Upload up to 6 JPG/PNG/WEBP photos (max 5 MB). New photos go through Admin review.
              </p>
            </div>
            <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
              <Upload size={15} /> {uploading ? 'Uploading…' : 'Upload Photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePhotoUpload} disabled={uploading} />
            </label>
          </div>

          {!profile.photos?.length ? (
            <div className="empty-state">
              <Camera size={32} color="var(--gold)" />
              <h3>No photos uploaded yet</h3>
              <p>Adding a clear photo helps verified members connect with confidence.</p>
            </div>
          ) : (
            <div className="grid-3">
              {profile.photos.map((ph) => (
                <div key={ph.id} className="card" style={{ overflow: 'hidden' }}>
                  <img src={ph.url} alt="" style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }} />
                  <div style={{ padding: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span className={`badge badge-${ph.moderation_status === 'approved' ? 'success' : ph.moderation_status === 'rejected' ? 'danger' : 'warning'}`}>
                      {ph.is_primary ? 'Primary · ' : ''}{ph.moderation_status}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {!ph.is_primary && (
                        <button className="btn btn-secondary btn-sm" onClick={() => setPrimary(ph.id)} title="Set as primary">
                          <Star size={13} />
                        </button>
                      )}
                      <button className="btn btn-danger btn-sm" onClick={() => deletePhoto(ph.id)} title="Delete photo">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'account' ? (
        <div style={{ display: 'grid', gap: 20 }}>
          <form className="card card-pad" onSubmit={handleChangePassword}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={18} color="var(--primary)" /> Change Password
            </h2>
            <div className="form-grid">
              <div className="field">
                <label>Current Password</label>
                <input
                  className="input"
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm((f) => ({ ...f, current_password: e.target.value }))}
                />
              </div>
              <div className="field">
                <label>New Password (8–64 chars, strong)</label>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((f) => ({ ...f, new_password: e.target.value }))}
                  placeholder="e.g. Destinova@2027"
                />
              </div>
            </div>
            <PasswordRules password={pwForm.new_password} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="submit" className="btn btn-primary btn-sm">Update Password</button>
            </div>
          </form>

          <div className="card card-pad">
            <h2 style={{ fontSize: '1.5rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Ban size={18} color="var(--primary)" /> Blocked Members ({blockedUsers.length})
            </h2>
            {blockedUsers.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>You haven’t blocked any members.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {blockedUsers.map((b) => (
                  <div key={b.user_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 10 }}>
                    <div>
                      <strong>{b.full_name}</strong>
                      <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-muted)' }}>{b.profile_code}</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => unblockMember(b.user_id)}>
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form className="card card-pad" style={{ borderColor: '#FECACA', background: '#FFFAFA' }} onSubmit={handleDeactivate}>
            <h2 style={{ fontSize: '1.45rem', color: 'var(--danger)', marginBottom: 6 }}>Deactivate Account</h2>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-muted)' }}>
              Confirm with your current password to deactivate your account and hide your profile immediately.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="input"
                type="password"
                required
                placeholder="Current password"
                style={{ maxWidth: 280 }}
                value={deactivatePw}
                onChange={(e) => setDeactivatePw(e.target.value)}
              />
              <button type="submit" className="btn btn-danger btn-sm">Deactivate My Account</button>
            </div>
          </form>
        </div>
      ) : (
        <form className="card card-pad" onSubmit={handleSave}>
          {tab === 'basic' && (
            <div className="form-grid">
              <div className="field"><label>Full Name</label><input className="input" required value={profile.full_name || ''} onChange={set('full_name')} /></div>
              <div className="field">
                <label>Gender</label>
                <select className="select" value={profile.gender || 'other'} onChange={set('gender')}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Date of Birth (18+ only) *</label>
                <input
                  className="input"
                  type="date"
                  required
                  min={minDob}
                  max={maxDob}
                  value={profile.date_of_birth || ''}
                  onChange={set('date_of_birth')}
                />
              </div>
              <div className="field"><label>Height (cm)</label><input className="input" type="number" min={120} max={230} value={profile.height_cm ?? ''} onChange={set('height_cm')} /></div>
              <div className="field">
                <label>Marital Status</label>
                <select className="select" value={profile.marital_status || 'never_married'} onChange={set('marital_status')}>
                  <option value="never_married">Never Married</option>
                  <option value="divorced">Divorced</option>
                  <option value="widowed">Widowed</option>
                  <option value="awaiting_divorce">Awaiting Divorce</option>
                </select>
              </div>
              <div className="field"><label>Mother Tongue</label><input className="input" value={profile.mother_tongue || ''} onChange={set('mother_tongue')} /></div>
              <div className="field"><label>Religion</label><input className="input" value={profile.religion || ''} onChange={set('religion')} /></div>
              <div className="field"><label>Community / Caste</label><input className="input" value={profile.community || ''} onChange={set('community')} /></div>
              <div className="field"><label>City</label><input className="input" value={profile.city || ''} onChange={set('city')} /></div>
              <div className="field"><label>State</label><input className="input" value={profile.state || ''} onChange={set('state')} /></div>
              <div className="field">
                <label>Highest Education</label>
                <input className="input" value={profile.education || ''} onChange={set('education')} />
              </div>
              <div className="field">
                <label>Profession</label>
                <input className="input" value={profile.profession || ''} onChange={set('profession')} />
              </div>
              <div className="field">
                <label>Company</label>
                <input className="input" value={profile.company || ''} onChange={set('company')} />
              </div>
              <div className="field">
                <label>Annual Income (₹ LPA)</label>
                <input className="input" type="number" step="0.5" value={profile.annual_income_lpa ?? ''} onChange={set('annual_income_lpa')} />
              </div>
              <div className="field span-2">
                <label>About Me</label>
                <textarea
                  className="textarea"
                  value={profile.about_me || ''}
                  onChange={set('about_me')}
                  placeholder="Share your values, interests, and what matters most to you…"
                />
              </div>
            </div>
          )}

          {tab === 'family' && (
            <div className="form-grid">
              <div className="field">
                <label>Family Type</label>
                <select className="select" value={profile.family_type || ''} onChange={set('family_type')}>
                  <option value="">Select</option>
                  <option value="nuclear">Nuclear</option>
                  <option value="joint">Joint</option>
                </select>
              </div>
              <div className="field">
                <label>Family Values</label>
                <select className="select" value={profile.family_values || ''} onChange={set('family_values')}>
                  <option value="">Select</option>
                  <option value="traditional">Traditional</option>
                  <option value="moderate">Moderate</option>
                  <option value="liberal">Liberal</option>
                </select>
              </div>
              <div className="field">
                <label>Father's Occupation</label>
                <input className="input" value={profile.father_occupation || ''} onChange={set('father_occupation')} />
              </div>
              <div className="field">
                <label>Mother's Occupation</label>
                <input className="input" value={profile.mother_occupation || ''} onChange={set('mother_occupation')} />
              </div>
              <div className="field">
                <label>Siblings Count</label>
                <input className="input" type="number" min={0} max={15} value={profile.siblings_count ?? ''} onChange={set('siblings_count')} />
              </div>
              <div className="field">
                <label>Family Location</label>
                <input className="input" value={profile.family_location || ''} onChange={set('family_location')} />
              </div>
              <div className="field">
                <label>Diet</label>
                <select className="select" value={profile.diet || ''} onChange={set('diet')}>
                  <option value="">Select</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_vegetarian">Non-Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="jain">Jain</option>
                </select>
              </div>
              <div className="field">
                <label>Smoking</label>
                <select className="select" value={profile.smoking || 'no'} onChange={set('smoking')}>
                  <option value="no">No</option>
                  <option value="occasionally">Occasionally</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
              <div className="field">
                <label>Drinking</label>
                <select className="select" value={profile.drinking || 'no'} onChange={set('drinking')}>
                  <option value="no">No</option>
                  <option value="occasionally">Occasionally</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
              <div className="field span-2">
                <label>Hobbies & Interests (comma-separated)</label>
                <input
                  className="input"
                  value={profile.hobbies || ''}
                  onChange={set('hobbies')}
                  placeholder="Reading, travel, classical music, cooking"
                />
              </div>
            </div>
          )}

          {tab === 'astro' && (
            <div className="form-grid">
              <div className="field">
                <label>Birth Time</label>
                <input className="input" value={profile.birth_time || ''} onChange={set('birth_time')} placeholder="e.g. 08:30 AM" />
              </div>
              <div className="field">
                <label>Birth Place</label>
                <input className="input" value={profile.birth_place || ''} onChange={set('birth_place')} />
              </div>
              <div className="field">
                <label>Rashi (Moon Sign)</label>
                <input className="input" value={profile.rashi || ''} onChange={set('rashi')} />
              </div>
              <div className="field">
                <label>Nakshatra</label>
                <input className="input" value={profile.nakshatra || ''} onChange={set('nakshatra')} />
              </div>
              <div className="field">
                <label>Gotra</label>
                <input className="input" value={profile.gotra || ''} onChange={set('gotra')} />
              </div>
              <div className="field">
                <label>Manglik</label>
                <select className="select" value={profile.manglik || 'dont_know'} onChange={set('manglik')}>
                  <option value="dont_know">Don't Know</option>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                  <option value="anshik">Anshik</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="form-grid">
              <div className="field">
                <label>Photo Visibility</label>
                <select className="select" value={profile.photo_privacy || 'all'} onChange={set('photo_privacy')}>
                  <option value="all">Visible to all signed-in members</option>
                  <option value="accepted">Only accepted matches</option>
                </select>
              </div>
              <div className="field">
                <label>Contact Details Visibility</label>
                <select className="select" value={profile.contact_privacy || 'accepted'} onChange={set('contact_privacy')}>
                  <option value="accepted">Accepted matches</option>
                  <option value="premium">Premium contact unlock only</option>
                  <option value="hidden">Always hidden</option>
                </select>
              </div>
              <div className="field span-2">
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', color: 'var(--text)' }}>
                  <input type="checkbox" checked={Boolean(profile.is_hidden)} onChange={set('is_hidden')} />
                  <span>Hide / pause my profile temporarily from search results</span>
                </label>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
