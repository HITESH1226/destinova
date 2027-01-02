/**
 * Admin panel for Payments Ledger (Verify & Activate / Refund), Membership Plans, and Promo Coupons.
 */
import { CreditCard, Plus, RotateCcw, Tag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import InvoiceModal from '../../components/InvoiceModal';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';

export default function AdminPlans() {
  const { notify } = useAuth();
  const [tab, setTab] = useState('payments');
  const [data, setData] = useState({ plans: [], subscriptions: [] });
  const [payData, setPayData] = useState({ summary: {}, results: [] });
  const [coupons, setCoupons] = useState([]);
  const [payFilter, setPayFilter] = useState('');
  const [receipt, setReceipt] = useState(null);

  const [planOpen, setPlanOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: '', slug: '', price_inr: '1999', duration_days: '90',
    contact_unlocks: '30', max_daily_interests: '30',
    featuresText: '30 contact unlocks\nUnlimited match chat',
    is_featured: false,
  });

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '', description: '', discount_percent: '15', max_uses: '100', valid_until: '',
  });

  const load = useCallback(async () => {
    try {
      const [pl, py, cp] = await Promise.all([
        api.get('/api/admin/plans/'),
        api.get(`/api/admin/payments/${payFilter ? `?status=${payFilter}` : ''}`),
        api.get('/api/admin/coupons/'),
      ]);
      setData(pl);
      setPayData(py);
      setCoupons(cp);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [payFilter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const createPlan = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/plans/', {
        name: planForm.name,
        slug: planForm.slug || planForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        price_inr: Number(planForm.price_inr),
        duration_days: Number(planForm.duration_days),
        contact_unlocks: Number(planForm.contact_unlocks),
        max_daily_interests: Number(planForm.max_daily_interests),
        features: planForm.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
        is_featured: planForm.is_featured,
        is_active: true,
      });
      notify('Membership plan created!', 'success');
      setPlanOpen(false);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const verifyPayment = async (p, action) => {
    const note = action === 'reject'
      ? (window.prompt('Reason for rejecting this QR payment:', 'UTR not matched in UPI statement.') || '')
      : '';
    if (action === 'reject' && !note) return;
    try {
      await api.post(`/api/admin/payments/${p.id}/verify/`, { action, note });
      notify(
        action === 'approve' ? 'QR payment verified & subscription activated!' : 'QR payment marked as rejected.',
        action === 'approve' ? 'success' : 'info'
      );
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const refundPayment = async (p) => {
    if (!window.confirm(`Refund ₹${p.total_amount} for ${p.order_id}? This will also cancel the linked active subscription.`)) return;
    try {
      await api.post(`/api/admin/payments/${p.id}/refund/`, {});
      notify('Payment refunded and subscription cancelled.', 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const createCoupon = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        code: couponForm.code.trim().toUpperCase(),
        description: couponForm.description,
        discount_percent: Number(couponForm.discount_percent),
        max_uses: Number(couponForm.max_uses),
        is_active: true,
      };
      if (couponForm.valid_until) payload.valid_until = couponForm.valid_until;
      await api.post('/api/admin/coupons/', payload);
      notify('Promo coupon created!', 'success');
      setCouponOpen(false);
      setCouponForm({ code: '', description: '', discount_percent: '15', max_uses: '100', valid_until: '' });
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleCoupon = async (c) => {
    await api.patch(`/api/admin/coupons/${c.id}/`, { is_active: !c.is_active });
    notify(`Coupon ${c.code} ${c.is_active ? 'paused' : 'activated'}.`, 'info');
    load();
  };

  const deleteCoupon = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    await api.del(`/api/admin/coupons/${c.id}/`);
    notify('Coupon deleted.', 'info');
    load();
  };

  const toggleActivePlan = async (plan) => {
    await api.patch(`/api/admin/plans/${plan.id}/`, { is_active: !plan.is_active });
    notify(`Plan ${plan.is_active ? 'paused' : 'activated'}.`, 'info');
    load();
  };

  const removePlan = async (plan) => {
    const res = await api.del(`/api/admin/plans/${plan.id}/`);
    notify(res.message || 'Updated.', 'info');
    load();
  };

  const sum = payData.summary || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Plans, Payments & Coupons</h1>
          <p>Manage payment ledger, refunds, GST invoices, membership tiers, and promo codes.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {tab === 'plans' && (
            <button className="btn btn-primary btn-sm" onClick={() => setPlanOpen(true)}>
              <Plus size={15} /> New Plan
            </button>
          )}
          {tab === 'coupons' && (
            <button className="btn btn-primary btn-sm" onClick={() => setCouponOpen(true)}>
              <Plus size={15} /> New Coupon
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>
          <CreditCard size={14} /> Payments Ledger
        </button>
        <button className={`tab-btn ${tab === 'plans' ? 'active' : ''}`} onClick={() => setTab('plans')}>
          Membership Plans ({data.plans.length})
        </button>
        <button className={`tab-btn ${tab === 'coupons' ? 'active' : ''}`} onClick={() => setTab('coupons')}>
          <Tag size={14} /> Promo Coupons ({coupons.length})
        </button>
      </div>

      {tab === 'payments' && (
        <>
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="card kpi-card">
              <div>
                <div className="kpi-value">₹{(sum.collected_total || 0).toLocaleString('en-IN')}</div>
                <div className="kpi-label">Collected ({sum.paid_count || 0} paid)</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}><CreditCard size={18} /></div>
            </div>
            <div className="card kpi-card">
              <div>
                <div className="kpi-value">₹{(sum.refunded_total || 0).toLocaleString('en-IN')}</div>
                <div className="kpi-label">Refunded Total</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}><RotateCcw size={18} /></div>
            </div>
            <div className="card kpi-card">
              <div>
                <div className="kpi-value">{sum.awaiting_count || 0}</div>
                <div className="kpi-label">Awaiting UPI Verify</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}><CreditCard size={18} /></div>
            </div>
            <div className="card kpi-card">
              <div>
                <div className="kpi-value">{sum.failed_count || 0}</div>
                <div className="kpi-label">Failed / Declined</div>
              </div>
              <div className="kpi-icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}><CreditCard size={18} /></div>
            </div>
          </div>

          <div className="card">
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ fontSize: '1.45rem' }}>Transactions</h2>
              <select className="select" style={{ width: 170 }} value={payFilter} onChange={(e) => setPayFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="awaiting_verification">Awaiting Verification</option>
                <option value="success">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Order / Invoice</th><th>Member</th><th>Plan</th><th>Method</th><th>Total</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {payData.results.map((p) => {
                    let badgeType = 'neutral';
                    if (p.status === 'success') badgeType = 'success';
                    else if (p.status === 'refunded' || p.status === 'awaiting_verification') badgeType = 'warning';
                    else if (p.status === 'failed') badgeType = 'danger';

                    let statusLabel = p.status;
                    if (p.status === 'success') statusLabel = 'Paid';
                    else if (p.status === 'awaiting_verification') statusLabel = 'Awaiting Verify';

                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.invoice_number || p.order_id}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.transaction_id || p.order_id}</div>
                        </td>
                        <td>
                          {p.user_name}
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.user_email}</div>
                        </td>
                        <td>
                          {p.plan_name}
                          {p.coupon_code && <div style={{ fontSize: 11.5, color: 'var(--success)' }}>Coupon: {p.coupon_code}</div>}
                        </td>
                        <td>{p.payment_account_masked || '—'}</td>
                        <td><strong>₹{Number(p.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                        <td>
                          <span className={`badge badge-${badgeType}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => setReceipt(p)}>Receipt</button>
                            {p.status === 'awaiting_verification' && (
                              <>
                                <button className="btn btn-success btn-sm" onClick={() => verifyPayment(p, 'approve')}>Verify & Activate</button>
                                <button className="btn btn-danger btn-sm" onClick={() => verifyPayment(p, 'reject')}>Reject</button>
                              </>
                            )}
                            {p.status === 'success' && (
                              <button className="btn btn-danger btn-sm" onClick={() => refundPayment(p)}>Refund</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {payData.results.length === 0 && <div className="empty-state">No payments recorded for this filter.</div>}
            </div>
          </div>
        </>
      )}

      {tab === 'plans' && (
        <div className="grid-3">
          {data.plans.map((p) => (
            <div key={p.id} className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.6rem' }}>{p.name}</h3>
                <span className={`badge badge-${p.is_active ? 'success' : 'neutral'}`}>{p.is_active ? 'Active' : 'Inactive'}</span>
              </div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2.1rem', fontWeight: 700, color: 'var(--primary)', margin: '8px 0' }}>
                ₹{Number(p.price_inr).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
                {p.duration_days} days · {p.contact_unlocks} unlocks · {p.max_daily_interests}/day interests
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => toggleActivePlan(p)}>
                  {p.is_active ? 'Pause' : 'Activate'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => removePlan(p)} title="Delete or archive">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'coupons' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Code</th><th>Discount</th><th>Usage</th><th>Valid Until</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong style={{ color: 'var(--primary)' }}>{c.code}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.description}</div>
                  </td>
                  <td><span className="badge badge-gold">{c.discount_percent}% OFF</span></td>
                  <td>{c.used_count} / {c.max_uses}</td>
                  <td>{c.valid_until || 'No expiry'}</td>
                  <td><span className={`badge badge-${c.is_active ? 'success' : 'neutral'}`}>{c.is_active ? 'Active' : 'Paused'}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleCoupon(c)}>{c.is_active ? 'Pause' : 'Activate'}</button>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteCoupon(c)}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={planOpen} title="Create Membership Plan" onClose={() => setPlanOpen(false)}>
        <form onSubmit={createPlan} style={{ display: 'grid', gap: 12 }}>
          <div className="form-grid">
            <div className="field"><label>Plan Name</label><input className="input" required value={planForm.name} onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))} /></div>
            <div className="field"><label>Slug</label><input className="input" placeholder="auto" value={planForm.slug} onChange={(e) => setPlanForm((f) => ({ ...f, slug: e.target.value }))} /></div>
            <div className="field"><label>Price (₹)</label><input className="input" type="number" required value={planForm.price_inr} onChange={(e) => setPlanForm((f) => ({ ...f, price_inr: e.target.value }))} /></div>
            <div className="field"><label>Duration (days)</label><input className="input" type="number" required value={planForm.duration_days} onChange={(e) => setPlanForm((f) => ({ ...f, duration_days: e.target.value }))} /></div>
            <div className="field"><label>Contact Unlocks</label><input className="input" type="number" required value={planForm.contact_unlocks} onChange={(e) => setPlanForm((f) => ({ ...f, contact_unlocks: e.target.value }))} /></div>
            <div className="field"><label>Daily Interests</label><input className="input" type="number" required value={planForm.max_daily_interests} onChange={(e) => setPlanForm((f) => ({ ...f, max_daily_interests: e.target.value }))} /></div>
          </div>
          <div className="field">
            <label>Features (one per line)</label>
            <textarea className="textarea" value={planForm.featuresText} onChange={(e) => setPlanForm((f) => ({ ...f, featuresText: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setPlanOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Plan</button>
          </div>
        </form>
      </Modal>

      <Modal open={couponOpen} title="Create Promo Coupon" onClose={() => setCouponOpen(false)}>
        <form onSubmit={createCoupon} style={{ display: 'grid', gap: 12 }}>
          <div className="form-grid">
            <div className="field"><label>Coupon Code</label><input className="input" required placeholder="PINK25" value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} /></div>
            <div className="field"><label>Discount (%)</label><input className="input" type="number" min={1} max={90} required value={couponForm.discount_percent} onChange={(e) => setCouponForm((f) => ({ ...f, discount_percent: e.target.value }))} /></div>
            <div className="field"><label>Max Uses</label><input className="input" type="number" min={1} required value={couponForm.max_uses} onChange={(e) => setCouponForm((f) => ({ ...f, max_uses: e.target.value }))} /></div>
            <div className="field"><label>Valid Until (optional)</label><input className="input" type="date" value={couponForm.valid_until} onChange={(e) => setCouponForm((f) => ({ ...f, valid_until: e.target.value }))} /></div>
          </div>
          <div className="field"><label>Description</label><input className="input" placeholder="Special festive offer" value={couponForm.description} onChange={(e) => setCouponForm((f) => ({ ...f, description: e.target.value }))} /></div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCouponOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Coupon</button>
          </div>
        </form>
      </Modal>

      <InvoiceModal payment={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
