/**
 * Admin Success Stories CMS — add, publish/unpublish, or delete married couple stories with photos.
 */
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';

const FALLBACK_STORY_PHOTOS = [
  '/images/story-priya-siddharth.jpg',
  '/images/story-aisha-omar.jpg',
  '/images/story-simran-gurpreet.jpg',
];

export default function AdminStories() {
  const { notify } = useAuth();
  const [stories, setStories] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ couple_name: '', city: '', marriage_date: '', quote: '', story: '', is_published: true });
  const [photoFile, setPhotoFile] = useState(null);

  const load = useCallback(() => {
    api.get('/api/admin/stories/')
      .then(setStories)
      .catch((err) => notify(err.message, 'error'));
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const createStory = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('couple_name', form.couple_name);
      fd.append('city', form.city);
      if (form.marriage_date) fd.append('marriage_date', form.marriage_date);
      fd.append('quote', form.quote);
      fd.append('story', form.story);
      fd.append('is_published', form.is_published ? 'true' : 'false');
      if (photoFile) fd.append('photo', photoFile);
      await api.post('/api/admin/stories/', fd);
      notify('Success story added!', 'success');
      setOpen(false);
      setForm({ couple_name: '', city: '', marriage_date: '', quote: '', story: '', is_published: true });
      setPhotoFile(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const togglePublish = async (s) => {
    await api.patch(`/api/admin/stories/${s.id}/`, { is_published: !s.is_published });
    notify(s.is_published ? 'Story unpublished.' : 'Story published to homepage.', 'info');
    load();
  };

  const removeStory = async (s) => {
    if (!window.confirm(`Delete story for ${s.couple_name}?`)) return;
    await api.del(`/api/admin/stories/${s.id}/`);
    notify('Story deleted.', 'info');
    load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Success Stories CMS</h1>
          <p>Publish happy couples with photos directly to the public Destinova landing page.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
          <Plus size={15} /> Add Story
        </button>
      </div>

      <div className="grid-3">
        {stories.map((s, idx) => (
          <div key={s.id} className="card story-card">
            <div className="story-photo-wrap" style={{ height: 195 }}>
              <img src={s.photo_url || FALLBACK_STORY_PHOTOS[idx % FALLBACK_STORY_PHOTOS.length]} alt={s.couple_name} />
              <span
                className={`badge badge-${s.is_published ? 'success' : 'neutral'}`}
                style={{ position: 'absolute', top: 10, right: 10 }}
              >
                {s.is_published ? 'Published' : 'Draft'}
              </span>
            </div>
            <div className="card-pad">
              <span className="badge badge-gold" style={{ marginBottom: 8 }}>{s.city}</span>
              <h3 className="display-serif" style={{ fontSize: '1.45rem', marginBottom: 6 }}>{s.couple_name}</h3>
              <p style={{ fontStyle: 'italic', color: 'var(--primary)', margin: '0 0 8px', fontSize: 13 }}>“{s.quote}”</p>
              <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: 13 }}>{s.story}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => togglePublish(s)}>
                  {s.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => removeStory(s)}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} title="Add Success Story" onClose={() => setOpen(false)}>
        <form onSubmit={createStory} style={{ display: 'grid', gap: 12 }}>
          <div className="form-grid">
            <div className="field"><label>Couple Name</label><input className="input" required placeholder="e.g. Riya & Aditya" value={form.couple_name} onChange={(e) => setForm((f) => ({ ...f, couple_name: e.target.value }))} /></div>
            <div className="field"><label>City</label><input className="input" required value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></div>
          </div>
          <div className="field"><label>Marriage Date (optional)</label><input className="input" type="date" value={form.marriage_date} onChange={(e) => setForm((f) => ({ ...f, marriage_date: e.target.value }))} /></div>
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><ImagePlus size={14} /> Couple Photo (optional)</label>
            <input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
          </div>
          <div className="field"><label>Highlight Quote</label><input className="input" required value={form.quote} onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))} /></div>
          <div className="field"><label>Full Story</label><textarea className="textarea" required value={form.story} onChange={(e) => setForm((f) => ({ ...f, story: e.target.value }))} /></div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Story</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
