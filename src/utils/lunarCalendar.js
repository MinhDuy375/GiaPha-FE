const lunarFormatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh'
});

export function solarToLunar(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const parts = lunarFormatter.formatToParts(date);
    const day = Number(parts.find(part => part.type === 'day')?.value);
    const monthPart = parts.find(part => part.type === 'month')?.value || '';
    const month = Number.parseInt(monthPart, 10);
    const year = Number(parts.find(part => part.type === 'relatedYear')?.value);
    return { day, month, year, leap: monthPart.includes('bis') };
}

export function formatLunarDate(value, includeYear = true) {
    const lunar = solarToLunar(value);
    if (!lunar) return 'Chưa xác định';
    return `${lunar.day}/${lunar.month}${includeYear ? `/${lunar.year}` : ''}${lunar.leap ? ' (nhuận)' : ''}`;
}

export function formatMemberLunarDate(dateText, day, month, year) {
    if (dateText) return dateText;
    if (!day || !month) return 'Chưa cập nhật';
    return `${day}/${month}${year ? `/${year}` : ''}`;
}

// Âm lịch -> dương lịch: dò các ngày dương trong khoảng năm âm (bắt đầu cuối tháng 1 - giữa tháng 2).
// Tháng thiếu không có ngày 30 thì trả về ngày 29. Trả về null nếu không tìm thấy.
export function lunarToSolar(day, month, year, leap = false) {
  if (!day || !month || !year) return null;
  let fallback = null;
  for (let date = new Date(year, 0, 15); date < new Date(year + 1, 2, 1); date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
    const lunar = solarToLunar(date);
    if (!lunar || lunar.year !== year || lunar.month !== month || lunar.leap !== leap) continue;
    if (lunar.day === day) return date;
    if (day === 30 && lunar.day === 29) fallback = date;
  }
  return fallback;
}
