// Xuất dữ liệu tài chính: Excel (.xlsx) và PDF / in từ mẫu văn bản HTML (components/finance/FinanceDocuments).
import * as XLSX from 'xlsx';
import { categoryName, formatDate, paymentLabel, TX_STATUS_META, TX_TYPE, PLEDGE_STATUS_META } from './financeUtils';

// ── Excel ────────────────────────────────────────────────────────────────
const slug = text => String(text || 'bao-cao')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

/** Ghi 1 sheet có phần đầu (tên dòng họ, tiêu đề, ghi chú kỳ) rồi tới bảng dữ liệu. */
function writeSheet(workbook, sheetName, { treeName, title, subtitle, headers, rows, footer = [], widths }) {
  const aoa = [
    [treeName ? `Dòng họ: ${treeName}` : ''],
    [title],
    ...(subtitle ? [[subtitle]] : []),
    [],
    headers,
    ...rows,
    ...(footer.length ? [[], ...footer] : []),
  ];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = (widths || headers.map(() => 18)).map(wch => ({ wch }));
  sheet['!merges'] = [{ s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } }];
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName.slice(0, 31));
}

const save = (workbook, fileName) => XLSX.writeFile(workbook, `${slug(fileName)}.xlsx`);
const partyOf = row => row.memberName || row.partyName || row.counterpartyName || '';

export function exportTransactionsExcel({ type, rows, treeName, categories, subtitle }) {
  const workbook = XLSX.utils.book_new();
  const income = type === TX_TYPE.INCOME;
  writeSheet(workbook, income ? 'Phiếu thu' : 'Phiếu chi', {
    treeName,
    title: income ? 'DANH SÁCH PHIẾU THU' : 'DANH SÁCH PHIẾU CHI',
    subtitle,
    headers: ['STT', 'Mã phiếu', 'Ngày', 'Ngày âm', 'Quỹ', income ? 'Nguồn thu' : 'Mục đích chi', income ? 'Người nộp' : 'Người nhận', 'Diễn giải', 'Hình thức', 'Số tiền (đ)', 'Trạng thái', 'Người lập', 'Người duyệt'],
    rows: rows.map((row, index) => [
      index + 1, row.code, formatDate(row.transactionDate), row.lunarDate || '', row.fundName, categoryName(categories, row.category),
      partyOf(row), row.description || '', paymentLabel(row.paymentMethod), row.amount, TX_STATUS_META[row.status]?.label || '',
      row.createdByName || '', row.approvedByName || '',
    ]),
    footer: [['', '', '', '', '', '', '', '', 'Tổng hoàn tất', rows.filter(row => row.status === 2).reduce((sum, row) => sum + row.amount, 0)]],
    widths: [5, 14, 11, 11, 20, 22, 24, 36, 12, 14, 11, 18, 18],
  });
  save(workbook, income ? 'phieu-thu' : 'phieu-chi');
}

export function exportLedgerExcel({ ledger, treeName, categories, subtitle }) {
  const workbook = XLSX.utils.book_new();
  writeSheet(workbook, 'Sổ quỹ', {
    treeName,
    title: 'SỔ QUỸ TIỀN MẶT VÀ TIỀN GỬI',
    subtitle,
    headers: ['STT', 'Ngày', 'Ngày âm', 'Số phiếu', 'Quỹ', 'Diễn giải', 'Đối tượng', 'Danh mục', 'Thu (đ)', 'Chi (đ)', 'Tồn (đ)'],
    rows: [
      ['', '', '', '', '', 'Tồn đầu kỳ', '', '', '', '', ledger.openingBalance],
      ...ledger.rows.map((row, index) => [
        index + 1, formatDate(row.transactionDate), row.lunarDate || '', row.code, row.fundName, row.description || '', row.partyName || '',
        categoryName(categories, row.category), row.type === TX_TYPE.INCOME ? row.amount : '', row.type === TX_TYPE.EXPENSE ? row.amount : '', row.runningBalance,
      ]),
      ['', '', '', '', '', 'Cộng phát sinh trong kỳ', '', '', ledger.totalIncome, ledger.totalExpense, ''],
      ['', '', '', '', '', 'Tồn cuối kỳ', '', '', '', '', ledger.closingBalance],
    ],
    widths: [5, 11, 11, 14, 20, 36, 24, 22, 14, 14, 14],
  });
  save(workbook, 'so-quy');
}

