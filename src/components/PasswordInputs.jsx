import { useState } from 'react';
import { getPasswordChecks } from '../utils/passwordRules';
import { Icon, TextField } from './ui';

const IconLock = () => (
  <svg className="form-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconEye = ({ crossed }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {crossed ? (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </>
    ) : (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
      </>
    )}
  </svg>
);

// Ô nhập mật khẩu có nút con mắt bật/tắt hiển thị
export function PasswordField({ id, value, onChange, placeholder, autoComplete = 'current-password', invalid = false, describedBy }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="form-input-wrapper">
      <IconLock />
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className={`form-input has-suffix${invalid ? ' form-input-invalid' : ''}`}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        required
      />
      <button
        type="button"
        className="form-input-suffix"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        aria-pressed={visible}
        title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      >
        <IconEye crossed={visible} />
      </button>
    </div>
  );
}

// Ô mật khẩu theo UI kit (dùng trong các màn bên trong ứng dụng, vd Hồ sơ cá nhân).
export function PasswordTextField({ label, required, error, helperText, autoComplete = 'current-password', ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label={label}
      required={required}
      error={error}
      helperText={helperText}
      type={visible ? 'text' : 'password'}
      autoComplete={autoComplete}
      icon={<Icon name="lock" />}
      suffix={(
        <button type="button" className="ui-select__clear" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible} title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
          <IconEye crossed={visible} />
        </button>
      )}
      {...props}
    />
  );
}

const STRENGTH = [
  { label: 'Yếu', color: 'var(--color-error)' },
  { label: 'Trung bình', color: 'var(--color-warning)' },
  { label: 'Mạnh', color: 'var(--color-success)' },
];

// Thanh độ mạnh + danh sách tiêu chí
export function PasswordStrength({ password }) {
  if (!password) return null;
  const checks = getPasswordChecks(password);
  const score = checks.filter(c => c.ok).length;
  const level = score > 0 ? STRENGTH[score - 1] : null;
  return (
    <div className="pwd-strength" aria-live="polite">
      <div className="pwd-strength-bars">
        {[0, 1, 2].map(i => (
          <div key={i} className="pwd-strength-bar" style={{ background: i < score ? level.color : undefined }} />
        ))}
      </div>
      <div className="pwd-strength-row">
        <span className="pwd-strength-label" style={{ color: level?.color }}>{level ? `Độ mạnh: ${level.label}` : ''}</span>
        <div className="pwd-strength-checks">
          {checks.map(c => (
            <span key={c.key} className={c.ok ? 'is-ok' : ''}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                {c.ok ? <polyline points="20 6 9 17 4 12" /> : <line x1="18" y1="6" x2="6" y2="18" />}
              </svg>
              {c.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Báo khớp / không khớp ngay khi gõ ô xác nhận
export function PasswordMatchHint({ password, confirm, id }) {
  if (!confirm) return null;
  const match = password === confirm;
  return (
    <p id={id} className={`pwd-match ${match ? 'is-ok' : 'is-error'}`} aria-live="polite">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {match ? <polyline points="20 6 9 17 4 12" /> : <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>}
      </svg>
      {match ? 'Mật khẩu xác nhận khớp' : 'Mật khẩu xác nhận không khớp'}
    </p>
  );
}
