/**
 * Reusable card showing one member's summary, match %, and quick action buttons.
 */
import { Bookmark, Briefcase, GraduationCap, Heart, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';

export default function ProfileCard({
  profile,
  onSendInterest,
  onToggleShortlist,
  busyId = null,
}) {
  const rel = profile.relationship || {};
  const sent = rel.sent_interest;
  const recv = rel.received_interest;
  const isBusy = busyId === profile.user_id;

  let actionButton = (
    <button
      className="btn btn-primary btn-sm"
      style={{ flex: 1 }}
      disabled={isBusy}
      onClick={() => onSendInterest?.(profile)}
    >
      <Heart size={14} /> Send Interest
    </button>
  );

  if (rel.is_accepted) {
    actionButton = (
      <Link to={`/messages?user=${profile.user_id}`} className="btn btn-success btn-sm" style={{ flex: 1 }}>
        Connected · Chat
      </Link>
    );
  } else if (sent?.status === 'pending') {
    actionButton = (
      <button className="btn btn-soft btn-sm" style={{ flex: 1 }} disabled>
        Interest Sent
      </button>
    );
  } else if (recv?.status === 'pending') {
    actionButton = (
      <Link to="/interests" className="btn btn-gold btn-sm" style={{ flex: 1 }}>
        Respond to Interest
      </Link>
    );
  }

  return (
    <article className="card profile-card">
      <Link to={`/profiles/${profile.id}`} style={{ position: 'relative', display: 'block' }}>
        <Avatar
          name={profile.full_name}
          url={profile.avatar_url}
          locked={profile.photos_locked}
          gender={profile.gender}
          size="card"
        />
        {profile.is_verified && (
          <span className="verified-pill">
            <ShieldCheck size={12} /> Verified
          </span>
        )}
        {profile.match_score !== null && profile.match_score !== undefined && (
          <span className="score-pill">{profile.match_score}% Match</span>
        )}
      </Link>

      <div className="profile-card-body">
        <div className="profile-card-title">
          <Link to={`/profiles/${profile.id}`}>
            <h3>{profile.full_name}</h3>
          </Link>
          <span style={{ fontSize: 12, color: 'var(--text-light)', fontWeight: 600 }}>
            {profile.profile_code}
          </span>
        </div>

        <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 600 }}>
          {[
            profile.age ? `${profile.age} yrs` : null,
            profile.height_cm ? `${profile.height_cm} cm` : null,
            profile.religion || null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>

        <div className="profile-meta-list">
          {profile.profession && (
            <div className="profile-meta-row">
              <Briefcase size={13} /> <span>{profile.profession}</span>
            </div>
          )}
          {profile.education && (
            <div className="profile-meta-row">
              <GraduationCap size={13} /> <span>{profile.education}</span>
            </div>
          )}
          {profile.city && (
            <div className="profile-meta-row">
              <MapPin size={13} /> <span>{profile.city}{profile.state ? `, ${profile.state}` : ''}</span>
            </div>
          )}
        </div>

        <div className="profile-card-actions">
          {actionButton}
          {onToggleShortlist && (
            <button
              className={`btn btn-sm ${rel.is_shortlisted ? 'btn-gold' : 'btn-secondary'}`}
              title={rel.is_shortlisted ? 'Remove from shortlist' : 'Shortlist'}
              onClick={() => onToggleShortlist(profile)}
              disabled={isBusy}
            >
              <Bookmark size={14} fill={rel.is_shortlisted ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