export function exportHonorBoardExcel({ board, treeName, subtitle }) {
  const workbook = XLSX.utils.book_new();
  writeSheet(workbook, 'Bảng vàng', {
    treeName,
    title: 'BẢNG VÀNG CÔNG ĐỨC',
    subtitle,
    headers: ['STT', 'Họ và tên', 'Đời', 'Chi / nhánh', 'Số lần', 'Số tiền (đ)'],
    rows: board.donors.map((row, index) => [index + 1, row.name, row.generation ?? '', row.isGuest ? 'Khách công đức' : row.branchName || '', row.count, row.total]),
    footer: [['', 'Tổng cộng', '', '', '', board.total]],
    widths: [5, 30, 6, 30, 8, 16],
  });
  writeSheet(workbook, 'Theo chi', {
    treeName,
    title: 'TỔNG HỢP CÔNG ĐỨC THEO CHI',
    subtitle,
    headers: ['STT', 'Chi / nhánh', 'Số người', 'Số tiền (đ)'],
    rows: board.branches.map((row, index) => [index + 1, row.name, row.donorCount, row.total]),
    widths: [5, 34, 10, 16],
  });
  save(workbook, 'bang-vang-cong-duc');
}

export function exportSummaryExcel({ summary, treeName, categories, subtitle }) {
  const workbook = XLSX.utils.book_new();
  writeSheet(workbook, 'Tổng hợp', {
    treeName,
    title: 'BÁO CÁO TỔNG HỢP THU CHI',
    subtitle,
    headers: ['STT', 'Quỹ', 'Tồn đầu kỳ (đ)', 'Thu (đ)', 'Chi (đ)', 'Tồn cuối kỳ (đ)'],
    rows: [
      ...summary.funds.map((row, index) => [index + 1, row.fundName, row.opening, row.income, row.expense, row.closing]),
      ['', 'Tổng cộng', summary.totals.opening, summary.totals.income, summary.totals.expense, summary.totals.closing],
    ],
    widths: [5, 30, 16, 16, 16, 16],
  });
  const categoryRows = list => list.map((row, index) => [index + 1, categoryName(categories, row.category), row.count, row.amount]);
  writeSheet(workbook, 'Theo danh mục', {
    treeName,
    title: 'CƠ CẤU THU CHI THEO DANH MỤC',
    subtitle,
    headers: ['STT', 'Danh mục', 'Số phiếu', 'Số tiền (đ)'],
    rows: [['', 'I. CÁC KHOẢN THU', '', ''], ...categoryRows(summary.incomeByCategory), ['', 'II. CÁC KHOẢN CHI', '', ''], ...categoryRows(summary.expenseByCategory)],
    widths: [5, 34, 10, 16],
  });
  writeSheet(workbook, 'Theo quý', {
    treeName,
    title: 'THU CHI THEO QUÝ',
    subtitle,
    headers: ['Năm', 'Quý', 'Thu (đ)', 'Chi (đ)', 'Chênh lệch (đ)'],
    rows: summary.byQuarter.map(row => [row.year, `Quý ${row.quarter}`, row.income, row.expense, row.income - row.expense]),
    widths: [8, 8, 16, 16, 16],
  });
  save(workbook, 'bao-cao-tong-hop-thu-chi');
}

