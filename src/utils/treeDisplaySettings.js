// ─── Font ────────────────────────────────────────────────────────────
// weight: độ đậm dùng khi vẽ tiêu đề / câu đối (font chỉ có 400 thì để 400)
export const TREE_FONTS = [
  { value: '"Thien An", cursive', label: 'Thiên Ân (thư pháp bút lông)', weight: 400, calligraphy: true },
  { value: '"Dancing Script", cursive', label: 'Dancing Script (thư pháp mềm)', weight: 700, calligraphy: true },
  { value: '"Charmonman", cursive', label: 'Charmonman (thư pháp nét bút)', weight: 700, calligraphy: true },
  { value: '"Pattaya", sans-serif', label: 'Pattaya (thư pháp đậm)', weight: 400, calligraphy: true },
  { value: '"Playball", cursive', label: 'Playball (thư pháp cổ điển)', weight: 400, calligraphy: true },
  { value: '"Water Brush", cursive', label: 'Water Brush (bút lông)', weight: 400, calligraphy: true },
  { value: '"Comforter Brush", cursive', label: 'Comforter Brush (bút lông mảnh)', weight: 400, calligraphy: true },
  { value: '"Alex Brush", cursive', label: 'Alex Brush (bay bướm)', weight: 400, calligraphy: true },
  { value: '"Great Vibes", cursive', label: 'Great Vibes (bay bướm)', weight: 400, calligraphy: true },
  { value: '"Noto Serif", Georgia, serif', label: 'Noto Serif (chữ in truyền thống)', weight: 700 },
  { value: 'system-ui, sans-serif', label: 'Mặc định hệ thống', weight: 700 },
  { value: 'Arial, sans-serif', label: 'Arial', weight: 700 },
];
const FONT_VALUES = TREE_FONTS.map(font => font.value);
// Font cũ đã lưu: Georgia thiếu một số chữ tiếng Việt có dấu chồng (ế, ề...) nên chuyển sang Noto Serif (cùng kiểu chữ có chân)
const LEGACY_FONTS = { serif: '"Noto Serif", Georgia, serif', 'Georgia, serif': '"Noto Serif", Georgia, serif' };
export const fontWeightOf = (family) => TREE_FONTS.find(font => font.value === family)?.weight ?? 700;
// Thẻ thành viên chữ nhỏ -> chỉ cho font dễ đọc
export const NODE_FONTS = TREE_FONTS.filter(font => !font.calligraphy || font.value.includes('Dancing') || font.value.includes('Charmonman'));

// ─── Khung tiêu đề & hình nền (file trong /public) ─────────────────────
// textBox: vùng ghi chữ trong khung, tính theo tỉ lệ 0..1 của ảnh
export const TITLE_FRAMES = {
  none: { label: 'Không khung', src: null, aspect: null, textBox: null, color: '#5B2C1A' },
  scroll: {
    label: 'Cuốn thư đỏ',
    src: '/title-frames/scroll-red.svg',
    aspect: 32173.32 / 11006.66,
    textBox: { left: 0.31, right: 0.69, top: 0.22, bottom: 0.58 },
    color: '#FFE08A',
  },
  scroll2: {
    label: 'Cuốn thư hoa đào',
    src: '/title-frames/scroll-peach.svg',
    aspect: 1800 / 686,
    textBox: { left: 0.345, right: 0.662, top: 0.27, bottom: 0.63 },
    color: '#FFE08A',
  },
  scroll3: {
    label: 'Cuốn thư hoa sen',
    src: '/title-frames/scroll-lotus.svg',
    aspect: 1583 / 608,
    textBox: { left: 0.32, right: 0.70, top: 0.24, bottom: 0.55 },
    color: '#FFE08A',
  },
  carved: {
    label: 'Chạm khắc vàng',
    src: '/title-frames/carved-gold.svg',
    aspect: 1425 / 704,
    textBox: { left: 0.31, right: 0.69, top: 0.33, bottom: 0.62 },
    color: '#FFE08A',
  },
  dragon: {
    label: 'Bảng rồng vàng',
    src: '/title-frames/dragon-gold-board.svg',
    aspect: 3800 / 1300,
    textBox: { left: 0.335, right: 0.665, top: 0.24, bottom: 0.68 },
    color: '#8B1E1E',
  },
};

