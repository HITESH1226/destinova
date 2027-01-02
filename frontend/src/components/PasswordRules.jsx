/**
 * Shared strong-password checklist used on Register and Change Password forms.
 */
import { CheckCircle2, Circle } from 'lucide-react';

export const PASSWORD_RULES = [
  { label: '8–64 characters', test: (pw) => pw.length >= 8 && pw.length <= 64 },
  { label: 'One uppercase letter (A–Z)', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'One lowercase letter (a–z)', test: (pw) => /[a-z]/.test(pw) },
  { label: 'One number (0–9)', test: (pw) => /\d/.test(pw) },
  { label: 'One special character (!@#$…)', test: (pw) => /[^A-Za-z0-9\s]/.test(pw) },
  { label: 'No spaces', test: (pw) => !/\s/.test(pw) },
];

export function getPasswordError(pw) {
  if (!pw) return 'Password is required.';
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(pw)) return `Password must include: ${rule.label}.`;
  }
  return '';
}

export default function PasswordRules({ password = '' }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: '4px 12px',
        marginTop: 6,
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--surface-tint)',
        border: '1px solid var(--border)',
      }}
    >
      {PASSWORD_RULES.map((rule) => {
        const ok = password.length > 0 && rule.test(password);
        return (
          <div
            key={rule.label}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11.3,
              color: ok ? 'var(--success)' : 'var(--text-muted)',
              fontWeight: ok ? 600 : 400,
            }}
          >
            {ok ? <CheckCircle2 size={12} /> : <Circle size={12} />}
            <span>{rule.label}</span>
          </div>
        );
      })}
    </div>
  );
}
