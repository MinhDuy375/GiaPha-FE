// Xuất phả đồ ra ảnh / PDF / bản in.
import html2canvas from 'html2canvas';

// Khổ giấy (mm, cạnh ngắn × cạnh dài)
const PAPER_MM = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297] };
export const PAPER_MARGIN_MM = 8;
// Độ phân giải in: đủ nét khi in, không làm file quá nặng
const PRINT_DPI = 300;
// Giới hạn canvas: thử từ mức cao, trình duyệt không hỗ trợ thì hạ dần (Safari ~16.7M điểm ảnh, Chrome / Firefox lớn hơn nhiều)
const MAX_CANVAS_SIDE = 32767;
const MAX_CANVAS_AREA = 64_000_000;
const FALLBACK_CANVAS_AREA = 16_000_000;

// [rộng, cao] mm theo khổ + hướng giấy (giống cách jsPDF hiểu)
export function paperSizeMm(paper) {
  const [a, b] = paper.size === 'custom' ? [paper.customWidth, paper.customHeight] : PAPER_MM[paper.size] || PAPER_MM.A3;
  const short = Math.min(a, b);
  const long = Math.max(a, b);
  return paper.orientation === 'landscape' ? [long, short] : [short, long];
}

export const paperLabel = (paper) => {
  const [w, h] = paperSizeMm(paper);
  return `${paper.size === 'custom' ? `${w} × ${h} mm` : paper.size} (${paper.orientation === 'landscape' ? 'ngang' : 'dọc'})`;
};

// Trình duyệt có tạo được canvas cỡ này không (canvas quá lớn sẽ "câm": vẽ không lỗi nhưng toàn ô trống)
function canvasWorks(width, height) {
  const canvas = document.createElement('canvas');
  try {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#000';
    ctx.fillRect(width - 1, height - 1, 1, 1);
    return ctx.getImageData(width - 1, height - 1, 1, 1).data[3] === 255;
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

// Tỉ lệ chụp lớn nhất (≤ desired) mà trình duyệt vẽ được
function safeScale(width, height, desired) {
  const limit = (area) => Math.min(desired, MAX_CANVAS_SIDE / width, MAX_CANVAS_SIDE / height, Math.sqrt(area / (width * height)));
  for (let scale = limit(MAX_CANVAS_AREA); scale > 0.05; scale *= 0.8) {
    if (canvasWorks(Math.ceil(width * scale), Math.ceil(height * scale))) return scale;
  }
  return Math.max(0.05, limit(FALLBACK_CANVAS_AREA));
}

// html2canvas vẽ box-shadow bằng mẹo dịch hình ra ngoài canvas; với ảnh rất rộng mẹo này hỏng,
// thẻ bị tô thành khối đen / xám. Bản in không cần bóng đổ nên bỏ hết trong bản sao để chụp.
const EXPORT_CLEANUP_CSS = `
  .tree-poster, .tree-poster * { box-shadow: none !important; transition: none !important; }
`;

// Tỉ lệ chụp để ảnh đặt vừa trang giấy đạt ~300 DPI
function printScale(root, paper) {
  const [pageW, pageH] = paperSizeMm(paper);
  const fit = Math.min((pageW - PAPER_MARGIN_MM * 2) / root.offsetWidth, (pageH - PAPER_MARGIN_MM * 2) / root.offsetHeight); // mm / px
  return (fit * root.offsetWidth / 25.4 * PRINT_DPI) / root.offsetWidth;
}

// Chờ trình duyệt vẽ xong lớp "Đang tạo file…" trước khi html2canvas chiếm luồng chính
export const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function capture(root, scale, backgroundColor) {
  await document.fonts?.ready;
  return html2canvas(root, {
    scale: safeScale(root.offsetWidth, root.offsetHeight, scale),
    useCORS: true,
    logging: false,
    backgroundColor,
    width: root.offsetWidth,
    height: root.offsetHeight,
    // Chỉ sao chép tờ phả đồ (và các thẻ bao ngoài nó), bỏ qua thanh menu, popup... để chụp nhanh hơn
    ignoreElements: element => document.body.contains(element) && !element.contains(root) && !root.contains(element),
    onclone: clonedDocument => {
      const clonedRoot = clonedDocument.getElementById(root.id);
      // Bỏ phép thu phóng / kéo của khung nhìn để chụp đúng kích thước thật
      if (clonedRoot?.parentElement) clonedRoot.parentElement.style.transform = 'none';
      const style = clonedDocument.createElement('style');
      style.textContent = EXPORT_CLEANUP_CSS;
      clonedDocument.head.appendChild(style);
    },
  });
}

const canvasToBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Không tạo được ảnh từ phả đồ.'))), type, quality);
});

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function exportPng(root, { backgroundColor, fileName = 'cay-gia-pha.png' }) {
  const canvas = await capture(root, 2, backgroundColor);
  downloadBlob(await canvasToBlob(canvas, 'image/png'), fileName);
}

export async function exportPdf(root, { backgroundColor, paper, fileName = 'cay-gia-pha.pdf' }) {
  const { default: jsPDF } = await import('jspdf');
  const canvas = await capture(root, Math.min(2, Math.max(1.5, printScale(root, paper))), backgroundColor);
  const [pageW, pageH] = paperSizeMm(paper);
  const pdf = new jsPDF({ orientation: paper.orientation, unit: 'mm', format: [pageW, pageH], compress: true });
  const fit = Math.min((pageW - PAPER_MARGIN_MM * 2) / canvas.width, (pageH - PAPER_MARGIN_MM * 2) / canvas.height);
  const width = canvas.width * fit;
  const height = canvas.height * fit;
  // JPEG nhẹ hơn PNG hàng chục lần với ảnh nền / thẻ màu
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', (pageW - width) / 2, (pageH - height) / 2, width, height, undefined, 'FAST');
  downloadBlob(pdf.output('blob'), fileName);
}

// printWindow phải mở ngay trong sự kiện bấm (trước khi chờ) để trình duyệt không chặn cửa sổ bật lên
export async function printTree(root, printWindow, { backgroundColor, paper }) {
  const canvas = await capture(root, Math.min(2, printScale(root, paper)), backgroundColor);
  const url = URL.createObjectURL(await canvasToBlob(canvas, 'image/jpeg', 0.92));
  const [pageW, pageH] = paperSizeMm(paper);
  printWindow.document.open();
  printWindow.document.write(`<!doctype html><html><head><title>Cây gia phả</title><style>@page{size:${pageW}mm ${pageH}mm;margin:${PAPER_MARGIN_MM}mm}html,body{margin:0;width:100%;height:100%}img{width:100%;height:100%;object-fit:contain;display:block}</style></head><body><img src="${url}"></body></html>`);
  printWindow.document.close();
  const image = printWindow.document.querySelector('img');
  const doPrint = () => { printWindow.focus(); printWindow.print(); };
  if (image.complete) doPrint(); else image.onload = doPrint;
}
