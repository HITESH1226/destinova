/**
 * Membership plans & direct UPI checkout page.
 * Payments go directly to PAYEE_UPI via a free upi://pay link; Admin verifies the UTR to activate.
 */
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Info,
  Lock,
  Receipt,
  Smartphone,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import InvoiceModal from '../../components/InvoiceModal';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';

const PAYEE_UPI = '8766668704@fam';
const PAYEE_NAME = 'Suyash Sanjay Supekar';

export default function MembershipPage() {
  const { notify, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [subs, setSubs] = useState([]);
  const [payments, setPayments] = useState([]);

  const [selectedPlan, setSelectedPlan] = useState(null);
  const [pricing, setPricing] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');

  const [method, setMethod] = useState('upi_app');
  const [utrNumber, setUtrNumber] = useState('');
  const [paying, setPaying] = useState(false);

  const [receipt, setReceipt] = useState(null);

  const load = useCallback(async () => {
    try {
      const [p, s, pay] = await Promise.all([
        api.get('/api/public/plans/'),
        api.get('/api/public/my-subscriptions/'),
        api.get('/api/public/payments/my/'),
      ]);
      setPlans(p || []);
      setSubs(s || []);
      setPayments(pay || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const openCheckout = async (plan) => {
    setSelectedPlan(plan);
    setCouponInput('');
    setAppliedCoupon('');
    setCouponError('');
    setUtrNumber('');
    setMethod('upi_app');
    try {
      const preview = await api.post('/api/public/coupons/validate/', { plan_id: plan.id, coupon_code: '' });
      setPricing(preview);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const applyCoupon = async () => {
    if (!selectedPlan) return;
    setCouponError('');
    try {
      const preview = await api.post('/api/public/coupons/validate/', {
        plan_id: selectedPlan.id,
        coupon_code: couponInput.trim(),
      });
      setPricing(preview);
      setAppliedCoupon(preview.coupon_code);
      if (preview.coupon_code) {
        notify(`Coupon ${preview.coupon_code} applied (${preview.discount_percent}% off)!`, 'success');
      }
    } catch (err) {
      setCouponError(err.message);
      setAppliedCoupon('');
      const fallback = await api.post('/api/public/coupons/validate/', { plan_id: selectedPlan.id, coupon_code: '' });
      setPricing(fallback);
    }
  };

  const handleSubmitQrPayment = async () => {
    if (!selectedPlan) return;
    const cleanUtr = utrNumber.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{6,32}$/.test(cleanUtr)) {
      notify('Please enter your UPI / UTR reference number (6–32 letters/digits) after paying.', 'error');
      return;
    }

    setPaying(true);
    try {
      const order = await api.post('/api/public/payments/initiate/', {
        plan_id: selectedPlan.id,
        coupon_code: appliedCoupon,
      });
      const result = await api.post('/api/public/payments/confirm/', {
        order_id: order.order_id,
        payment_method: 'qr',
        utr_number: cleanUtr,
      });
      notify(
        result.message || 'Payment proof submitted for verification!',
        'info'
      );
      setSelectedPlan(null);
      setReceipt(result.payment);
      await refreshUser();
      load();
    } catch (err) {
      notify(err.message, 'error');
      if (err.data?.payment) {
        setSelectedPlan(null);
        setReceipt(err.data.payment);
        load();
      }
    } finally {
      setPaying(false);
    }
  };

  const activeSub = subs.find((s) => s.status === 'active');
  const awaitingPayment = payments.find((p) => p.status === 'awaiting_verification');

  const copyUpi = () => {
    navigator.clipboard?.writeText(PAYEE_UPI)
      .then(() => notify(`UPI ID copied: ${PAYEE_UPI}`, 'success'))
      .catch(() => notify(`Copy manually: ${PAYEE_UPI}`, 'info'));
  };

  const upiLink = pricing?.upi_deep_link || `upi://pay?pa=${PAYEE_UPI}&pn=${encodeURIComponent(PAYEE_NAME)}&am=${Number(pricing?.total_amount || 1).toFixed(2)}&cu=INR`;

  return (
    <div className="container page-shell">
      <div className="page-header">
        <div>
          <h1>Membership & Payments</h1>
          <p>
            All payments go directly to <strong>{PAYEE_NAME} ({PAYEE_UPI})</strong> via UPI.
          </p>
        </div>
      </div>

      {activeSub && (
        <div className="banner banner-success" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Crown size={19} />
            <span>
              <strong>Active Plan: {activeSub.plan_name}</strong> · {activeSub.contact_unlocks_remaining} contact unlocks remaining · Valid until{' '}
              {new Date(activeSub.ends_at).toLocaleDateString()}
            </span>
          </div>
          <span className="badge badge-success">Ref: {activeSub.payment_ref}</span>
        </div>
      )}

      {awaitingPayment && (
        <div className="banner banner-warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>
            <strong>Payment Awaiting Verification:</strong> Order {awaitingPayment.order_id} (UTR: {awaitingPayment.transaction_id}) for{' '}
            <strong>{awaitingPayment.plan_name}</strong> is under admin review.
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => setReceipt(awaitingPayment)}>View Receipt</button>
        </div>
      )}

      <div className="banner banner-info">
        <Tag size={17} />
        <span>
          <strong>Silver is ₹1 (GST included)</strong> for direct live UPI testing! Promo codes <strong>WELCOME10</strong> & <strong>LOVE20</strong> also apply on Gold/Platinum.
        </span>
      </div>

      <div className="grid-3" style={{ marginBottom: 34 }}>
        {plans.map((plan) => (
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: '1.5rem', color: plan.is_featured ? '#F3DC9B' : 'var(--ink-navy)' }}>{plan.name}</h3>
              {plan.is_featured && (
                <span className="badge" style={{ background: '#C9A24B', color: '#210710' }}>Most Popular</span>
              )}
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2.4rem', fontWeight: 700, color: plan.is_featured ? '#fff' : 'var(--primary)' }}>
              ₹{Number(plan.price_inr).toLocaleString('en-IN')}
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 13, color: plan.is_featured ? '#E4D2D8' : 'var(--text-muted)', fontWeight: 500 }}>
                {' '}/ {plan.duration_days} days (GST incl.)
              </span>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '16px 0 22px', display: 'grid', gap: 8 }}>
              {(plan.features || []).map((f) => (
                <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: plan.is_featured ? '#F2E8EB' : 'var(--text)' }}>
                  <CheckCircle2 size={15} color={plan.is_featured ? '#E6CA82' : 'var(--primary)'} /> {f}
                </li>
              ))}
            </ul>
            <button
              className={`btn ${plan.is_featured ? 'btn-gold' : 'btn-primary'}`}
              style={{ width: '100%' }}
              onClick={() => openCheckout(plan)}
            >
              <Smartphone size={15} /> {activeSub?.plan === plan.id ? 'Renew via UPI' : `Pay ₹${Number(plan.price_inr).toLocaleString('en-IN')} via UPI`}
            </button>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 28 }}>
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Receipt size={18} color="var(--primary)" />
          <h2 style={{ fontSize: '1.5rem' }}>Payment History & Invoices</h2>
        </div>
        {payments.length === 0 ? (
          <div className="empty-state">No payment transactions yet. Choose a plan above to pay directly to {PAYEE_UPI}.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Order / Invoice</th><th>Plan</th><th>Method / UTR</th><th>Total</th><th>Status</th><th>Date</th><th>Receipt</th></tr>
              </thead>
              <tbody>
                {payments.map((pay) => {
                  let statusBadge = 'neutral';
                  if (pay.status === 'success') statusBadge = 'success';
                  else if (pay.status === 'refunded' || pay.status === 'awaiting_verification') statusBadge = 'warning';
                  else if (pay.status === 'failed') statusBadge = 'danger';

                  let statusText = pay.status;
                  if (pay.status === 'success') statusText = 'Paid';
                  else if (pay.status === 'awaiting_verification') statusText = 'Awaiting Verification';

                  return (
                    <tr key={pay.id}>
                      <td>
                        <strong>{pay.invoice_number || pay.order_id}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{pay.order_id}</div>
                      </td>
                      <td>{pay.plan_name}</td>
                      <td>{pay.payment_account_masked || '—'}</td>
                      <td><strong>₹{Number(pay.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                      <td>
                        <span className={`badge badge-${statusBadge}`}>
                          {statusText}
                        </span>
                      </td>
                      <td>{new Date(pay.paid_at || pay.created_at).toLocaleDateString()}</td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => setReceipt(pay)}>
                          View Receipt
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(selectedPlan)} title={`Pay Direct · ${selectedPlan?.name || ''}`} onClose={() => !paying && setSelectedPlan(null)}>
        {selectedPlan && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                Promo Code
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="WELCOME10 or LOVE20"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
                <button type="button" className="btn btn-secondary" onClick={applyCoupon}>
                  Apply
                </button>
              </div>
              {couponError && <div style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 4 }}>{couponError}</div>}
              {appliedCoupon && <div style={{ color: 'var(--success)', fontSize: 12.5, marginTop: 4 }}>Applied {appliedCoupon}!</div>}
            </div>

            {pricing && (
              <div className="summary-box">
                <div className="summary-row">
                  <span>{selectedPlan.name} Plan ({selectedPlan.duration_days} days)</span>
                  <span>₹{Number(pricing.base_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                {Number(pricing.discount_amount) > 0 && (
                  <div className="summary-row" style={{ color: 'var(--success)' }}>
                    <span>Discount ({pricing.discount_percent}%)</span>
                    <span>-₹{Number(pricing.discount_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div className="summary-row" style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                  <span>Includes 18% GST</span>
                  <span>₹{Number(pricing.tax_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="summary-row total">
                  <span>Total Payable</span>
                  <span>₹{Number(pricing.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            )}

            <div>
              <div className="pay-method-tabs">
                {[
                  ['upi_app', 'Pay via UPI', Smartphone],
                  ['card_info', 'Card / Bank', CreditCard],
                ].map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    className={`pay-method-btn ${method === id ? 'active' : ''}`}
                    onClick={() => setMethod(id)}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {method === 'upi_app' && (
                <div>
                  <div className="summary-box" style={{ marginBottom: 14, gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ fontWeight: 700, color: 'var(--ink-navy)' }}>
                        Paying directly to: {PAYEE_NAME}
                      </div>
                      <span className="badge badge-gold">
                        ₹{Number(pricing?.total_amount || 0).toFixed(2)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <code style={{ fontWeight: 700, color: 'var(--primary)', fontSize: 14 }}>{PAYEE_UPI}</code>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={copyUpi}>
                        <Copy size={13} /> Copy UPI ID
                      </button>
                    </div>
                    <a href={upiLink} className="btn btn-primary" style={{ width: '100%' }}>
                      <ExternalLink size={15} /> Pay ₹{Number(pricing?.total_amount || 0).toFixed(2)} in GPay / PhonePe / Paytm
                    </a>
                    <div className="qr-apps-row" style={{ justifyContent: 'flex-start' }}>
                      <span className="qr-app-chip">GPay</span>
                      <span className="qr-app-chip">PhonePe</span>
                      <span className="qr-app-chip">Paytm</span>
                      <span className="qr-app-chip">BHIM</span>
                      <span className="qr-app-chip">FamApp</span>
                    </div>
                  </div>
                  <div className="field">
                    <label>Enter UPI / UTR Reference Number after paying *</label>
                    <input
                      className="input"
                      placeholder="e.g. 412345678901 (12 digits from payment receipt)"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {method === 'card_info' && (
                <div className="card card-pad-sm" style={{ background: 'var(--gold-soft)', borderColor: '#EAD7A4' }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <Info size={18} color="#8C661A" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div style={{ fontSize: 13.2, color: '#5E4612' }}>
                      <strong>100% Free Direct UPI Only (No Paid Gateways):</strong> This project uses zero paid APIs or payment gateway SDKs. Browsers cannot send card/bank funds directly to a personal UPI ID (<code>{PAYEE_UPI}</code>) without a paid merchant gateway, so all payments go fee-free straight to <strong>{PAYEE_UPI}</strong> via UPI.
                      <div style={{ marginTop: 10 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setMethod('upi_app')}>
                          Pay Directly to {PAYEE_UPI} via UPI (₹0 Fees)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {method !== 'card_info' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <Lock size={13} /> Every rupee goes strictly to <strong>{PAYEE_UPI}</strong>. Admin verifies your UTR to activate your plan.
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%' }}
                  disabled={paying || !pricing}
                  onClick={handleSubmitQrPayment}
                >
                  {paying ? 'Submitting…' : 'I Have Paid · Submit for Verification'}
                </button>
              </>
            )}
          </div>
        )}
      </Modal>

      <InvoiceModal payment={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
