import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Heart size={18} color="#C9A24B" fill="#C9A24B" />
          <span className="font-serif" style={{ fontSize: '1.35rem', color: '#fff', fontWeight: 700 }}>
            Destinova
          </span>
          <span style={{ opacity: 0.7 }}>· Thoughtful Matrimony & Matchmaking</span>
        </div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <Link to="/login">Member Login</Link>
          <Link to="/register">Register</Link>
          <Link to="/membership">Plans</Link>
          <span style={{ opacity: 0.65 }}>Demo Project · Django + DRF + React</span>
        </div>
      </div>
    </footer>
  );
}