// Rồng hai bên tiêu đề: mỗi hình được nhân đôi, một bên lật gương để hai con rồng cùng quay vào tiêu đề.
// faces: hướng đầu rồng trong ảnh gốc ('left' | 'right')
export const TITLE_DRAGONS = {
  none: { label: 'Không', src: null },
  orange: { label: 'Rồng cam', src: '/dragons/dragon-orange.svg', aspect: 1344 / 756, faces: 'left' },
  gold: { label: 'Rồng vàng', src: '/dragons/dragon-gold.svg', aspect: 1280 / 768, faces: 'right' },
};

export const BACKGROUND_IMAGES = {
  none: { label: 'Không ảnh nền', src: null },
  'trong-dong': { label: 'Trống đồng', src: '/backgrounds/trong-dong.svg' },
  rong: { label: 'Rồng tròn', src: '/backgrounds/rong-tron.svg' },
  'song-rong': { label: 'Song long', src: '/backgrounds/song-long.svg' },
  'rong-phuong': { label: 'Long phượng', src: '/backgrounds/long-phuong.svg' },
  'song-long-chau-ngoc': { label: 'Song long chầu ngọc', src: '/backgrounds/song-long-chau-ngoc.svg' },
};

// Các file SVG trên rất nặng (0,3–5MB), vẽ chậm. Mỗi file có sẵn 2 bản WebP render trước cạnh nó:
//   raster: <tên>.webp, dùng để vẽ tờ phả đồ (khung 1800px, rồng 900px, nền 2048px)
//   thumb:  <tên>.thumb.webp, 320px, dùng cho ô chọn trong popup tùy chỉnh
// Sửa / thêm SVG thì phải render lại 2 bản WebP này.
for (const options of [TITLE_FRAMES, TITLE_DRAGONS, BACKGROUND_IMAGES]) {
  for (const option of Object.values(options)) {
    if (!option.src) continue;
    option.raster = option.src.replace(/\.svg$/, '.webp');
    option.thumb = option.src.replace(/\.svg$/, '.thumb.webp');
  }
}

// ─── Mặc định ────────────────────────────────────────────────────────
export const DEFAULT_TREE_DISPLAY_SETTINGS = {
  title: {
    text: '',
    fontFamily: '"Charmonman", cursive',
    color: '#8B1E1E',
    textTransform: 'none',
    frame: 'dragon',
    dragons: 'none', // rồng hai bên tiêu đề (xem TITLE_DRAGONS)
    dragonGap: -6, // khoảng cách rồng - bảng giữa, % bề rộng khung tiêu đề (âm = chồng lấn vào bảng)
    size: 100, // % so với cỡ chuẩn (tính theo bề rộng cây, có trần / sàn)
    fontScale: 100, // % so với cỡ chữ tự khớp khung
  },
  couplets: {
    left: '',
    right: '',
    fontFamily: '"Dancing Script", cursive',
    color: '#8B1E1E',
    style: 'scroll', // 'scroll' = 2 cuộn chiếu nền hoa văn, 'plain' = chữ trơn
    position: 'center', // vị trí theo chiều dọc: 'top' | 'center' | 'bottom'
    paperColor: '#FFFFFF', // màu phủ nhẹ lên nền hoa văn của cuộn chiếu (trắng = thấy rõ hoa văn)
    size: 100, // % so với cỡ chuẩn (tính theo chiều cao cây, có trần / sàn)
    fontScale: 100,
  },
  canvas: {
    backgroundColor: '#FAF7F1',
    borderColor: '#6B3A2A',
    borderStyle: 'ornate',
    backgroundPattern: 'none',
    backgroundImage: 'trong-dong',
    backgroundImageOpacity: 0.35,
    backgroundImageSize: 80, // % so với khổ phả đồ
    connectorColor: '#C8BEB5',
    connectorStyle: 'solid',
  },
  nodes: {
    fontFamily: 'system-ui, sans-serif',
    fontSize: 12,
    borderRadius: 18,
    borderStyle: 'solid',
    avatarPosition: 'top',
    firstGenerationAvatarPosition: 'top',
    firstGenerationNameLayout: 'horizontal', // tên đời đầu: ngang
    nameLayout: 'vertical', // tên các đời sau: dọc (mỗi chữ một dòng) để thu gọn chiều ngang
    showAvatar: true,
    showGeneration: true,
    showYears: true,
    firstGenerationShowAvatar: true,
    maleBackground: '#EFF6FF',
    maleBorder: '#BFDBFE',
    femaleBackground: '#FDF2F8',
    femaleBorder: '#FBCFE8',
  },
  paper: {
    size: 'A3',
    orientation: 'landscape',
    customWidth: 297,
    customHeight: 420,
  },
};