export function exportPledgesExcel({ campaign, pledges, treeName }) {
  const workbook = XLSX.utils.book_new();
  writeSheet(workbook, 'Bảng kê đóng góp', {
    treeName,
    title: `BẢNG KÊ ĐÓNG GÓP · ${campaign.name.toUpperCase()}`,
    subtitle: `Từ ${formatDate(campaign.startDate)}${campaign.endDate ? ` đến ${formatDate(campaign.endDate)}` : ''} · Quỹ ${campaign.fundName}`,
    headers: ['STT', 'Họ và tên', 'Đời', 'Phải nộp (đ)', 'Đã nộp (đ)', 'Còn thiếu (đ)', 'Trạng thái', 'Ghi chú'],
    rows: pledges.map((row, index) => [
      index + 1, row.memberName, row.generationLevel, row.expectedAmount, row.paidAmount,
      row.status === 3 ? 0 : Math.max(0, row.expectedAmount - row.paidAmount), PLEDGE_STATUS_META[row.status]?.label || '', row.note || '',
    ]),
    footer: [['', 'Tổng cộng', '', pledges.filter(row => row.status !== 3).reduce((s, row) => s + row.expectedAmount, 0), pledges.reduce((s, row) => s + row.paidAmount, 0)]],
    widths: [5, 30, 6, 14, 14, 14, 14, 30],
  });
  save(workbook, `bang-ke-${campaign.name}`);
}

// ── PDF / In từ mẫu HTML ─────────────────────────────────────────────────
const A4 = { portrait: [210, 297], landscape: [297, 210] };
const MARGIN_MM = 10;

/**
 * Chụp phần tử mẫu văn bản (đã render ngoài màn hình với bề rộng cố định) thành PDF A4 nhiều trang.
 * Ngắt trang ở ranh giới dòng bảng / khối có data-keep để không cắt đôi một dòng.
 */
export async function exportElementToPdf(element, { fileName, orientation = 'portrait' }) {
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  if (document.fonts?.ready) await document.fonts.ready;
  const scale = 2;
  const canvas = await html2canvas(element, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const [pageW, pageH] = A4[orientation];
  const contentW = pageW - MARGIN_MM * 2;
  const contentH = pageH - MARGIN_MM * 2;
  const pxPerMm = canvas.width / contentW;
  const pageHeightPx = Math.floor(contentH * pxPerMm);

  // Vị trí đáy các dòng (px canvas) để chọn điểm ngắt trang.
  const rootTop = element.getBoundingClientRect().top;
  const breaks = [...element.querySelectorAll('tr, [data-keep]')]
    .map(node => Math.round((node.getBoundingClientRect().bottom - rootTop) * scale))
    .sort((a, b) => a - b);

  const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
  let offset = 0;
  let first = true;
  while (offset < canvas.height - 2) {
    let end = Math.min(offset + pageHeightPx, canvas.height);
    if (end < canvas.height) {
      const candidate = breaks.filter(value => value > offset + pageHeightPx * 0.5 && value <= end).pop();
      if (candidate) end = candidate;
    }
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = end - offset;
    const context = slice.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, slice.width, slice.height);
    context.drawImage(canvas, 0, offset, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (!first) pdf.addPage('a4', orientation);
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, MARGIN_MM, contentW, slice.height / pxPerMm);
    first = false;
    offset = end;
  }
  pdf.save(`${slug(fileName)}.pdf`);
}

/** Mở cửa sổ in với mẫu văn bản (dùng lại toàn bộ CSS của trang). */
export function printElement(element, { title, orientation = 'portrait' }) {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return false;
  const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map(node => node.outerHTML).join('\n');
  win.document.open();
  win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${title || 'In'}</title>${styles}
    <style>@page { size: A4 ${orientation}; margin: 10mm; } html, body { background: #fff !important; margin: 0; } .fin-doc { box-shadow: none !important; margin: 0 auto !important; }</style>
    </head><body>${element.outerHTML}</body></html>`);
  win.document.close();
  const run = () => { win.focus(); win.print(); };
  if (win.document.readyState === 'complete') setTimeout(run, 400);
  else win.addEventListener('load', () => setTimeout(run, 300));
  return true;
}
