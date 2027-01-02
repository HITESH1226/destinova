/**
 * Public homepage — shows hero banner, live stats, features, success stories, and plans.
 */
import { ArrowRight, CheckCircle2, Heart, HeartHandshake, Lock, MessageSquareHeart, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const FALLBACK_STORY_PHOTOS = [
  '/images/story-priya-siddharth.jpg',
  '/images/story-aisha-omar.jpg',
  '/images/story-simran-gurpreet.jpg',
];

function getStoryPhoto(story, index) {
  if (story.photo_url) return story.photo_url;
  const lower = (story.couple_name || '').toLowerCase();
  if (lower.includes('priya') || lower.includes('siddharth')) return '/images/story-priya-siddharth.jpg';
  if (lower.includes('aisha') || lower.includes('omar')) return '/images/story-aisha-omar.jpg';
  if (lower.includes('simran') || lower.includes('gurpreet')) return '/images/story-simran-gurpreet.jpg';
  return FALLBACK_STORY_PHOTOS[index % FALLBACK_STORY_PHOTOS.length];
}

export default function LandingPage() {
  const { user } = useAuth();
  const [data, setData] = useState({
    stats: { active_profiles: 10, verified_profiles: 9, accepted_matches: 1, success_stories: 3 },
    stories: [],
    plans: [],
  });

  useEffect(() => {
    api.get('/api/public/landing/').then(setData).catch(() => {});
  }, []);

  return (
    <div>
      {/* Royal Burgundy Velvet Hero with Editorial Couple Portrait */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">
              <Sparkles size={14} /> Verified Modern Matchmaking
            </span>
            <h1>Where meaningful beginnings meet lifelong trust.</h1>
            <p className="lead">
              Destinova brings together verified profiles, thoughtful compatibility matching,
              private conversations, and active admin moderation — crafted for individuals and families.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
              <Link to={user ? (user.is_admin ? '/admin' : '/dashboard') : '/register'} className="btn btn-gold btn-lg">
                {user ? 'Open My Workspace' : 'Create Free Profile'} <ArrowRight size={17} />
              </Link>
              <Link
                to="/login"
                className="btn btn-lg"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(230,202,130,0.42)',
                  color: '#FAF6F2',
                }}
              >
                Sign in (Member / Admin)
              </Link>
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 12.8, color: '#E4D2D8' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color="#E6CA82" /> 100% Admin-Reviewed Profiles
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Lock size={15} color="#E6CA82" /> Photo & Contact Privacy
              </span>
            </div>
          </div>

          <div>
            <div className="hero-photo-card">
              <img src="/images/hero-couple.jpg" alt="Happy couple in royal burgundy and champagne gold wedding attire" />
              <div className="hero-photo-overlay">
                <div>
                  <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#E6CA82', fontWeight: 700, marginBottom: 3 }}>
                    Destinova Celebrations
                  </div>
                  <div className="display-serif" style={{ fontSize: '1.25rem', color: '#fff', fontWeight: 700 }}>
                    Trusted by Families Across India
                  </div>
                </div>
                <span style={{ padding: '5px 11px', borderRadius: 99, fontSize: 11.5, fontWeight: 700, background: '#C9A24B', color: '#210710', display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                  <Heart size={12} fill="currentColor" /> 92% Match
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <div className="stats-strip">
          <div className="stat-box">
            <div className="stat-value">{data.stats.active_profiles}</div>
            <div className="stat-label">Active Approved Profiles</div>
          </div>
          <div className="stat-box">
            <div className="stat-value">{data.stats.verified_profiles}</div>
            <div className="stat-label">Verified Members</div>
          </div>
          <div className="stat-box">
            <div className="stat-value">{data.stats.accepted_matches}</div>
            <div className="stat-label">Mutual Connections</div>
          </div>
          <div className="stat-box">
            <div className="stat-value">{data.stats.success_stories}</div>
            <div className="stat-label">Success Stories</div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-header">
            <h2>Built for Clarity, Respect & Privacy</h2>
            <p>Everything needed for a modern User and Admin matrimony experience.</p>
          </div>
          <div className="grid-4">
            {[
              { icon: Users, bg: '#FBF0F3', color: '#6B122B', title: 'Detailed Profiles', text: 'Education, career, family values, lifestyle, and optional horoscope details.' },
              { icon: HeartHandshake, bg: '#FBF5E6', color: '#8C661A', title: 'True Compatibility', text: 'Filter by preferences, view match breakdowns, shortlist, and send interest.' },
              { icon: MessageSquareHeart, bg: '#FBF0F3', color: '#6B122B', title: 'Safe Messaging', text: 'Chat unlocks only after mutual acceptance — with block and report controls.' },
              { icon: Lock, bg: '#FBF5E6', color: '#8C661A', title: 'Full Privacy Control', text: 'Lock photos to accepted matches and keep contact numbers hidden until unlocked.' },
            ].map((item) => (
              <div key={item.title} className="card card-pad">
                <div className="kpi-icon" style={{ background: item.bg, color: item.color, marginBottom: 16 }}>
                  <item.icon size={20} />
                </div>
                <h3 style={{ fontSize: '1.08rem', marginBottom: 7, color: 'var(--ink-navy)' }}>{item.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Lifestyle Couple Spotlight */}
      <section className="section" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="card card-pad" style={{ padding: 34, background: 'linear-gradient(135deg, #FFFFFF 0%, #FBF7EE 100%)', borderColor: '#E8DEC7' }}>
            <div className="split-feature">
              <div className="split-feature-photo">
                <img src="/images/trust-family-couple.jpg" alt="Engaged couple sharing coffee and laughter together" />
              </div>
              <div>
                <span className="badge badge-gold" style={{ marginBottom: 12 }}>Thoughtful Matchmaking</span>
                <h2 className="display-serif" style={{ fontSize: '2.15rem', color: 'var(--ink-navy)', marginBottom: 14 }}>
                  Real conversations before big decisions.
                </h2>
                <p style={{ color: 'var(--text-muted)', margin: '0 0 18px', fontSize: 14.5, lineHeight: 1.7 }}>
                  Unlike noisy swipe apps, Destinova puts family harmony, transparent preferences, and member safety first.
                  Every photo and account is reviewed by our moderation team so you connect only with genuine prospects.
                </p>
                <div style={{ display: 'grid', gap: 9, marginBottom: 22, fontSize: 13.8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={16} color="var(--primary)" /> Detailed family background, lifestyle & horoscope sections
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={16} color="var(--primary)" /> Private photo locks & gated phone/email contact unlocks
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={16} color="var(--primary)" /> Full block, report, and Admin moderation support
                  </div>
                </div>
                <Link to={user ? '/discover' : '/register'} className="btn btn-primary">
                  {user ? 'Explore Matches' : 'Start Your Journey'} <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Success Stories WITH Couple Photos */}
      {data.stories.length > 0 && (
        <section id="stories" className="section" style={{ background: '#FFFFFF', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
          <div className="container">
            <div className="section-header">
              <h2>Stories That Started Here</h2>
              <p>Real moments and happy couples — curated directly from the Admin Success Stories CMS.</p>
            </div>
            <div className="grid-3">
              {data.stories.map((story, idx) => (
                <article key={story.id} className="card story-card" style={{ background: '#FFFEFC' }}>
                  <div className="story-photo-wrap">
                    <img src={getStoryPhoto(story, idx)} alt={`${story.couple_name} from ${story.city}`} />
                    <span
                      className="badge"
                      style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 12,
                        background: 'rgba(33, 7, 16, 0.84)',
                        color: '#F3DC9B',
                        border: '1px solid rgba(230,202,130,0.4)',
                        backdropFilter: 'blur(6px)',
                      }}
                    >
                      {story.city}
                    </span>
                  </div>
                  <div className="card-pad" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <h3 className="display-serif" style={{ fontSize: '1.5rem', marginBottom: 7, color: 'var(--ink-navy)' }}>
                      {story.couple_name}
                    </h3>
                    <p style={{ fontStyle: 'italic', color: 'var(--primary)', margin: '0 0 10px', fontWeight: 600, fontSize: 13.5 }}>
                      “{story.quote}”
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5, lineHeight: 1.6 }}>
                      {story.story}
                    </p>
                    {story.marriage_date && (
                      <div style={{ marginTop: 'auto', paddingTop: 14, fontSize: 12, color: 'var(--accent-dark)', fontWeight: 600 }}>
                        Married · {new Date(story.marriage_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Membership Plans */}
      {data.plans.length > 0 && (
        <section id="plans" className="section">
          <div className="container">
            <div className="section-header">
              <h2>Membership Plans</h2>
              <p>Silver starts at ₹1 (GST included). Pay directly via UPI with zero gateway fees.</p>
            </div>
            <div className="grid-3">
              {data.plans.map((plan) => (
                <div
                  key={plan.id}
                  className="card card-pad"
                  style={
                    plan.is_featured
                      ? {
                          background: 'linear-gradient(155deg, #2B0814 0%, #561128 100%)',
                          color: '#FAF6F2',
                          borderColor: '#C9A24B',
                          borderWidth: 2,
                          boxShadow: 'var(--shadow-lg)',
                        }
                      : {}
                  }
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h3 style={{ fontSize: '1.35rem', color: plan.is_featured ? '#F3DC9B' : 'var(--ink-navy)' }}>
                      {plan.name}
                    </h3>
                    {plan.is_featured && (
                      <span className="badge" style={{ background: '#C9A24B', color: '#210710' }}>
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2.35rem', fontWeight: 700, color: plan.is_featured ? '#fff' : 'var(--primary)' }}>
                    ₹{Number(plan.price_inr).toLocaleString('en-IN')}
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: plan.is_featured ? '#E4D2D8' : 'var(--text-muted)', fontWeight: 500 }}>
                      {' '}/ {plan.duration_days} days
                    </span>
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 24px', display: 'grid', gap: 10 }}>
                    {(plan.features || []).map((feat) => (
                      <li key={feat} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: plan.is_featured ? '#F2E8EB' : 'var(--text)' }}>
                        <CheckCircle2 size={15} color={plan.is_featured ? '#E6CA82' : 'var(--primary)'} /> {feat}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={user ? '/membership' : '/register'}
                    className={`btn ${plan.is_featured ? 'btn-gold' : 'btn-secondary'}`}
                    style={{ width: '100%' }}
                  >
                    {user ? 'Proceed to Plans' : 'Get Started'}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bottom Cinematic Couple CTA Banner */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta-banner">
            <img src="/images/cta-couple.jpg" alt="Couple celebrating under golden fairy lights" />
            <div className="cta-banner-overlay">
              <div style={{ maxWidth: 520 }}>
                <span className="hero-eyebrow" style={{ marginBottom: 14 }}>
                  <Heart size={13} fill="currentColor" /> Begin Your Forever
                </span>
                <h2 className="display-serif" style={{ fontSize: '2.45rem', color: '#FFFFFF', marginBottom: 12 }}>
                  Your story deserves a graceful beginning.
                </h2>
                <p style={{ color: '#E7D5DB', margin: '0 0 22px', fontSize: 14.8 }}>
                  Create your free Destinova profile in minutes and connect with verified matches who share your values.
                </p>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <Link to={user ? '/discover' : '/register'} className="btn btn-gold btn-lg">
                    {user ? 'Browse Matches' : 'Register Free Today'} <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
