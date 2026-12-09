// Mẫu văn bản tài chính để in / xuất PDF, bố cục theo mẫu hành chính thông dụng
// (phiếu thu 01-TT, phiếu chi 02-TT, sổ quỹ S07, bảng kê, báo cáo) điều chỉnh cho dòng họ.
// Màu in cố định đen trắng (không theo theme) để bản in luôn rõ.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  amountInWords, categoryName, formatDate, formatMoney, lunarTextOf, paymentLabel, PLEDGE_STATUS_META, toDateValue, TX_TYPE,
} from '../../utils/financeUtils';
import { exportElementToPdf, printElement } from '../../utils/financeExport';

const money = value => formatMoney(value, false);

function dateLine(value) {
  const date = value ? new Date(value) : new Date();
  const lunar = lunarTextOf(toDateValue(date));
  return `Ngày ${String(date.getDate()).padStart(2, '0')} tháng ${String(date.getMonth() + 1).padStart(2, '0')} năm ${date.getFullYear()}${lunar ? ` (âm lịch ${lunar})` : ''}`;
}

/** Đầu văn bản: tên dòng họ bên trái, quốc hiệu bên phải (báo cáo) hoặc số phiếu (phiếu). */
function DocHead({ treeName, right }) {
  return (
    <div className="fin-doc__head" data-keep>
      <div className="fin-doc__org">
        <strong>DÒNG HỌ {String(treeName || '').toUpperCase()}</strong>
        <span>BAN QUẢN LÝ QUỸ DÒNG HỌ</span>
      </div>
      <div className="fin-doc__nation">
        {right || <>
          <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>
          <span className="fin-doc__motto">Độc lập - Tự do - Hạnh phúc</span>
        </>}
      </div>
    </div>
  );
}

