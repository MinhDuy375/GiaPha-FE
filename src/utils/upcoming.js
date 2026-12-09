import { solarToLunar } from './lunarCalendar';
import { nextOccurrence } from './eventSchedule';

// Tính các mốc sắp tới (sinh nhật, ngày giỗ, sự kiện) — dùng chung cho Trang chủ và chuông thông báo.

const DAY_MS = 86400000;

export const startOfDay = (value = new Date()) => {
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export const daysUntil = (date, from = startOfDay()) => Math.round((startOfDay(date).getTime() - from.getTime()) / DAY_MS);

export const dayBadge = (diff) => (diff <= 0 ? 'Hôm nay' : diff === 1 ? 'Ngày mai' : `Còn ${diff} ngày`);

export const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Ngày dương lịch gần nhất (từ hôm nay) có cùng ngày/tháng
function nextSolarOccurrence(month, day, today) {
  let date = new Date(today.getFullYear(), month - 1, day);
  if (date < today) date = new Date(today.getFullYear() + 1, month - 1, day);
  return date;
}

// Bảng tra "tháng-ngày âm lịch" -> ngày dương đầu tiên trong khoảng [today, today + days).
// Bỏ qua tháng nhuận: giỗ thường làm theo tháng chính.
const lunarCache = new Map();
function getLunarLookup(today, days = 400) {
  const cacheKey = `${dateKey(today)}:${days}`;
  if (lunarCache.has(cacheKey)) return lunarCache.get(cacheKey);
  const lookup = new Map();
  const monthLength = new Map(); // tháng âm -> số ngày lớn nhất gặp được (29 hoặc 30)
  for (let i = 0; i < days; i += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const lunar = solarToLunar(date);
    if (!lunar || lunar.leap) continue;
    const key = `${lunar.month}-${lunar.day}`;
    if (!lookup.has(key)) lookup.set(key, date);
    monthLength.set(lunar.month, Math.max(monthLength.get(lunar.month) || 0, lunar.day));
  }
  const result = { lookup, monthLength };
  lunarCache.clear();
  lunarCache.set(cacheKey, result);
  return result;
}

function nextLunarOccurrence(lunarMonth, lunarDay, today) {
  const { lookup } = getLunarLookup(today);
  // Tháng thiếu (29 ngày) không có ngày 30 -> làm giỗ vào ngày 29
  return lookup.get(`${lunarMonth}-${lunarDay}`) || (lunarDay === 30 ? lookup.get(`${lunarMonth}-29`) : null) || null;
}

// birthdays: [{ id, fullName, birthYear, birthMonth, birthDay, ... }]
export function getUpcomingBirthdays(birthdays = [], { today = startOfDay(), withinDays = 366 } = {}) {
  return birthdays
    .filter(p => p.birthMonth && p.birthDay)
    .map(p => {
      const date = nextSolarOccurrence(p.birthMonth, p.birthDay, today);
      const age = p.birthYear ? date.getFullYear() - p.birthYear : null;
      return { ...p, date, diff: daysUntil(date, today), age };
    })
    .filter(p => p.diff <= withinDays)
    .sort((a, b) => a.diff - b.diff);
}

// memorials: [{ id, fullName, deathYear, deathMonth, deathDay, deathLunarMonth, deathLunarDay, ... }]
// Ưu tiên ngày giỗ theo âm lịch; không có thì theo ngày mất dương lịch.
export function getUpcomingMemorials(memorials = [], { today = startOfDay(), withinDays = 366 } = {}) {
  return memorials
    .map(p => {
      const lunar = p.deathLunarMonth && p.deathLunarDay;
      const date = lunar
        ? nextLunarOccurrence(p.deathLunarMonth, p.deathLunarDay, today)
        : (p.deathMonth && p.deathDay ? nextSolarOccurrence(p.deathMonth, p.deathDay, today) : null);
      if (!date) return null;
      const anniversary = p.deathYear ? date.getFullYear() - p.deathYear : null;
      const dateLabel = lunar ? `${p.deathLunarDay}/${p.deathLunarMonth} Âm lịch` : `${p.deathDay}/${p.deathMonth} Dương lịch`;
      return { ...p, date, diff: daysUntil(date, today), anniversary: anniversary > 0 ? anniversary : null, dateLabel };
    })
    .filter(p => p && p.diff <= withinDays)
    .sort((a, b) => a.diff - b.diff);
}

// events: dữ liệu từ /familyevent. Sự kiện lặp (hàng tháng / hàng năm, theo lịch dương hoặc âm) lấy lần diễn ra kế tiếp.
export function getUpcomingEvents(events = [], { today = startOfDay(), withinDays = 366 } = {}) {
  return events
    .map(e => {
      const date = nextOccurrence(e, today, withinDays);
      if (!date) return null;
      return { ...e, date, diff: daysUntil(date, today) };
    })
    .filter(e => e && e.diff >= 0 && e.diff <= withinDays)
    .sort((a, b) => a.diff - b.diff);
}
