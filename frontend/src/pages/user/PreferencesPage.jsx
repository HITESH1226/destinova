/**
 * Partner preferences form — these saved values calculate the match % score in backend/profiles/matching.py.
 */
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export default function PreferencesPage() {
  const { notify } = useAuth();
  const [pref, setPref] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/api/profiles/preferences/')
      .then(setPref)
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  if (!pref) return <div className="container page-shell">Loading partner preferences…</div>;

  // Helper to update any single input field in state
  const set = (key) => (e) => setPref((p) => ({ ...p, [key]: e.target.value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...pref };
      if (payload.min_income_lpa === '') payload.min_income_lpa = null;
      const updated = await api.patch('/api/profiles/preferences/', payload);
      setPref(updated);
      notify('Partner preferences saved! Match scores updated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Partner Preferences</h1>
          <p>These criteria power your compatibility score and recommended matches.</p>
        </div>
      </div>

      <form className="card card-pad" onSubmit={handleSave}>
        <div className="form-grid">
          <div className="field">
            <label>Looking For</label>
            <select className="select" value={pref.preferred_gender || 'any'} onChange={set('preferred_gender')}>
              <option value="male">Groom (Male)</option>
              <option value="female">Bride (Female)</option>
              <option value="any">Any</option>
            </select>
          </div>
          <div className="field">
            <label>Marital Statuses (comma-separated)</label>
            <input className="input" value={pref.marital_statuses || ''} onChange={set('marital_statuses')} placeholder="never_married, divorced" />
          </div>
          <div className="field">
            <label>Minimum Age</label>
            <input className="input" type="number" min={18} max={75} value={pref.min_age} onChange={set('min_age')} />
          </div>
          <div className="field">
            <label>Maximum Age</label>
            <input className="input" type="number" min={18} max={75} value={pref.max_age} onChange={set('max_age')} />
          </div>
          <div className="field">
            <label>Minimum Height (cm)</label>
            <input className="input" type="number" min={120} max={230} value={pref.min_height_cm} onChange={set('min_height_cm')} />
          </div>
          <div className="field">
            <label>Maximum Height (cm)</label>
            <input className="input" type="number" min={120} max={230} value={pref.max_height_cm} onChange={set('max_height_cm')} />
          </div>
          <div className="field">
            <label>Preferred Religions (comma-separated)</label>
            <input className="input" value={pref.religions || ''} onChange={set('religions')} placeholder="Hindu, Jain" />
          </div>
          <div className="field">
            <label>Preferred Communities</label>
            <input className="input" value={pref.communities || ''} onChange={set('communities')} placeholder="Optional" />
          </div>
          <div className="field">
            <label>Mother Tongues</label>
            <input className="input" value={pref.mother_tongues || ''} onChange={set('mother_tongues')} placeholder="Hindi, Marathi, English" />
          </div>
          <div className="field">
            <label>Preferred Cities</label>
            <input className="input" value={pref.preferred_cities || ''} onChange={set('preferred_cities')} placeholder="Mumbai, Pune, Bengaluru" />
          </div>
          <div className="field">
            <label>Preferred Countries</label>
            <input className="input" value={pref.preferred_countries || ''} onChange={set('preferred_countries')} placeholder="India" />
          </div>
          <div className="field">
            <label>Minimum Income (₹ LPA)</label>
            <input className="input" type="number" step="0.5" value={pref.min_income_lpa ?? ''} onChange={set('min_income_lpa')} placeholder="Optional" />
          </div>
          <div className="field">
            <label>Preferred Education Keywords</label>
            <input className="input" value={pref.preferred_education || ''} onChange={set('preferred_education')} placeholder="B.Tech, MBA, MBBS" />
          </div>
          <div className="field">
            <label>Diet Preferences</label>
            <input className="input" value={pref.diet_preferences || ''} onChange={set('diet_preferences')} placeholder="vegetarian, eggetarian" />
          </div>
          <div className="field span-2">
            <label>Additional Notes</label>
            <textarea className="textarea" value={pref.notes || ''} onChange={set('notes')} placeholder="Describe qualities you value most in a life partner…" />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
          <button className="btn btn-primary btn-lg" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
