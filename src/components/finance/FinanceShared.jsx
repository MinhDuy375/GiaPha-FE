import { useState } from 'react';
import { Alert, Badge, Button, Icon, ModalShell, TextField } from '../ui';
import { formatMoney, TX_STATUS_META } from '../../utils/financeUtils';

const digitsOnly = text => String(text ?? '').replace(/\D/g, '');
const group = digits => (digits ? Number(digits).toLocaleString('vi-VN') : '');

/** Ô nhập số tiền VND: hiện dấu chấm phân cách hàng nghìn, value là số (hoặc '' khi trống). */
export function MoneyInput({ value, onChange, label = 'Số tiền', allowEmpty = false, ...rest }) {
  const display = value === '' || value === null || value === undefined ? '' : group(String(value));
  return (
    <TextField
      label={label}
      inputMode="numeric"
      suffix="đ"
      value={display}
      onChange={event => {
        const digits = digitsOnly(event.target.value).slice(0, 13);
        onChange(digits ? Number(digits) : allowEmpty ? '' : 0);
      }}
      {...rest}
    />
  );
}

export function TxStatusBadge({ status, locked }) {
  const meta = TX_STATUS_META[status] || { label: '—', color: 'neutral' };
  return (
    <span className="fin-status">
      <Badge size="sm" dot color={meta.color}>{meta.label}</Badge>
      {locked && <span className="fin-lock" title="Thuộc kỳ đã khóa sổ"><Icon name="lock" size={14} /></span>}
    </span>
  );
}

/** Popup nhập lý do (hủy phiếu, từ chối duyệt, mở khóa sổ...). onSubmit trả Promise; lỗi hiện trong popup. */
export function ReasonModal({ title, message, label = 'Lý do', confirmText = 'Xác nhận', danger = true, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault();
    if (!reason.trim()) { setError(`Vui lòng nhập ${label.toLowerCase()}.`); return; }
    setSaving(true); setError('');
    try {
      await onSubmit(reason.trim());
    } catch (exception) {
      setError(exception?.response?.data?.message || exception?.message || 'Không thực hiện được.');
      setSaving(false);
    }
  };
  return (
    <ModalShell
      open
      as="form"
      onSubmit={submit}
      onClose={onClose}
      busy={saving}
      size="sm"
      title={title}
      icon={<Icon name={danger ? 'warning' : 'info'} />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Đóng</Button>
        <Button type="submit" color={danger ? 'danger' : 'primary'} loading={saving}>{confirmText}</Button>
      </>}
    >
      <div className="ui-stack">
        {message && <p className="fin-modal-text">{message}</p>}
        {error && <Alert variant="error" compact>{error}</Alert>}
        <TextField label={label} required multiline rows={3} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} data-autofocus />
      </div>
    </ModalShell>
  );
}

/** Nhóm nút Excel / PDF / In dùng ở thanh công cụ. */
export function ExportButtons({ onExcel, onPdf, onPrint, busy, disabled }) {
  return (
    <div className="fin-export">
      {onExcel && <Button size="sm" variant="outline" color="neutral" icon={<Icon name="download" />} onClick={onExcel} disabled={disabled || busy}>Excel</Button>}
      {onPdf && <Button size="sm" variant="outline" color="neutral" icon={<Icon name="download" />} onClick={onPdf} loading={busy} disabled={disabled}>PDF</Button>}
      {onPrint && <Button size="sm" variant="outline" color="neutral" icon={<Icon name="printer" />} onClick={onPrint} disabled={disabled || busy}>In</Button>}
    </div>
  );
}

/** Thẻ chỉ số (KPI). tone: income | expense | balance | neutral */
export function StatCard({ label, value, tone = 'neutral', hint, money = true }) {
  const negative = money && Number(value) < 0;
  return (
    <div className={`fin-stat fin-stat--${tone}${negative ? ' is-negative' : ''}`}>
      <span className="fin-stat__label">{label}</span>
      <strong className="fin-stat__value">{money ? formatMoney(value) : value}</strong>
      {hint && <span className="fin-stat__hint">{hint}</span>}
    </div>
  );
}
