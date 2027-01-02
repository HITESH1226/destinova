/**
 * Login and Register pages.
 * Note: Strong password, 18+ DOB, and 10-digit phone checks apply on Register only,
 * so existing demo accounts can still sign in normally.
 */
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PasswordRules, { getPasswordError } from '../components/PasswordRules';
import { useAuth } from '../context/AuthContext';

/** Sign-in form for both Members and Admin accounts. */
export function LoginPage() {
  const { login, notify } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      notify(`Welcome back, ${user.full_name || user.username}!`, 'success');
      navigate(user.is_admin ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-split">
        <div className="auth-split-media">
          <img src="/images/hero-couple.jpg" alt="Happy Indian couple in royal burgundy attire" />
          <div className="auth-split-caption">
            <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E6CA82', fontWeight: 700, marginBottom: 6 }}>
              Destinova Matrimony
            </div>
            <h2 className="display-serif" style={{ fontSize: '1.85rem', color: '#fff', marginBottom: 6 }}>
              Verified connections built on respect.
            </h2>
            <p style={{ margin: 0, fontSize: 13.2, color: '#E4D2D8' }}>
              Sign in as a member or administrator to manage profiles, matches, payments, and moderation.
            </p>
          </div>
        </div>

        <div style={{ padding: '44px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ marginBottom: 24 }}>
            <div className="brand-mark" style={{ marginBottom: 14 }}>
              <Heart size={18} fill="currentColor" />
            </div>
            <h1 className="display-serif" style={{ fontSize: '2.15rem', marginBottom: 6, color: 'var(--ink-navy)' }}>
              Welcome back
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Sign in to your Destinova member or admin account.
            </p>
          </div>

          {error && <div className="banner banner-danger">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 15 }}>
            <div className="field">
              <label htmlFor="login-id">Email or Username</label>
              <input
                id="login-id"
                className="input"
                required
                placeholder="you@example.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="login-pw">Password</label>
              <input
                id="login-pw"
                className="input"
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-lg" type="submit" disabled={submitting} style={{ marginTop: 4 }}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 22, marginBottom: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
            New to Destinova? <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700 }}>Create a free profile</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Sign-up form for creating a new member account. */
export function RegisterPage() {
  const { register, notify } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    gender: 'female',
    date_of_birth: '',
    phone: '',
    city: '',
    religion: '',
    profile_created_by: 'self',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const formatDateYearsAgo = (years) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years);
    return d.toISOString().split('T')[0];
  };
  const maxDob = formatDateYearsAgo(18);
  const minDob = formatDateYearsAgo(100);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.date_of_birth || form.date_of_birth > maxDob) {
      setError('You must be at least 18 years old to register on Destinova.');
      return;
    }
    if (form.date_of_birth < minDob) {
      setError('Please enter a valid date of birth.');
      return;
    }
    const pwError = getPasswordError(form.password);
    if (pwError) {
      setError(pwError);
      return;
    }
    if (!/^\d{10}$/.test(form.phone)) {
      setError('Phone number must be exactly 10 digits.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await register(form);
      notify(res.message || 'Account created!', 'success');
      navigate('/my-profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-split" style={{ maxWidth: 1080 }}>
        <div className="auth-split-media">
          <img src="/images/story-aisha-omar.jpg" alt="Smiling couple beside heritage arches" />
          <div className="auth-split-caption">
            <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E6CA82', fontWeight: 700, marginBottom: 6 }}>
              Start Your Story
            </div>
            <h2 className="display-serif" style={{ fontSize: '1.85rem', color: '#fff', marginBottom: 6 }}>
              Every lifelong partnership starts with a simple hello.
            </h2>
            <p style={{ margin: 0, fontSize: 13.2, color: '#E4D2D8' }}>
              New profiles are reviewed by our Admin team before appearing in public discovery.
            </p>
          </div>
        </div>

        <div style={{ padding: '36px 38px' }}>
          <div style={{ marginBottom: 22 }}>
            <h1 className="display-serif" style={{ fontSize: '2.1rem', marginBottom: 6, color: 'var(--ink-navy)' }}>
              Create Your Profile
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
              Complete your basic details to join Destinova.
            </p>
          </div>

          {error && <div className="banner banner-danger">{error}</div>}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="field">
              <label>Full Name *</label>
              <input className="input" required value={form.full_name} onChange={set('full_name')} placeholder="e.g. Kavya Iyer" />
            </div>
            <div className="field">
              <label>Profile Created By</label>
              <select className="select" value={form.profile_created_by} onChange={set('profile_created_by')}>
                <option value="self">Self</option>
                <option value="parent">Parent</option>
                <option value="sibling">Sibling</option>
                <option value="friend">Friend</option>
                <option value="relative">Relative</option>
              </select>
            </div>
            <div className="field span-2">
              <label>Email Address *</label>
              <input className="input" type="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" />
            </div>
            <div className="field span-2">
              <label>Password (8–64 chars, strong) *</label>
              <input
                className="input"
                type="password"
                required
                minLength={8}
                maxLength={64}
                value={form.password}
                onChange={set('password')}
                placeholder="e.g. Destinova@2027"
              />
              <PasswordRules password={form.password} />
            </div>
            <div className="field">
              <label>Gender *</label>
              <select className="select" value={form.gender} onChange={set('gender')}>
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
                value={form.date_of_birth}
                onChange={set('date_of_birth')}
              />
            </div>
            <div className="field">
              <label>City</label>
              <input className="input" value={form.city} onChange={set('city')} placeholder="e.g. Bengaluru" />
            </div>
            <div className="field">
              <label>Religion</label>
              <input className="input" value={form.religion} onChange={set('religion')} placeholder="e.g. Hindu, Muslim, Sikh" />
            </div>
            <div className="field span-2">
              <label>Phone Number (10 digits, kept private by default) *</label>
              <input
                className="input"
                type="tel"
                inputMode="numeric"
                pattern="\d{10}"
                minLength={10}
                maxLength={10}
                required
                value={form.phone}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setForm((f) => ({ ...f, phone: digits }));
                }}
                placeholder="9876543210"
              />
              <span style={{ fontSize: 11.5, color: form.phone.length === 10 ? 'var(--success)' : 'var(--text-muted)' }}>
                {form.phone.length}/10 digits
              </span>
            </div>
            <div className="field span-2" style={{ marginTop: 4 }}>
              <button className="btn btn-primary btn-lg" type="submit" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Register & Continue to Profile'}
              </button>
            </div>
          </form>

          <p style={{ textAlign: 'center', marginTop: 18, marginBottom: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
            Already registered? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