const clampNumber = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function normalizeTreeDisplaySettings(value) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const D = DEFAULT_TREE_DISPLAY_SETTINGS;
  const merged = {
    title: { ...D.title, ...(input.title || {}) },
    couplets: { ...D.couplets, ...(input.couplets || {}) },
    canvas: { ...D.canvas, ...(input.canvas || {}) },
    nodes: { ...D.nodes, ...(input.nodes || {}) },
    paper: { ...D.paper, ...(input.paper || {}) },
  };

  // Cấu hình cũ (trước khi có khung/câu đối liễn) không có các trường mới -> giữ kiểu cũ: không khung, chữ trơn
  if (input.title && input.title.frame === undefined) merged.title.frame = 'none';
  if (input.couplets && input.couplets.style === undefined) merged.couplets.style = 'plain';
  if (input.canvas && input.canvas.backgroundImage === undefined) merged.canvas.backgroundImage = 'none';
  // Liễn đỏ chữ vàng (bản cũ) -> chuyển sang cuộn chiếu nền hoa văn chữ đỏ đậm
  if (input.couplets && input.couplets.paperColor === '#FFF6D8') merged.couplets.paperColor = D.couplets.paperColor;
  if (input.couplets && input.couplets.paperColor === '#A61B1B' && input.couplets.color === '#FFE08A') {
    merged.couplets.paperColor = D.couplets.paperColor;
    merged.couplets.color = D.couplets.color;
  }
  delete merged.title.fontSize;
  delete merged.title.align;
  delete merged.couplets.fontSize;
  delete merged.couplets.lineHeight;
  delete merged.title.widthPercent;
  delete merged.couplets.heightPercent;

  merged.title.text = typeof merged.title.text === 'string' ? merged.title.text.slice(0, 120) : '';
  merged.title.frame = oneOf(merged.title.frame, Object.keys(TITLE_FRAMES), D.title.frame);
  merged.title.dragons = oneOf(merged.title.dragons, Object.keys(TITLE_DRAGONS), D.title.dragons);
  merged.title.dragonGap = clampNumber(merged.title.dragonGap, D.title.dragonGap, -30, 40);
  merged.title.size = clampNumber(merged.title.size, 100, 50, 150);
  merged.title.fontScale = clampNumber(merged.title.fontScale, 100, 50, 150);
  merged.title.textTransform = oneOf(merged.title.textTransform, ['uppercase', 'none'], 'none');

  for (const side of ['left', 'right']) {
    merged.couplets[side] = typeof merged.couplets[side] === 'string' ? merged.couplets[side].slice(0, 120) : '';
  }
  merged.couplets.style = oneOf(merged.couplets.style, ['scroll', 'plain'], D.couplets.style);
  merged.couplets.position = oneOf(merged.couplets.position, ['top', 'center', 'bottom'], D.couplets.position);
  merged.couplets.size = clampNumber(merged.couplets.size, 100, 50, 150);
  merged.couplets.fontScale = clampNumber(merged.couplets.fontScale, 100, 50, 150);

  merged.canvas.borderStyle = oneOf(merged.canvas.borderStyle, ['solid', 'dashed', 'dotted', 'double', 'ornate', 'none'], 'double');
  merged.canvas.backgroundPattern = oneOf(merged.canvas.backgroundPattern, ['none', 'grid', 'dots'], 'none');
  merged.canvas.backgroundImage = oneOf(merged.canvas.backgroundImage, Object.keys(BACKGROUND_IMAGES), 'none');
  merged.canvas.backgroundImageOpacity = clampNumber(merged.canvas.backgroundImageOpacity, D.canvas.backgroundImageOpacity, 0.05, 1);
  merged.canvas.backgroundImageSize = clampNumber(merged.canvas.backgroundImageSize, D.canvas.backgroundImageSize, 20, 100);
  merged.canvas.connectorStyle = oneOf(merged.canvas.connectorStyle, ['solid', 'dashed', 'dotted'], 'solid');

  merged.nodes.fontSize = clampNumber(merged.nodes.fontSize, 12, 8, 28);
  merged.nodes.borderRadius = clampNumber(merged.nodes.borderRadius, 18, 0, 40);
  merged.nodes.borderStyle = oneOf(merged.nodes.borderStyle, ['solid', 'dashed', 'dotted', 'double'], 'solid');
  merged.nodes.avatarPosition = oneOf(merged.nodes.avatarPosition, ['top', 'bottom', 'left', 'right'], 'top');
  merged.nodes.firstGenerationAvatarPosition = oneOf(merged.nodes.firstGenerationAvatarPosition, ['top', 'bottom', 'left', 'right'], 'top');
  merged.nodes.firstGenerationNameLayout = oneOf(merged.nodes.firstGenerationNameLayout, ['horizontal', 'vertical'], D.nodes.firstGenerationNameLayout);
  merged.nodes.nameLayout = oneOf(merged.nodes.nameLayout, ['horizontal', 'vertical'], D.nodes.nameLayout);
  for (const key of ['showAvatar', 'showGeneration', 'showYears', 'firstGenerationShowAvatar']) {
    if (typeof merged.nodes[key] !== 'boolean') merged.nodes[key] = D.nodes[key];
  }

  merged.paper.customWidth = clampNumber(merged.paper.customWidth, 297, 100, 2000);
  merged.paper.customHeight = clampNumber(merged.paper.customHeight, 420, 100, 2000);
  merged.paper.size = oneOf(merged.paper.size, ['A0', 'A1', 'A2', 'A3', 'A4', 'custom'], 'A3');
  merged.paper.orientation = oneOf(merged.paper.orientation, ['landscape', 'portrait'], 'landscape');

  for (const section of ['title', 'couplets', 'nodes']) {
    const family = LEGACY_FONTS[merged[section].fontFamily] || merged[section].fontFamily;
    merged[section].fontFamily = FONT_VALUES.includes(family) ? family : D[section].fontFamily;
  }

  for (const [section, key] of [
    ['title', 'color'], ['couplets', 'color'], ['couplets', 'paperColor'],
    ['canvas', 'backgroundColor'], ['canvas', 'borderColor'], ['canvas', 'connectorColor'],
    ['nodes', 'maleBackground'], ['nodes', 'maleBorder'], ['nodes', 'femaleBackground'], ['nodes', 'femaleBorder'],
  ]) {
    if (!isHex(merged[section][key])) merged[section][key] = D[section][key];
  }
  return merged;
}

// Tách câu đối thành từng chữ để viết dọc: "Tổ Tông Công Đức" -> ["Tổ", "Tông", "Công", "Đức"]
// normalize('NFC'): chữ dán từ nơi khác có thể tách dấu riêng (NFD) khiến font vẽ dấu lệch
export const splitCoupletWords = (text) => (text || '').normalize('NFC').trim().split(/[\s,.;:–—-]+/).filter(Boolean);