function Signatures({ items, date }) {
  return (
    <div className="fin-doc__sign" data-keep>
      {date && <div className="fin-doc__sign-date"><em>{date}</em></div>}
      <div className="fin-doc__sign-row" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        {items.map(item => (
          <div key={item.title} className="fin-doc__sign-cell">
            <strong>{item.title}</strong>
            <em>(Ký, ghi rõ họ tên)</em>
            <span className="fin-doc__sign-name">{item.name || ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phiếu thu / phiếu chi. */
export function VoucherDocument({ tx, treeName, categories, attachmentCount = 0 }) {
  const income = tx.type === TX_TYPE.INCOME;
  const party = tx.memberName || tx.counterpartyName || '';
  const links = [tx.campaignName && `Đợt thu: ${tx.campaignName}`, tx.familyEventTitle && `Sự kiện: ${tx.familyEventTitle}`,
    tx.ancestralHallName && `Nhà thờ họ: ${tx.ancestralHallName}`, tx.deceasedName && `Mộ phần: ${tx.deceasedName}`].filter(Boolean);
  return (
    <div className="fin-doc fin-doc--voucher">
      <DocHead treeName={treeName} right={<>
        <strong>Mẫu số {income ? '01-TT' : '02-TT'}</strong>
        <span>Số: <b>{tx.code}</b></span>
        <span>Quỹ: {tx.fundName}</span>
      </>} />
      <h1 className="fin-doc__title">{income ? 'PHIẾU THU' : 'PHIẾU CHI'}</h1>
      <p className="fin-doc__center"><em>{dateLine(tx.transactionDate)}</em></p>
      {tx.isAdjustment && <p className="fin-doc__center"><b>(Phiếu điều chỉnh cho phiếu {tx.adjustsCode})</b></p>}
      <div className="fin-doc__lines">
        <p>Họ và tên người {income ? 'nộp' : 'nhận'} tiền: <b>{party}</b></p>
        <p>Địa chỉ: {tx.counterpartyAddress || '..............................................................'}</p>
        <p>{income ? 'Lý do nộp' : 'Lý do chi'}: {categoryName(categories, tx.category)}{tx.description ? ` — ${tx.description}` : ''}</p>
        {links.length > 0 && <p>Liên quan: {links.join(' · ')}</p>}
        <p>Số tiền: <b>{formatMoney(tx.amount)}</b> &nbsp; Hình thức: {paymentLabel(tx.paymentMethod)}</p>
        <p>(Viết bằng chữ): <b><em>{amountInWords(tx.amount)}</em></b></p>
        <p>Kèm theo: {attachmentCount || '.....'} chứng từ gốc.</p>
      </div>
      <Signatures
        date={dateLine(tx.transactionDate)}
        items={income
          ? [{ title: 'Trưởng họ' }, { title: 'Thủ quỹ' }, { title: 'Người lập phiếu', name: tx.createdByName }, { title: 'Người nộp tiền', name: tx.memberName || tx.counterpartyName }]
          : [{ title: 'Trưởng họ' }, { title: 'Người duyệt', name: tx.approvedByName }, { title: 'Thủ quỹ' }, { title: 'Người lập phiếu', name: tx.createdByName }, { title: 'Người nhận tiền', name: tx.memberName || tx.counterpartyName }]}
      />
      <p className="fin-doc__note">Đã nhận đủ số tiền (viết bằng chữ): ...........................................................................................</p>
    </div>
  );
}

/** Sổ quỹ chi tiết (mẫu sổ quỹ tiền mặt). */
export function LedgerDocument({ ledger, treeName, categories, periodText, fundText }) {
  return (
    <div className="fin-doc fin-doc--wide">
      <DocHead treeName={treeName} />
      <h1 className="fin-doc__title">SỔ QUỸ</h1>
      <p className="fin-doc__center"><em>{fundText} · {periodText}</em></p>
      <table className="fin-doc__table">
        <thead>
          <tr><th>STT</th><th>Ngày</th><th>Số phiếu</th><th>Diễn giải</th><th>Đối tượng</th><th>Thu</th><th>Chi</th><th>Tồn</th></tr>
        </thead>
        <tbody>
          <tr className="is-strong"><td /><td /><td /><td>Tồn đầu kỳ</td><td /><td /><td /><td className="num">{money(ledger.openingBalance)}</td></tr>
          {ledger.rows.map((row, index) => (
            <tr key={row.id}>
              <td className="center">{index + 1}</td>
              <td>{formatDate(row.transactionDate)}{row.lunarDate && <small><br />ÂL {row.lunarDate}</small>}</td>
              <td>{row.code}</td>
              <td>{categoryName(categories, row.category)}{row.description ? ` — ${row.description}` : ''}</td>
              <td>{row.partyName || ''}</td>
              <td className="num">{row.type === TX_TYPE.INCOME ? money(row.amount) : ''}</td>
              <td className="num">{row.type === TX_TYPE.EXPENSE ? money(row.amount) : ''}</td>
              <td className="num">{money(row.runningBalance)}</td>
            </tr>
          ))}
          <tr className="is-strong"><td /><td /><td /><td>Cộng phát sinh</td><td /><td className="num">{money(ledger.totalIncome)}</td><td className="num">{money(ledger.totalExpense)}</td><td /></tr>
          <tr className="is-strong"><td /><td /><td /><td>Tồn cuối kỳ</td><td /><td /><td /><td className="num">{money(ledger.closingBalance)}</td></tr>
        </tbody>
      </table>
      <Signatures date={dateLine()} items={[{ title: 'Người ghi sổ' }, { title: 'Thủ quỹ' }, { title: 'Trưởng họ' }]} />
    </div>
  );
}

/** Bảng vàng công đức. */
export function HonorBoardDocument({ board, treeName, subtitle, byBranch }) {
  return (
    <div className="fin-doc">
      <DocHead treeName={treeName} />
      <h1 className="fin-doc__title">BẢNG VÀNG CÔNG ĐỨC</h1>
      <p className="fin-doc__center"><em>{subtitle}</em></p>
      <p className="fin-doc__center">Ban quản lý quỹ trân trọng ghi nhận tấm lòng của con cháu và quý khách thập phương.</p>
      {byBranch ? (
        <table className="fin-doc__table">
          <thead><tr><th>STT</th><th>Chi / nhánh</th><th>Số người</th><th>Số tiền (đ)</th></tr></thead>
          <tbody>
            {board.branches.map((row, index) => (
              <tr key={row.key}><td className="center">{index + 1}</td><td>{row.name}</td><td className="center">{row.donorCount}</td><td className="num">{money(row.total)}</td></tr>
            ))}
            <tr className="is-strong"><td /><td>Tổng cộng</td><td className="center">{board.donors.length}</td><td className="num">{money(board.total)}</td></tr>
          </tbody>
        </table>
      ) : (
        <table className="fin-doc__table">
          <thead><tr><th>STT</th><th>Họ và tên</th><th>Đời</th><th>Chi / nhánh</th><th>Số tiền (đ)</th></tr></thead>
          <tbody>
            {board.donors.map((row, index) => (
              <tr key={`${row.memberId || row.name}-${index}`}>
                <td className="center">{index + 1}</td><td>{row.name}</td><td className="center">{row.generation ?? ''}</td>
                <td>{row.isGuest ? 'Khách công đức' : row.branchName || ''}</td><td className="num">{money(row.total)}</td>
              </tr>
            ))}
            <tr className="is-strong"><td /><td>Tổng cộng</td><td /><td /><td className="num">{money(board.total)}</td></tr>
          </tbody>
        </table>
      )}
      <p className="fin-doc__words">Bằng chữ: <em>{amountInWords(board.total)}</em></p>
      <Signatures date={dateLine()} items={[{ title: 'Thủ quỹ' }, { title: 'Trưởng họ' }]} />
    </div>
  );
}

/** Báo cáo tổng hợp thu chi. */
export function SummaryDocument({ summary, treeName, categories, periodText }) {
  return (
    <div className="fin-doc">
      <DocHead treeName={treeName} />
      <h1 className="fin-doc__title">BÁO CÁO TỔNG HỢP THU CHI</h1>
      <p className="fin-doc__center"><em>{periodText}</em></p>
      <h2 className="fin-doc__h2">I. Tình hình các quỹ</h2>
      <table className="fin-doc__table">
        <thead><tr><th>STT</th><th>Quỹ</th><th>Tồn đầu kỳ</th><th>Thu</th><th>Chi</th><th>Tồn cuối kỳ</th></tr></thead>
        <tbody>
          {summary.funds.map((row, index) => (
            <tr key={row.fundId}><td className="center">{index + 1}</td><td>{row.fundName}</td><td className="num">{money(row.opening)}</td><td className="num">{money(row.income)}</td><td className="num">{money(row.expense)}</td><td className="num">{money(row.closing)}</td></tr>
          ))}
          <tr className="is-strong"><td /><td>Tổng cộng</td><td className="num">{money(summary.totals.opening)}</td><td className="num">{money(summary.totals.income)}</td><td className="num">{money(summary.totals.expense)}</td><td className="num">{money(summary.totals.closing)}</td></tr>
        </tbody>
      </table>
      {[['II. Các khoản thu', summary.incomeByCategory, summary.totals.income], ['III. Các khoản chi', summary.expenseByCategory, summary.totals.expense]].map(([title, list, total]) => (
        <div key={title}>
          <h2 className="fin-doc__h2">{title}</h2>
          <table className="fin-doc__table">
            <thead><tr><th>STT</th><th>Danh mục</th><th>Số phiếu</th><th>Số tiền (đ)</th><th>Tỷ trọng</th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={5} className="center">Không phát sinh</td></tr>}
              {list.map((row, index) => (
                <tr key={row.category}><td className="center">{index + 1}</td><td>{categoryName(categories, row.category)}</td><td className="center">{row.count}</td><td className="num">{money(row.amount)}</td><td className="center">{total ? `${((row.amount / total) * 100).toFixed(1)}%` : ''}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p className="fin-doc__words" data-keep>Tồn quỹ cuối kỳ: <b>{formatMoney(summary.totals.closing)}</b> (<em>{amountInWords(summary.totals.closing)}</em>{summary.totals.closing < 0 ? ', số âm' : ''}).</p>
      <Signatures date={dateLine()} items={[{ title: 'Người lập báo cáo' }, { title: 'Thủ quỹ' }, { title: 'Trưởng họ' }]} />
    </div>
  );
}

/** Bảng kê đóng góp của một đợt thu. */
export function PledgeListDocument({ campaign, pledges, treeName }) {
  const expected = pledges.filter(row => row.status !== 3).reduce((sum, row) => sum + row.expectedAmount, 0);
  const paid = pledges.reduce((sum, row) => sum + row.paidAmount, 0);
  return (
    <div className="fin-doc">
      <DocHead treeName={treeName} />
      <h1 className="fin-doc__title">BẢNG KÊ ĐÓNG GÓP</h1>
      <p className="fin-doc__center"><b>{campaign.name}</b></p>
      <p className="fin-doc__center"><em>Từ {formatDate(campaign.startDate)}{campaign.endDate ? ` đến ${formatDate(campaign.endDate)}` : ''} · Quỹ thụ hưởng: {campaign.fundName}{campaign.amountPerUnit ? ` · Định mức ${formatMoney(campaign.amountPerUnit)}` : ''}</em></p>
      <table className="fin-doc__table">
        <thead><tr><th>STT</th><th>Họ và tên</th><th>Đời</th><th>Phải nộp</th><th>Đã nộp</th><th>Trạng thái</th><th>Ghi chú</th></tr></thead>
        <tbody>
          {pledges.map((row, index) => (
            <tr key={row.id}>
              <td className="center">{index + 1}</td><td>{row.memberName}</td><td className="center">{row.generationLevel}</td>
              <td className="num">{money(row.expectedAmount)}</td><td className="num">{money(row.paidAmount)}</td>
              <td>{PLEDGE_STATUS_META[row.status]?.label}</td><td>{row.note || ''}</td>
            </tr>
          ))}
          <tr className="is-strong"><td /><td>Tổng cộng</td><td /><td className="num">{money(expected)}</td><td className="num">{money(paid)}</td><td /><td /></tr>
        </tbody>
      </table>
      <Signatures date={dateLine()} items={[{ title: 'Người lập bảng' }, { title: 'Thủ quỹ' }, { title: 'Trưởng họ' }]} />
    </div>
  );
}

/**
 * Render mẫu văn bản ngoài màn hình rồi xuất PDF hoặc mở cửa sổ in.
 * job: { node, action: 'pdf' | 'print', fileName, title, orientation }
 */
export function DocumentExporter({ job, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!job) return undefined;
    let cancelled = false;
    const run = async () => {
      // Chờ 2 khung hình để trình duyệt dựng xong bố cục.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (cancelled || !ref.current) return;
      const element = ref.current.firstElementChild;
      try {
        if (job.action === 'print') {
          if (!printElement(element, { title: job.title, orientation: job.orientation })) throw new Error('Trình duyệt chặn cửa sổ in. Hãy cho phép mở cửa sổ bật lên.');
        } else {
          await exportElementToPdf(element, { fileName: job.fileName, orientation: job.orientation });
        }
        onDone?.(null);
      } catch (error) {
        onDone?.(error);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [job, onDone]);

  if (!job) return null;
  return createPortal(
    <div ref={ref} className={`fin-doc-stage fin-doc-stage--${job.orientation || 'portrait'}`} aria-hidden="true">{job.node}</div>,
    document.body,
  );
}
