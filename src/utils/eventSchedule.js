import { solarToLunar } from './lunarCalendar';

// Lịch diễn ra của sự kiện dòng họ: không lặp / hàng tháng / hàng năm, theo lịch dương hoặc âm.
export const RECURRENCE = { NONE: 0, MONTHLY: 1, YEARLY: 2 };
export const CALENDAR = { SOLAR: 0, LUNAR: 1 };

export const RECURRENCE_LABELS = { 0: 'Không lặp lại', 1: 'Hàng tháng', 2: 'Hàng năm' };

const DAY_MS = 86400000;
const startOfDay = value => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const daysInMonth = (year, monthIndex) => new Date(year, monthIndex + 1, 0).getDate();
const keyOf = date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

// "2026-08-12" hoặc ISO -> Date địa phương (tránh lệch múi giờ khi parse chuỗi chỉ có ngày).
export function parseEventDate(value) {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : startOfDay(date);
}

// Bộ nhớ đệm âm lịch theo ngày: Intl tương đối chậm, lịch năm cần ~366 lần tra.
const lunarCache = new Map();
export function lunarOf(date) {
  const key = keyOf(date);
  if (!lunarCache.has(key)) {
    if (lunarCache.size > 5000) lunarCache.clear();
    lunarCache.set(key, solarToLunar(date));
  }
  return lunarCache.get(key);
}

export const recurrenceOf = event => event.recurrenceType ?? (event.isRecurringYearly ? RECURRENCE.YEARLY : RECURRENCE.NONE);

// Ngày âm gốc: ưu tiên giá trị đã lưu, không có thì quy đổi từ ngày dương.
export function lunarBaseOf(event) {
  if (event.lunarDay && event.lunarMonth) {
    return { day: event.lunarDay, month: event.lunarMonth, year: event.lunarYear, leap: !!event.isLunarLeapMonth };
  }
  const base = parseEventDate(event.eventDate);
  return base ? lunarOf(base) : null;
}

function matchesLunar(date, lunarBase, recurrence) {
  const lunar = lunarOf(date);
  if (!lunar) return false;
  if (recurrence === RECURRENCE.YEARLY && (lunar.leap || lunar.month !== lunarBase.month)) return false;
  if (lunar.day === lunarBase.day) return true;
  // Tháng thiếu (29 ngày) không có ngày 30 -> tổ chức vào ngày 29.
  if (lunarBase.day === 30 && lunar.day === 29) return lunarOf(addDays(date, 1))?.day === 1;
  return false;
}

/** Các ngày (dương lịch) sự kiện diễn ra trong khoảng [rangeStart, rangeEnd]. */
export function getOccurrences(event, rangeStart, rangeEnd) {
  const base = parseEventDate(event.eventDate);
  if (!base) return [];
  const start = startOfDay(rangeStart);
  const end = startOfDay(rangeEnd);
  const recurrence = recurrenceOf(event);
  if (recurrence === RECURRENCE.NONE) return base >= start && base <= end ? [base] : [];

  const from = base > start ? base : start;
  if (from > end) return [];
  const result = [];

  if (event.calendarType === CALENDAR.LUNAR) {
    const lunarBase = lunarBaseOf(event);
    if (!lunarBase) return [];
    for (let date = from; date <= end; date = addDays(date, 1)) {
      if (matchesLunar(date, lunarBase, recurrence)) result.push(date);
    }
    return result;
  }

  const day = base.getDate();
  if (recurrence === RECURRENCE.MONTHLY) {
    for (let year = from.getFullYear(), month = from.getMonth(); new Date(year, month, 1) <= end; month += 1) {
      if (month > 11) { month = 0; year += 1; }
      const date = new Date(year, month, Math.min(day, daysInMonth(year, month)));
      if (date >= from && date <= end) result.push(date);
    }
    return result;
  }

  for (let year = from.getFullYear(); year <= end.getFullYear(); year += 1) {
    const month = base.getMonth();
    const date = new Date(year, month, Math.min(day, daysInMonth(year, month)));
    if (date >= from && date <= end) result.push(date);
  }
  return result;
}

/** Lần diễn ra kế tiếp tính từ hôm nay (trong withinDays ngày), hoặc null. */
export function nextOccurrence(event, today = startOfDay(new Date()), withinDays = 366) {
  return getOccurrences(event, today, addDays(today, withinDays))[0] || null;
}

export const daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

export function formatLunarParts(lunar, withYear = true) {
  if (!lunar) return '';
  return `${lunar.day}/${lunar.month}${withYear && lunar.year ? `/${lunar.year}` : ''}${lunar.leap ? ' (nhuận)' : ''}`;
}

/** Mô tả ngắn lịch diễn ra, VD "Hàng năm · ngày 15/7 âm lịch". */
export function describeSchedule(event) {
  const base = parseEventDate(event.eventDate);
  if (!base) return '';
  const recurrence = recurrenceOf(event);
  const lunar = lunarBaseOf(event);
  const solarText = base.toLocaleDateString('vi-VN');
  if (recurrence === RECURRENCE.NONE) return `${solarText}${lunar ? ` (Âm: ${formatLunarParts(lunar)})` : ''}`;
  const isLunar = event.calendarType === CALENDAR.LUNAR;
  if (recurrence === RECURRENCE.MONTHLY) {
    return isLunar ? `Hàng tháng · ngày ${lunar?.day} âm lịch` : `Hàng tháng · ngày ${base.getDate()} dương lịch`;
  }
  return isLunar
    ? `Hàng năm · ngày ${lunar?.day}/${lunar?.month} âm lịch`
    : `Hàng năm · ngày ${base.getDate()}/${base.getMonth() + 1} dương lịch`;
}
