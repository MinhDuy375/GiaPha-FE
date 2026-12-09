// Danh sách bảng màu giao diện. Giá trị màu thật nằm ở styles/themes.css (selector [data-theme="<id>"]).
// Muốn thêm bảng màu mới: thêm 1 khối CSS trong themes.css và 1 mục ở THEMES dưới đây (id chỉ gồm a-z, 0-9, "-").
export const THEMES = [
  {
    id: 'do-son',
    label: 'Đỏ son trầm',
    description: 'Sắc son ấm của câu đối, hoành phi',
    swatches: ['#b5451b', '#c9973e', '#faf7f2'],
    metaColor: '#b5451b',
  },
  {
    id: 'nau-go',
    label: 'Nâu gỗ gụ',
    description: 'Trầm mặc như án thư gỗ gụ',
    swatches: ['#6b2e24', '#a8782d', '#faf8f5'],
    metaColor: '#6b2e24',
  },
  {
    id: 'xanh-ngoc',
    label: 'Xanh ngọc trầm',
    description: 'Thanh tĩnh như men ngọc cổ',
    swatches: ['#2f6b5e', '#b08a3e', '#f6f8f5'],
    metaColor: '#2f6b5e',
  },
];

export const DEFAULT_THEME = 'do-son';
const STORAGE_KEY = 'lv-theme';

export const isValidTheme = (id) => THEMES.some(theme => theme.id === id);

export const getStoredTheme = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isValidTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
};

// Gắn data-theme lên <html>, đổi màu thanh trạng thái (Android/Chrome) và nhớ lựa chọn trên máy.
export const applyTheme = (id) => {
  const themeId = isValidTheme(id) ? id : DEFAULT_THEME;
  document.documentElement.dataset.theme = themeId;

  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = THEMES.find(theme => theme.id === themeId).metaColor;

  try {
    localStorage.setItem(STORAGE_KEY, themeId);
  } catch {
    // localStorage có thể bị chặn (chế độ riêng tư) — vẫn áp dụng theme cho phiên hiện tại.
  }
  return themeId;
};
