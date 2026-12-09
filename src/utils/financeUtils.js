// Tiện ích dùng chung cho phân hệ Tài chính dòng họ (giá trị enum khớp với backend).
import { solarToLunar } from './lunarCalendar';

export const TX_TYPE = { INCOME: 1, EXPENSE: 2 };
export const TX_STATUS = { DRAFT: 0, PENDING: 1, COMPLETED: 2, CANCELLED: 3 };
export const PAYMENT_METHOD = { CASH: 0, TRANSFER: 1 };
export const TARGET_TYPE = { PERSON: 0, HOUSEHOLD: 1 };
export const CAMPAIGN_STATUS = { OPEN: 0, CLOSED: 1 };
export const PLEDGE_STATUS = { UNPAID: 0, PARTIAL: 1, PAID: 2, EXEMPT: 3 };

export const TX_STATUS_META = {
  [TX_STATUS.DRAFT]: { label: 'Nháp', color: 'neutral' },
  [TX_STATUS.PENDING]: { label: 'Chờ duyệt', color: 'warning' },
  [TX_STATUS.COMPLETED]: { label: 'Hoàn tất', color: 'success' },
  [TX_STATUS.CANCELLED]: { label: 'Đã hủy', color: 'error' },
};

export const PLEDGE_STATUS_META = {
  [PLEDGE_STATUS.UNPAID]: { label: 'Chưa nộp', color: 'neutral' },
  [PLEDGE_STATUS.PARTIAL]: { label: 'Nộp một phần', color: 'warning' },
  [PLEDGE_STATUS.PAID]: { label: 'Đã nộp', color: 'success' },
  [PLEDGE_STATUS.EXEMPT]: { label: 'Miễn giảm', color: 'info' },
};

export const PAYMENT_OPTIONS = [
  { value: PAYMENT_METHOD.CASH, label: 'Tiền mặt' },
  { value: PAYMENT_METHOD.TRANSFER, label: 'Chuyển khoản' },
];
export const paymentLabel = value => (value === PAYMENT_METHOD.TRANSFER ? 'Chuyển khoản' : 'Tiền mặt');

export const TARGET_OPTIONS = [
  { value: TARGET_TYPE.PERSON, label: 'Theo suất đinh', description: 'Nam từ 18 tuổi, còn sống, không tính dâu/rể' },
  { value: TARGET_TYPE.HOUSEHOLD, label: 'Theo hộ gia đình', description: 'Chủ hộ: nam còn sống, đã có vợ hoặc từ 18 tuổi' },
];

export const txTypeLabel = type => (type === TX_TYPE.INCOME ? 'Phiếu thu' : 'Phiếu chi');

const moneyFormatter = new Intl.NumberFormat('vi-VN');
/** 1500000 -> "1.500.000 đ" */
export const formatMoney = (value, withUnit = true) => {
  const number = Number(value) || 0;
  return `${number < 0 ? '−' : ''}${moneyFormatter.format(Math.abs(number))}${withUnit ? ' đ' : ''}`;
};
/** Dạng gọn cho biểu đồ: 1,5 tr / 2,3 tỷ */
export const formatMoneyShort = value => {
  const number = Number(value) || 0;
  const abs = Math.abs(number);
  const sign = number < 0 ? '−' : '';
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} N`;
  return `${sign}${abs}`;
};

export const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
export const formatDateTime = value => (value ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

/** 'yyyy-mm-dd' theo giờ máy (không lệch múi giờ như toISOString). */
export const toDateValue = value => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
export const todayValue = () => toDateValue(new Date());

/** Ngày âm lịch dạng "15/3/2026" hoặc "15/3 nhuận/2026" từ 'yyyy-mm-dd'. */
export const lunarTextOf = dateValue => {
  if (!dateValue) return '';
  const [y, m, d] = dateValue.split('-').map(Number);
  const lunar = solarToLunar(new Date(y, m - 1, d, 12));
  if (!lunar) return '';
  return `${lunar.day}/${lunar.month}${lunar.leap ? ' nhuận' : ''}/${lunar.year}`;
};

export const categoryName = (categories, value) => categories?.find(item => item.value === value)?.name || value || '—';

export const errorMessage = (exception, fallback) => exception?.response?.data?.message || fallback;

// ── Đọc số tiền thành chữ (dùng trên phiếu thu / chi) ─────────────────────
const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readTriple(number, full) {
  const hundred = Math.floor(number / 100);
  const ten = Math.floor((number % 100) / 10);
  const unit = number % 10;
  const words = [];
  if (full || hundred > 0) words.push(DIGITS[hundred], 'trăm');
  if (ten === 0) {
    if (unit > 0 && (full || hundred > 0)) words.push('linh');
  } else if (ten === 1) {
    words.push('mười');
  } else {
    words.push(DIGITS[ten], 'mươi');
  }
  if (unit > 0) {
    if (unit === 1 && ten > 1) words.push('mốt');
    else if (unit === 5 && ten > 0) words.push('lăm');
    else if (unit === 4 && ten > 1) words.push('tư');
    else words.push(DIGITS[unit]);
  }
  return words.join(' ');
}

/** 1250000 -> "Một triệu hai trăm năm mươi nghìn đồng" */
export function amountInWords(value) {
  let number = Math.round(Math.abs(Number(value) || 0));
  if (number === 0) return 'Không đồng';
  const units = ['', 'nghìn', 'triệu', 'tỷ'];
  const groups = [];
  while (number > 0) {
    groups.push(number % 1000);
    number = Math.floor(number / 1000);
  }
  const parts = [];
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index];
    // Nhóm "tỷ" lặp lại cho số rất lớn (nghìn tỷ, triệu tỷ...)
    const unit = index === 0 ? '' : index % 3 === 0 ? 'tỷ' : units[index % 3];
    if (group === 0) {
      if (index % 3 === 0 && index > 0 && parts.length) parts.push('tỷ');
      continue;
    }
    parts.push(readTriple(group, parts.length > 0));
    if (unit) parts.push(unit);
  }
  const text = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} đồng`;
}
