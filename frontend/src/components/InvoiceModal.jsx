/**
 * Printable tax invoice / payment receipt modal for any checkout order.
 */
import { Heart, Printer } from 'lucide-react';
import Modal from './Modal';

export default function InvoiceModal({ payment, onClose }) {
  if (!payment) return null;

  // Pick a simple color badge and label for the payment status
  let badgeType = 'neutral';
  if (payment.status === 'success') badgeType = 'success';
  else if (payment.status === 'refunded' || payment.status === 'awaiting_verification') badgeType = 'warning';
  else if (payment.status === 'failed') badgeType = 'danger';

  let statusLabel = payment.status;
  if (payment.status === 'success') statusLabel = 'Paid';
  else if (payment.status === 'awaiting_verification') statusLabel = 'Awaiting Verification';

  return (
    <Modal open={Boolean(payment)} title="Payment Receipt" onClose={onClose}>
      <div className="invoice-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--primary)', fontWeight: 700, fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>
              <Heart size={16} fill="currentColor" /> Destinova
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Tax Invoice / Payment Receipt</div>
          </div>
          <span className={`badge badge-${badgeType}`} style={{ textTransform: 'uppercase' }}>
            {statusLabel}
          </span>
        </div>

        <div style={{ display: 'grid', gap: 5, fontSize: 13, marginBottom: 16 }}>
          <div><strong>Invoice No:</strong> {payment.invoice_number || 'Pending'}</div>
          <div><strong>Order ID:</strong> {payment.order_id}</div>
          {payment.transaction_id && (
            <div><strong>Transaction ID:</strong> {payment.transaction_id}</div>
          )}
          <div><strong>Member:</strong> {payment.user_name} ({payment.user_email})</div>
          {payment.payment_account_masked && (
            <div><strong>Paid via:</strong> {payment.payment_account_masked}</div>
          )}
          <div><strong>Date:</strong> {new Date(payment.paid_at || payment.created_at).toLocaleString()}</div>
        </div>

        <div className="summary-box">
          <div className="summary-row">
            <span>{payment.plan_name} Membership ({payment.plan_duration_days} days)</span>
            <strong>₹{Number(payment.base_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
          </div>
          {Number(payment.discount_amount) > 0 && (
            <div className="summary-row" style={{ color: 'var(--success)' }}>
              <span>Promo Discount {payment.coupon_code ? `(${payment.coupon_code})` : ''}</span>
              <span>-₹{Number(payment.discount_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div className="summary-row">
            <span>GST Included (18%)</span>
            <span>₹{Number(payment.tax_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="summary-row total">
            <span>Total Amount</span>
            <span>₹{Number(payment.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        {payment.failure_reason && (
          <div className="banner banner-danger" style={{ marginTop: 12, marginBottom: 0 }}>
            {payment.failure_reason}
          </div>
        )}
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
          <Printer size={14} /> Print / Save PDF
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
