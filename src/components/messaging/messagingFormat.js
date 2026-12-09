// Hàm định dạng dùng chung cho phân hệ nhắn tin

export const initials = (name) => {
  const parts = String(name || '?').trim().split(/\s+/);
  return (parts[parts.length - 1] || '?').charAt(0).toUpperCase();
};

// Nhãn phụ để phân biệt người trùng tên: Đời n · vai trò quản trị
export const personTags = (person) => {
  if (!person) return [];
  const tags = [];
  if (person.generation) tags.push(`Đời ${person.generation}`);
  if (person.roleLabel) tags.push(person.roleLabel);
  return tags;
};

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const formatTime = (value) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export const formatListTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();
  if (sameDay(date, now)) return formatTime(date);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Hôm qua';
  const diffDays = (now - date) / 86400000;
  if (diffDays < 7) return date.toLocaleDateString('vi-VN', { weekday: 'short' });
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: date.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
};

export const formatDayDivider = (value) => {
  const date = new Date(value);
  const now = new Date();
  if (sameDay(date, now)) return 'Hôm nay';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Hôm qua';
  return date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const isSameDay = (a, b) => sameDay(new Date(a), new Date(b));

export const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export const fileExtension = (name) => (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || '').toUpperCase();
