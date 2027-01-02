/**
 * Displays a member's profile photo, a lock icon (if private), or colored initials fallback.
 */
import { Lock } from 'lucide-react';

const PALETTES = [
  ['#6B122B', '#C9A24B'],
  ['#3B0B1B', '#9D6F34'],
  ['#1B4332', '#B79347'],
  ['#4A1942', '#C9A24B'],
  ['#1C2541', '#C9A24B'],
  ['#5C1A1B', '#D4B062'],
];

export default function Avatar({ name = 'M', url = null, locked = false, size = 'card', gender = '' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'M';

  const hash = Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const [c1, c2] = PALETTES[hash % PALETTES.length];
  const bg = `linear-gradient(145deg, ${c1} 0%, ${c2} 100%)`;

  if (size === 'card') {
    if (locked) {
      return (
        <div className="profile-card-media" style={{ background: 'linear-gradient(145deg, #E8DED4 0%, #D9CCC0 100%)' }}>
          <div style={{ textAlign: 'center', color: '#5A4D49' }}>
            <Lock size={28} strokeWidth={1.8} />
            <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 6 }}>Photo Private</div>
            <div style={{ fontSize: 11, opacity: 0.8 }}>Accepted matches only</div>
          </div>
        </div>
      );
    }
    if (url) {
      return (
        <div className="profile-card-media" style={{ background: bg }}>
          <img src={url} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      );
    }
    return (
      <div className="profile-card-media" style={{ background: bg }}>
        <div
          style={{
            width: 92,
            height: 92,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.2)',
            border: '2px solid rgba(255,255,255,0.45)',
            display: 'grid',
            placeItems: 'center',
            color: '#fff',
            fontFamily: 'var(--font-serif)',
            fontSize: '2.2rem',
            fontWeight: 700,
          }}
        >
          {initials}
        </div>
        {gender && (
          <span
            style={{
              position: 'absolute',
              bottom: 10,
              left: 12,
              fontSize: 11,
              color: 'rgba(255,255,255,0.88)',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              fontWeight: 600,
            }}
          >
            {gender}
          </span>
        )}
      </div>
    );
  }

  const px = typeof size === 'number' ? size : 42;
  return (
    <div
      style={{
        width: px,
        height: px,
        borderRadius: '50%',
        background: locked ? '#D9CCC0' : bg,
        overflow: 'hidden',
        display: 'grid',
        placeItems: 'center',
        color: locked ? '#5A4D49' : '#fff',
        fontFamily: 'var(--font-serif)',
        fontWeight: 700,
        fontSize: Math.max(13, Math.round(px * 0.38)),
        flexShrink: 0,
      }}
    >
      {locked ? (
        <Lock size={Math.max(14, Math.round(px * 0.4))} />
      ) : url ? (
        <img src={url} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        initials
      )}
    </div>
  );
}
