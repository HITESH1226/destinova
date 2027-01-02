/**
 * Search & filter page where members browse matches by tab, religion, city, age, diet, and sort order.
 */
import { Search, SlidersHorizontal, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import ProfileCard from '../../components/ProfileCard';
import { useAuth } from '../../context/AuthContext';

const TABS = [
  { id: 'all', label: 'Recommended' },
  { id: 'mutual', label: 'Mutual Matches' },
  { id: 'new', label: 'Newly Joined' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'ignored', label: 'Ignored' },
];

export default function DiscoverPage() {
  const { notify } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'all';
  const [tab, setTab] = useState(initialTab);
  const [filters, setFilters] = useState({
    q: '',
    min_age: '',
    max_age: '',
    religion: '',
    city: '',
    marital_status: '',
    diet: '',
    sort: 'best',
    verified_only: false,
  });
  const [showFilters, setShowFilters] = useState(true);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ tab });
    Object.entries(filters).forEach(([k, v]) => {
      if (v === true) params.set(k, 'true');
      else if (v) params.set(k, v);
    });
    try {
      const res = await api.get(`/api/match/discover/?${params.toString()}`);
      setProfiles(res.results || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, filters, notify]);

  useEffect(() => {
    load();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const switchTab = (next) => {
    setTab(next);
    setSearchParams(next === 'all' ? {} : { tab: next });
  };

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

  const resetFilters = () => {
    setFilters({ q: '', min_age: '', max_age: '', religion: '', city: '', marital_status: '', diet: '', sort: 'best', verified_only: false });
  };

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Discover Matches</h1>
          <p>Search verified profiles by lifestyle, community, education, city, or Profile ID.</p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => setShowFilters((s) => !s)}>
          <SlidersHorizontal size={14} /> {showFilters ? 'Hide Filters' : 'Show Filters'}
        </button>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => switchTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {showFilters && (
        <form
          className="card card-pad"
          style={{ marginBottom: 24 }}
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <div className="form-grid-3" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <div className="field">
              <label>Keyword / Profile ID</label>
              <input
                className="input"
                placeholder="Name, DST-1002, Engineer…"
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Religion</label>
              <select className="select" value={filters.religion} onChange={(e) => setFilters((f) => ({ ...f, religion: e.target.value }))}>
                <option value="">Any Religion</option>
                <option value="Hindu">Hindu</option>
                <option value="Muslim">Muslim</option>
                <option value="Sikh">Sikh</option>
                <option value="Christian">Christian</option>
                <option value="Jain">Jain</option>
              </select>
            </div>
            <div className="field">
              <label>City</label>
              <input
                className="input"
                placeholder="Mumbai, Pune…"
                value={filters.city}
                onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Diet</label>
              <select className="select" value={filters.diet} onChange={(e) => setFilters((f) => ({ ...f, diet: e.target.value }))}>
                <option value="">Any Diet</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="jain">Jain</option>
              </select>
            </div>
            <div className="field">
              <label>Min Age</label>
              <input className="input" type="number" min={18} max={75} placeholder="21" value={filters.min_age} onChange={(e) => setFilters((f) => ({ ...f, min_age: e.target.value }))} />
            </div>
            <div className="field">
              <label>Max Age</label>
              <input className="input" type="number" min={18} max={75} placeholder="40" value={filters.max_age} onChange={(e) => setFilters((f) => ({ ...f, max_age: e.target.value }))} />
            </div>
            <div className="field">
              <label>Marital Status</label>
              <select className="select" value={filters.marital_status} onChange={(e) => setFilters((f) => ({ ...f, marital_status: e.target.value }))}>
                <option value="">Any</option>
                <option value="never_married">Never Married</option>
                <option value="divorced">Divorced</option>
                <option value="widowed">Widowed</option>
              </select>
            </div>
            <div className="field">
              <label>Sort By</label>
              <select className="select" value={filters.sort} onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}>
                <option value="best">Best Compatibility</option>
                <option value="newest">Newest Joined</option>
                <option value="age_asc">Age: Low to High</option>
                <option value="age_desc">Age: High to Low</option>
              </select>
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={filters.verified_only}
                  onChange={(e) => setFilters((f) => ({ ...f, verified_only: e.target.checked }))}
                />
                <span>Verified members only</span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>Clear</button>
            <button type="submit" className="btn btn-primary btn-sm">
              <Search size={14} /> Apply Filters
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card empty-state">Searching profiles…</div>
      ) : profiles.length === 0 ? (
        <div className="card empty-state">
          <Users size={34} color="var(--gold)" />
          <h3>No profiles match this view</h3>
          <p>Try clearing a few filters or switching tabs.</p>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-muted)' }}>
            Showing <strong>{profiles.length}</strong> profile{profiles.length === 1 ? '' : 's'}
          </div>
          <div className="grid-4">
            {profiles.map((p) => (
              <ProfileCard
                key={p.id}
                profile={p}
                busyId={busyId}
                onSendInterest={handleInterest}
                onToggleShortlist={handleShortlist}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
