// Tiện ích ngày giờ cho bộ picker. Giá trị lưu theo đúng định dạng input HTML gốc để thay thế dễ:
// date 'YYYY-MM-DD' · month 'YYYY-MM' · year 'YYYY' · time 'HH:mm' · datetime 'YYYY-MM-DDTHH:mm'
import { solarToLunar } from '../../../utils/lunarCalendar';

export const pad = (number, length = 2) => String(number).padStart(length, '0');

export const MONTH_LABELS = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`);
export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
export const canChi = (lunarYear) => `${CAN[((lunarYear % 10) + 10) % 10]} ${CHI[((lunarYear % 12) + 12) % 12]}`;

// new Date(y, ...) hiểu năm < 100 là 19xx, nên dùng setFullYear.
export const makeDate = (y, m = 1, d = 1) => {
  const date = new Date(2000, 0, 1);
  date.setFullYear(y, m - 1, d);
  return date;
};

export const daysInMonth = (y, m) => makeDate(y, m + 1, 0).getDate();

const ISO_PATTERNS = {
  date: /^(\d{1,4})-(\d{2})-(\d{2})/,
  month: /^(\d{1,4})-(\d{2})/,
  year: /^(\d{1,4})$/,
  time: /^(\d{1,2}):(\d{2})/,
  datetime: /^(\d{1,4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/,
};

const isValidDate = (y, m, d) => y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
const isValidTime = (h, min) => h >= 0 && h <= 23 && min >= 0 && min <= 59;

// Chuỗi giá trị -> { y, m, d, h, min } (chỉ các phần có trong mode). Sai định dạng -> null.
export const parseValue = (value, mode) => {
  if (value === null || value === undefined || value === '') return null;
  const match = ISO_PATTERNS[mode].exec(String(value).trim());
  if (!match) return null;
  const n = match.slice(1).map(Number);
  switch (mode) {
    case 'date': return isValidDate(n[0], n[1], n[2]) ? { y: n[0], m: n[1], d: n[2] } : null;
    case 'month': return n[0] >= 1 && n[1] >= 1 && n[1] <= 12 ? { y: n[0], m: n[1] } : null;
    case 'year': return n[0] >= 1 ? { y: n[0] } : null;
    case 'time': return isValidTime(n[0], n[1]) ? { h: n[0], min: n[1] } : null;
    case 'datetime': return isValidDate(n[0], n[1], n[2]) && isValidTime(n[3], n[4])
      ? { y: n[0], m: n[1], d: n[2], h: n[3], min: n[4] } : null;
    default: return null;
  }
};

export const toValue = (parts, mode) => {
  if (!parts) return '';
  switch (mode) {
    case 'date': return `${pad(parts.y, 4)}-${pad(parts.m)}-${pad(parts.d)}`;
    case 'month': return `${pad(parts.y, 4)}-${pad(parts.m)}`;
    case 'year': return String(parts.y);
    case 'time': return `${pad(parts.h)}:${pad(parts.min)}`;
    case 'datetime': return `${pad(parts.y, 4)}-${pad(parts.m)}-${pad(parts.d)}T${pad(parts.h)}:${pad(parts.min)}`;
    default: return '';
  }
};

// Hiển thị kiểu Việt Nam: dd/MM/yyyy, MM/yyyy, yyyy, HH:mm
export const formatDisplay = (parts, mode) => {
  if (!parts) return '';
  switch (mode) {
    case 'date': return `${pad(parts.d)}/${pad(parts.m)}/${parts.y}`;
    case 'month': return `${pad(parts.m)}/${parts.y}`;
    case 'year': return String(parts.y);
    case 'time': return `${pad(parts.h)}:${pad(parts.min)}`;
    case 'datetime': return `${pad(parts.d)}/${pad(parts.m)}/${parts.y} ${pad(parts.h)}:${pad(parts.min)}`;
    default: return '';
  }
};

export const DISPLAY_PLACEHOLDER = {
  date: 'dd/mm/yyyy',
  month: 'mm/yyyy',
  year: 'yyyy',
  time: 'hh:mm',
  datetime: 'dd/mm/yyyy hh:mm',
};

// Chuỗi người dùng gõ -> parts. Chấp nhận / . - làm dấu phân cách, "8h30" cho giờ.
export const parseDisplay = (text, mode) => {
  const value = String(text || '').trim();
  if (!value) return null;
  const sep = '[/.\\-]';
  const timeRe = '(\\d{1,2})(?:[:hH.](\\d{1,2}))?';
  let match;
  switch (mode) {
    case 'date':
      match = new RegExp(`^(\\d{1,2})${sep}(\\d{1,2})${sep}(\\d{1,4})$`).exec(value);
      if (!match) return null;
      return parseValue(`${pad(match[3], 4)}-${pad(match[2])}-${pad(match[1])}`, 'date');
    case 'month':
      match = new RegExp(`^(\\d{1,2})${sep}(\\d{1,4})$`).exec(value);
      if (!match) return null;
      return parseValue(`${pad(match[2], 4)}-${pad(match[1])}`, 'month');
    case 'year':
      return /^\d{1,4}$/.test(value) ? parseValue(value, 'year') : null;
    case 'time':
      match = new RegExp(`^${timeRe}$`).exec(value);
      if (!match) return null;
      return parseValue(`${pad(match[1])}:${pad(match[2] || 0)}`, 'time');
    case 'datetime': {
      match = new RegExp(`^(\\d{1,2})${sep}(\\d{1,2})${sep}(\\d{1,4})(?:\\s+${timeRe})?$`).exec(value);
      if (!match) return null;
      return parseValue(`${pad(match[3], 4)}-${pad(match[2])}-${pad(match[1])}T${pad(match[4] || 0)}:${pad(match[5] || 0)}`, 'datetime');
    }
    default: return null;
  }
};

// Khóa so sánh theo độ chi tiết của mode.
export const compareKey = (parts, mode) => {
  if (!parts) return null;
  const day = (parts.y || 0) * 10000 + (parts.m || 1) * 100 + (parts.d || 1);
  switch (mode) {
    case 'year': return parts.y;
    case 'month': return parts.y * 100 + parts.m;
    case 'date': return day;
    case 'time': return parts.h * 100 + parts.min;
    case 'datetime': return day * 10000 + (parts.h || 0) * 100 + (parts.min || 0);
    default: return null;
  }
};

export const isOutOfRange = (parts, mode, minParts, maxParts) => {
  const key = compareKey(parts, mode);
  if (key === null) return false;
  if (minParts && key < compareKey(minParts, mode)) return true;
  if (maxParts && key > compareKey(maxParts, mode)) return true;
  return false;
};

export const lunarInfo = (y, m, d) => {
  const lunar = solarToLunar(makeDate(y, m, d));
  if (!lunar || Number.isNaN(lunar.day)) return null;
  return lunar;
};

export const formatLunarText = (parts) => {
  if (!parts?.y || !parts?.d) return '';
  const lunar = lunarInfo(parts.y, parts.m, parts.d);
  if (!lunar) return '';
  return `Âm lịch: ${lunar.day}/${lunar.month}${lunar.leap ? ' (nhuận)' : ''} năm ${canChi(lunar.year)}`;
};
