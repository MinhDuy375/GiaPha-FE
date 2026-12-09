import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import useFinanceLookups from '../../hooks/useFinanceLookups';
import useDocumentExport from '../../hooks/useDocumentExport';
import { Alert, Badge, Button, DataTable, DatePicker, EmptyState, Icon, PageHeader, Select, Spinner, Tabs, TextField, useFeedback } from '../../components/ui';
import { ExportButtons, ReasonModal, StatCard } from '../../components/finance/FinanceShared';
import { DocumentExporter, HonorBoardDocument, LedgerDocument, SummaryDocument } from '../../components/finance/FinanceDocuments';
import { categoryName, errorMessage, formatDate, formatDateTime, formatMoney, formatMoneyShort, todayValue, TX_TYPE } from '../../utils/financeUtils';
import { exportHonorBoardExcel, exportLedgerExcel, exportSummaryExcel } from '../../utils/financeExport';
import '../../styles/finance.css';

// Bảng màu phân loại cố định (đã kiểm tra tương phản / mù màu). Màu theo danh mục, không theo thứ hạng.
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const OTHER_COLOR = '#9a9a9a';
const INCOME_COLOR = SERIES[0];
const EXPENSE_COLOR = SERIES[1];

const yearOptions = years => [{ value: '', label: 'Toàn bộ thời gian' }, ...years.map(year => ({ value: String(year), label: `Năm ${year}` }))];
const yearRange = year => (year ? { from: `${year}-01-01`, to: `${year}-12-31` } : {});
const periodLabel = (from, to) => (from || to ? `Từ ${from ? formatDate(from) : 'đầu'} đến ${to ? formatDate(to) : 'nay'}` : 'Toàn bộ thời gian');

// ── Biểu đồ ───────────────────────────────────────────────────────────────
/** Cột ghép thu / chi theo quý (hoặc gộp theo năm khi nhiều năm). */
function PeriodBars({ rows }) {
  const [hover, setHover] = useState(null);
  if (!rows.length) return <p className="ui-muted">Chưa có phát sinh.</p>;
  const max = Math.max(...rows.flatMap(row => [row.income, row.expense]), 1);
  const height = 200;
  const groupWidth = 56;
  const barWidth = 18;
  const width = Math.max(rows.length * groupWidth + 48, 320);
  const scale = value => (value / max) * (height - 24);
  const ticks = [0, 0.5, 1].map(ratio => ratio * max);
  return (
    <div className="fin-chart">
      <div className="fin-chart__legend">
        <span><i style={{ background: INCOME_COLOR }} />Thu</span>
        <span><i style={{ background: EXPENSE_COLOR }} />Chi</span>
      </div>
      <div className="fin-chart__scroll">
        <svg width={width} height={height + 36} role="img" aria-label="Biểu đồ thu chi theo kỳ">
          {ticks.map(tick => (
            <g key={tick}>
              <line x1={44} x2={width} y1={height - scale(tick)} y2={height - scale(tick)} className="fin-chart__grid" />
              <text x={40} y={height - scale(tick) + 4} textAnchor="end" className="fin-chart__axis">{formatMoneyShort(tick)}</text>
            </g>
          ))}
          {rows.map((row, index) => {
            const x = 52 + index * groupWidth;
            const bars = [{ key: 'income', value: row.income, color: INCOME_COLOR, dx: 0 }, { key: 'expense', value: row.expense, color: EXPENSE_COLOR, dx: barWidth + 2 }];
            return (
              <g key={row.label} onMouseEnter={() => setHover({ row, x })} onMouseLeave={() => setHover(null)}>
                <rect x={x - 4} y={0} width={groupWidth - 8} height={height} fill="transparent" />
                {bars.map(bar => {
                  const h = Math.max(bar.value > 0 ? 2 : 0, scale(bar.value));
                  return <path key={bar.key} d={roundedTop(x + bar.dx, height - h, barWidth, h)} fill={bar.color} opacity={hover && hover.row !== row ? 0.45 : 1} />;
                })}
                <text x={x + barWidth} y={height + 16} textAnchor="middle" className="fin-chart__axis">{row.label}</text>
              </g>
            );
          })}
          <line x1={44} x2={width} y1={height} y2={height} className="fin-chart__baseline" />
        </svg>
        {hover && (
          <div className="fin-chart__tip" style={{ left: Math.min(hover.x + 40, width - 150) }}>
            <b>{hover.row.label}</b>
            <span><i style={{ background: INCOME_COLOR }} />Thu {formatMoney(hover.row.income)}</span>
            <span><i style={{ background: EXPENSE_COLOR }} />Chi {formatMoney(hover.row.expense)}</span>
            <span>Chênh lệch {formatMoney(hover.row.income - hover.row.expense)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// Cột bo 4px ở đầu, đáy vuông bám trục.
function roundedTop(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** Vành khuyên cơ cấu theo danh mục, kèm chú thích có số tiền và tỷ trọng. */
function CategoryDonut({ items, categories, emptyText }) {
  const [hover, setHover] = useState(null);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  if (!total) return <p className="ui-muted">{emptyText}</p>;
  // Màu theo vị trí danh mục trong danh sách gốc (cố định), quá 7 danh mục thì xám "Khác".
  const colorOf = category => {
    const index = categories.findIndex(item => item.value === category);
    return index >= 0 && index < SERIES.length ? SERIES[index] : OTHER_COLOR;
  };
  const R = 46;
  const r = 30;
  const positive = items.filter(item => item.amount > 0);
  const arcs = positive.map((item, index) => {
    const before = positive.slice(0, index).reduce((sum, other) => sum + other.amount, 0);
    const start = -Math.PI / 2 + (before / total) * Math.PI * 2;
    return { ...item, start, end: start + (item.amount / total) * Math.PI * 2, color: colorOf(item.category) };
  });
  const point = (radius, value) => [50 + radius * Math.cos(value), 50 + radius * Math.sin(value)];
  const arcPath = arc => {
    if (arcs.length === 1) return `M50 ${50 - R} A${R} ${R} 0 1 1 49.99 ${50 - R} Z M50 ${50 - r} A${r} ${r} 0 1 0 50.01 ${50 - r} Z`;
    const [x1, y1] = point(R, arc.start);
    const [x2, y2] = point(R, arc.end);
    const [x3, y3] = point(r, arc.end);
    const [x4, y4] = point(r, arc.start);
    const large = arc.end - arc.start > Math.PI ? 1 : 0;
    return `M${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 ${large} 0 ${x4} ${y4} Z`;
  };
  const focus = hover ? arcs.find(arc => arc.category === hover) : null;
  return (
    <div className="fin-donut">
      <svg viewBox="0 0 100 100" role="img" aria-label="Biểu đồ cơ cấu theo danh mục">
        {arcs.map(arc => (
          <path key={arc.category} d={arcPath(arc)} fill={arc.color} fillRule="evenodd" stroke="var(--color-surface)" strokeWidth="1"
            opacity={hover && hover !== arc.category ? 0.4 : 1}
            onMouseEnter={() => setHover(arc.category)} onMouseLeave={() => setHover(null)} />
        ))}
        <text x="50" y="48" textAnchor="middle" className="fin-donut__value">{formatMoneyShort(focus ? focus.amount : total)}</text>
        <text x="50" y="58" textAnchor="middle" className="fin-donut__label">{focus ? `${((focus.amount / total) * 100).toFixed(1)}%` : 'Tổng'}</text>
      </svg>
      <ul className="fin-donut__legend">
        {arcs.map(arc => (
          <li key={arc.category} className={hover === arc.category ? 'is-hover' : ''} onMouseEnter={() => setHover(arc.category)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: arc.color }} />
            <span>{categoryName(categories, arc.category)}</span>
            <strong>{formatMoney(arc.amount)}</strong>
            <small>{((arc.amount / total) * 100).toFixed(1)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Tab: Tổng hợp ─────────────────────────────────────────────────────────
function SummaryTab({ lookups, treeName, exporter }) {
  const [year, setYear] = useState('');
  const [granularity, setGranularity] = useState('quarter');
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [years, setYears] = useState([]);

  useEffect(() => {
    let alive = true;
    financeService.getSummary(yearRange(year))
      .then(data => { if (!alive) return; setSummary(data); setError(''); if (!year) setYears(data.years); })
      .catch(exception => alive && setError(errorMessage(exception, 'Không tải được báo cáo.')));
    return () => { alive = false; };
  }, [year]);

  const periodRows = useMemo(() => {
    if (!summary) return [];
    if (granularity === 'quarter') return summary.byQuarter.map(row => ({ ...row, label: `Q${row.quarter}/${String(row.year).slice(2)}` }));
    const byYear = new Map();
    summary.byQuarter.forEach(row => {
      const current = byYear.get(row.year) || { label: String(row.year), income: 0, expense: 0 };
      current.income += row.income; current.expense += row.expense;
      byYear.set(row.year, current);
    });
    return [...byYear.values()];
  }, [summary, granularity]);

  if (error) return <Alert variant="error">{error}</Alert>;
  if (!summary) return <div className="fin-center"><Spinner label="Đang tổng hợp..." /></div>;
  const { from, to } = yearRange(year);
  const periodText = year ? `Năm ${year}` : periodLabel(from, to);
  const categories = [...lookups.incomeCategories];
  const doc = <SummaryDocument summary={summary} treeName={treeName} categories={categories.concat(lookups.expenseCategories)} periodText={periodText} />;

  return (
    <div className="ui-stack">
      <div className="fin-filters__row">
        <Select size="sm" options={yearOptions(years)} value={year} onChange={value => setYear(value || '')} />
        <Tabs variant="pill" size="sm" value={granularity} onChange={setGranularity} items={[{ value: 'quarter', label: 'Theo quý' }, { value: 'year', label: 'Theo năm' }]} />
        <ExportButtons busy={exporter.busy}
          onExcel={() => exportSummaryExcel({ summary, treeName, categories: lookups.incomeCategories.concat(lookups.expenseCategories), subtitle: periodText })}
          onPdf={() => exporter.run(doc, { action: 'pdf', fileName: `bao-cao-thu-chi-${year || 'tat-ca'}` })}
          onPrint={() => exporter.run(doc, { action: 'print', title: 'Báo cáo tổng hợp thu chi' })} />
      </div>
      <div className="fin-stats">
        <StatCard label="Tồn đầu kỳ" value={summary.totals.opening} />
        <StatCard label="Tổng thu" value={summary.totals.income} tone="income" />
        <StatCard label="Tổng chi" value={summary.totals.expense} tone="expense" />
        <StatCard label="Tồn cuối kỳ" value={summary.totals.closing} tone="balance" />
      </div>
      <section className="fin-panel">
        <h3 className="fin-section-title">Thu – chi {granularity === 'quarter' ? 'theo quý' : 'theo năm'}</h3>
        <PeriodBars rows={periodRows} />
      </section>
      <div className="fin-two-col">
        <section className="fin-panel">
          <h3 className="fin-section-title">Cơ cấu nguồn thu</h3>
          <CategoryDonut items={summary.incomeByCategory} categories={lookups.incomeCategories} emptyText="Chưa có khoản thu." />
        </section>
        <section className="fin-panel">
          <h3 className="fin-section-title">Cơ cấu khoản chi</h3>
          <CategoryDonut items={summary.expenseByCategory} categories={lookups.expenseCategories} emptyText="Chưa có khoản chi." />
        </section>
      </div>
      <section className="fin-panel">
        <h3 className="fin-section-title">Tình hình các quỹ</h3>
        <DataTable
          rowKey="fundId"
          data={summary.funds}
          columns={[
            { key: 'fundName', title: 'Quỹ', mobilePrimary: true, render: row => <span>{row.fundName}{!row.isActive && <small className="fin-sub">Tạm ngưng</small>}</span> },
            { key: 'opening', title: 'Tồn đầu kỳ', align: 'right', render: row => formatMoney(row.opening) },
            { key: 'income', title: 'Thu', align: 'right', render: row => <span className="fin-amount is-income">{formatMoney(row.income)}</span> },
            { key: 'expense', title: 'Chi', align: 'right', render: row => <span className="fin-amount is-expense">{formatMoney(row.expense)}</span> },
            { key: 'closing', title: 'Tồn cuối kỳ', align: 'right', render: row => <strong className={row.closing < 0 ? 'fin-negative' : ''}>{formatMoney(row.closing)}</strong> },
          ]}
          emptyTitle="Chưa có quỹ"
        />
      </section>
    </div>
  );
}

// ── Tab: Sổ quỹ ───────────────────────────────────────────────────────────
function LedgerTab({ lookups, treeName, exporter, initialFundId }) {
  const [filters, setFilters] = useState({ fundId: initialFundId || '', from: '', to: '', type: '', category: '', memberId: '' });
  // Kết quả gắn với bộ lọc đã tải; đang tải = kết quả chưa ứng với bộ lọc hiện tại.
  const [result, setResult] = useState(null);
  const ledger = result?.ledger ?? null;
  const loading = result?.filters !== filters;
  const error = result?.error || '';
  const update = (key, value) => setFilters(current => ({ ...current, [key]: value, ...(key === 'type' ? { category: '' } : {}) }));

  useEffect(() => {
    let alive = true;
    financeService.getLedger(filters)
      .then(data => { if (alive) setResult({ filters, ledger: data }); })
      .catch(exception => { if (alive) setResult({ filters, ledger: null, error: errorMessage(exception, 'Không tải được sổ quỹ.') }); });
    return () => { alive = false; };
  }, [filters]);

  const categories = useMemo(() => [...lookups.incomeCategories, ...lookups.expenseCategories], [lookups]);
  const categoryOf = row => categoryName(row.type === TX_TYPE.INCOME ? lookups.incomeCategories : lookups.expenseCategories, row.category);
  const categoryOptions = (filters.type === String(TX_TYPE.EXPENSE) ? lookups.expenseCategories : filters.type === String(TX_TYPE.INCOME) ? lookups.incomeCategories : categories)
    .filter((item, index, list) => list.findIndex(other => other.value === item.value) === index)
    .map(item => ({ value: item.value, label: item.name }));
  const fundText = filters.fundId ? `Quỹ ${lookups.funds.find(fund => fund.id === filters.fundId)?.name || ''}` : 'Tất cả các quỹ';
  const periodText = periodLabel(filters.from, filters.to);
  const doc = ledger && <LedgerDocument ledger={ledger} treeName={treeName} categories={categories} periodText={periodText} fundText={fundText} />;
  const filtered = Boolean(filters.type || filters.category || filters.memberId);

  return (
    <div className="ui-stack">
      <div className="fin-filters__row">
        <Select size="sm" clearable placeholder="Tất cả quỹ" options={lookups.funds.map(fund => ({ value: fund.id, label: fund.name }))} value={filters.fundId} onChange={value => update('fundId', value)} />
        <DatePicker size="sm" placeholder="Từ ngày" value={filters.from} onChange={value => update('from', value)} showLunar={false} />
        <DatePicker size="sm" placeholder="Đến ngày" value={filters.to} onChange={value => update('to', value)} showLunar={false} />
        <Select size="sm" clearable placeholder="Thu và chi" options={[{ value: String(TX_TYPE.INCOME), label: 'Chỉ thu' }, { value: String(TX_TYPE.EXPENSE), label: 'Chỉ chi' }]} value={filters.type} onChange={value => update('type', value)} />
        <Select size="sm" clearable placeholder="Mọi danh mục" options={categoryOptions} value={filters.category} onChange={value => update('category', value)} />
        <Select size="sm" clearable searchable placeholder="Mọi thành viên" options={lookups.members.map(member => ({ value: member.id, label: member.fullName, description: `Đời ${member.generationLevel}` }))} value={filters.memberId} onChange={value => update('memberId', value)} />
        <ExportButtons busy={exporter.busy} disabled={!ledger}
          onExcel={() => exportLedgerExcel({ ledger, treeName, categories, subtitle: `${fundText} · ${periodText}` })}
          onPdf={() => exporter.run(doc, { action: 'pdf', fileName: 'so-quy', orientation: 'landscape' })}
          onPrint={() => exporter.run(doc, { action: 'print', title: 'Sổ quỹ', orientation: 'landscape' })} />
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {ledger && (
        <div className="fin-stats">
          <StatCard label="Tồn đầu kỳ" value={ledger.openingBalance} />
          <StatCard label="Phát sinh thu" value={filtered ? ledger.filteredIncome : ledger.totalIncome} tone="income" />
          <StatCard label="Phát sinh chi" value={filtered ? ledger.filteredExpense : ledger.totalExpense} tone="expense" />
          <StatCard label="Tồn cuối kỳ" value={ledger.closingBalance} tone="balance" />
        </div>
      )}
      {filtered && <Alert variant="info" compact>Đang lọc theo loại / danh mục / thành viên: cột Tồn vẫn tính trên toàn bộ phát sinh của quỹ.</Alert>}
      <DataTable
        loading={loading}
        data={ledger?.rows || []}
        pageSize={30}
        showIndex
        columns={[
          { key: 'transactionDate', title: 'Ngày', render: row => <span>{formatDate(row.transactionDate)}{row.lunarDate && <small className="fin-sub">ÂL {row.lunarDate}</small>}</span> },
          { key: 'code', title: 'Số phiếu', mobilePrimary: true, render: row => <span className="fin-code">{row.code}{row.isAdjustment && <small className="fin-tag">ĐC</small>}</span> },
          { key: 'fundName', title: 'Quỹ', hideOnMobile: true },
          { key: 'description', title: 'Diễn giải', render: row => <span className="fin-ellipsis" title={row.description || ''}>{categoryOf(row)}{row.description ? ` — ${row.description}` : ''}</span> },
          { key: 'partyName', title: 'Đối tượng', hideOnMobile: true, render: row => row.partyName || '—' },
          { key: 'income', title: 'Thu', align: 'right', render: row => (row.type === TX_TYPE.INCOME ? <span className="fin-amount is-income">{formatMoney(row.amount)}</span> : '') },
          { key: 'expense', title: 'Chi', align: 'right', render: row => (row.type === TX_TYPE.EXPENSE ? <span className="fin-amount is-expense">{formatMoney(row.amount)}</span> : '') },
          { key: 'runningBalance', title: 'Tồn', align: 'right', render: row => <strong className={row.runningBalance < 0 ? 'fin-negative' : ''}>{formatMoney(row.runningBalance)}</strong> },
        ]}
        emptyTitle="Không có phát sinh"
        emptyDescription="Chỉ phiếu đã hoàn tất mới vào sổ quỹ."
      />
    </div>
  );
}

// ── Tab: Bảng vàng công đức ───────────────────────────────────────────────
function HonorTab({ lookups, treeName, exporter }) {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [campaignId, setCampaignId] = useState('');
  const [fundId, setFundId] = useState('');
  const [view, setView] = useState('donors');
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    financeService.getHonorBoard({ year, campaignId, fundId })
      .then(data => { if (alive) { setBoard(data); setError(''); } })
      .catch(exception => alive && setError(errorMessage(exception, 'Không tải được bảng vàng.')));
    return () => { alive = false; };
  }, [year, campaignId, fundId]);

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 8 }, (_, index) => current - index);
  }, []);
  const campaign = lookups.campaigns.find(item => item.id === campaignId);
  const subtitle = [campaign ? `Đợt ${campaign.name}` : null, year ? `Năm ${year}` : 'Mọi năm', fundId ? `Quỹ ${lookups.funds.find(fund => fund.id === fundId)?.name}` : null].filter(Boolean).join(' · ');
  const doc = board && <HonorBoardDocument board={board} treeName={treeName} subtitle={subtitle} byBranch={view === 'branches'} />;
  const top = board?.donors.slice(0, 3) || [];

  return (
    <div className="ui-stack">
      <div className="fin-filters__row">
        <Select size="sm" options={yearOptions(years)} value={year} onChange={value => setYear(value || '')} />
        <Select size="sm" clearable searchable placeholder="Mọi đợt thu" options={lookups.campaigns.map(item => ({ value: item.id, label: item.name }))} value={campaignId} onChange={setCampaignId} />
        <Select size="sm" clearable placeholder="Mọi quỹ" options={lookups.funds.map(fund => ({ value: fund.id, label: fund.name }))} value={fundId} onChange={setFundId} />
        <Tabs variant="pill" size="sm" value={view} onChange={setView} items={[{ value: 'donors', label: 'Theo người' }, { value: 'branches', label: 'Theo chi' }]} />
        <ExportButtons busy={exporter.busy} disabled={!board?.donors.length}
          onExcel={() => exportHonorBoardExcel({ board, treeName, subtitle })}
          onPdf={() => exporter.run(doc, { action: 'pdf', fileName: `bang-vang-cong-duc-${year || 'tat-ca'}` })}
          onPrint={() => exporter.run(doc, { action: 'print', title: 'Bảng vàng công đức' })} />
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {!board ? <div className="fin-center"><Spinner /></div> : board.donors.length === 0 ? (
        <EmptyState icon={<Icon name="star" size={32} />} title="Chưa có đóng góp" description="Các phiếu thu hoàn tất sẽ được tổng hợp tại đây để vinh danh." />
      ) : (
        <>
          <div className="fin-honor-banner">
            <span>Tổng công đức · {subtitle}</span>
            <strong>{formatMoney(board.total)}</strong>
            <em>{board.donors.length} người / gia đình đóng góp</em>
          </div>
          {view === 'donors' ? (
            <>
              <div className="fin-podium">
                {top.map((donor, index) => (
                  <div key={`${donor.memberId || donor.name}`} className={`fin-podium__item is-rank-${index + 1}`}>
                    <span className="fin-podium__rank">{index + 1}</span>
                    <strong>{donor.name}</strong>
                    <small>{donor.isGuest ? 'Khách công đức' : `${donor.generation ? `Đời ${donor.generation} · ` : ''}${donor.branchName || ''}`}</small>
                    <b>{formatMoney(donor.total)}</b>
                  </div>
                ))}
              </div>
              <DataTable
                data={board.donors}
                rowKey={(row, index) => `${row.memberId || row.name}-${index}`}
                pageSize={30}
                columns={[
                  { key: 'name', title: 'Họ và tên', mobilePrimary: true, render: row => <span><strong>{row.name}</strong>{row.isGuest && <Badge size="sm" color="gold" style={{ marginLeft: 6 }}>Khách</Badge>}</span> },
                  { key: 'generation', title: 'Đời', align: 'center', render: row => row.generation ?? '—' },
                  { key: 'branchName', title: 'Chi / nhánh', hideOnMobile: true, render: row => (row.isGuest ? (row.address || '—') : row.branchName || '—') },
                  { key: 'count', title: 'Số lần', align: 'center' },
                  { key: 'total', title: 'Số tiền', align: 'right', render: row => <strong className="fin-amount is-income">{formatMoney(row.total)}</strong> },
                ]}
              />
            </>
          ) : (
            <DataTable
              data={board.branches}
              rowKey="key"
              columns={[
                { key: 'name', title: 'Chi / nhánh', mobilePrimary: true, render: row => <strong>{row.name}</strong> },
                { key: 'donorCount', title: 'Số người', align: 'center' },
                { key: 'share', title: 'Tỷ trọng', render: row => <div className="fin-share"><span style={{ width: `${(row.total / board.total) * 100}%` }} /><small>{((row.total / board.total) * 100).toFixed(1)}%</small></div> },
                { key: 'total', title: 'Số tiền', align: 'right', render: row => <strong className="fin-amount is-income">{formatMoney(row.total)}</strong> },
              ]}
            />
          )}
        </>
      )}
    </div>
  );
}

// ── Tab: Khóa sổ ──────────────────────────────────────────────────────────
function PeriodsTab({ onChanged }) {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canClose = hasPermission('finance_period.close');
  const canReopen = hasPermission('finance_period.reopen');
  const [data, setData] = useState(null);
  const [closeDate, setCloseDate] = useState(() => `${new Date().getFullYear() - 1}-12-31`);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [reopening, setReopening] = useState(null);

  const load = useCallback(() => financeService.getPeriods().then(setData).catch(() => setData({ periods: [], lockDate: null })), []);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!closeDate) return;
    const ok = await confirm({
      variant: 'warning',
      title: 'Khóa sổ?',
      message: <>Mọi phiếu có ngày đến <b>{formatDate(closeDate)}</b> sẽ không sửa, hủy hoặc xóa được. Sai sót sau này phải lập phiếu điều chỉnh.</>,
      confirmText: 'Khóa sổ',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await financeService.closePeriod(closeDate, note);
      toast.success(`Đã khóa sổ đến ngày ${formatDate(closeDate)}.`);
      setNote('');
      await load();
      onChanged();
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không khóa sổ được.'));
    } finally { setSaving(false); }
  };

  if (!data) return <div className="fin-center"><Spinner /></div>;
  const latestActive = data.periods.find(item => !item.isReopened);

  return (
    <div className="ui-stack">
      <Alert variant={data.lockDate ? 'info' : 'warning'} icon={<Icon name="lock" size={18} />}>
        {data.lockDate ? <>Sổ đang khóa đến hết ngày <b>{formatDate(data.lockDate)}</b>. Phiếu trong kỳ đã khóa chỉ xem được; sai sót lập phiếu điều chỉnh.</> : 'Chưa khóa sổ kỳ nào.'}
      </Alert>
      {canClose && (
        <section className="fin-panel">
          <h3 className="fin-section-title">Chốt số dư & khóa sổ</h3>
          <div className="fin-filters__row">
            <DatePicker label="Khóa sổ đến hết ngày" value={closeDate} onChange={setCloseDate} max={todayValue()} />
            <TextField label="Ghi chú" placeholder="VD: Chốt sổ năm 2026 sau họp họ" maxLength={1000} value={note} onChange={event => setNote(event.target.value)} />
            <Button icon={<Icon name="lock" />} onClick={submit} loading={saving} disabled={!closeDate}>Khóa sổ</Button>
          </div>
          <p className="ui-muted fin-small">Hệ thống lưu số dư từng quỹ tại ngày khóa. Cần xử lý xong phiếu nháp / chờ duyệt trong kỳ trước khi khóa.</p>
        </section>
      )}
      <section className="fin-panel">
        <h3 className="fin-section-title">Lịch sử khóa sổ</h3>
        {data.periods.length === 0 ? <p className="ui-muted">Chưa có lần khóa sổ nào.</p> : (
          <ul className="fin-periods">
            {data.periods.map(period => (
              <li key={period.id} className={period.isReopened ? 'is-reopened' : ''}>
                <header>
                  <strong><Icon name={period.isReopened ? 'unlock' : 'lock'} size={16} /> Đến ngày {formatDate(period.closeDate)}</strong>
                  {period.isReopened ? <Badge size="sm" color="neutral">Đã mở khóa</Badge> : <Badge size="sm" color="success">Đang hiệu lực</Badge>}
                  {canReopen && latestActive?.id === period.id && <Button size="sm" variant="text" color="danger" icon={<Icon name="unlock" />} onClick={() => setReopening(period)}>Mở khóa</Button>}
                </header>
                <p className="fin-small">Khóa bởi {period.closedByName || '—'} lúc {formatDateTime(period.closedAt)}{period.note ? ` · ${period.note}` : ''}</p>
                {period.isReopened && <p className="fin-small">Mở khóa bởi {period.reopenedByName || '—'} lúc {formatDateTime(period.reopenedAt)} — {period.reopenReason}</p>}
                <div className="fin-period-balances">
                  {(period.balances || []).map(item => <span key={item.fundId}>{item.fundName}: <b className={item.balance < 0 ? 'fin-negative' : ''}>{formatMoney(item.balance)}</b></span>)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {reopening && (
        <ReasonModal
          title={`Mở khóa sổ đến ngày ${formatDate(reopening.closeDate)}`}
          message="Các phiếu trong kỳ này sẽ sửa / hủy được trở lại. Thao tác được ghi lại trong lịch sử."
          label="Lý do mở khóa"
          confirmText="Mở khóa"
          onClose={() => setReopening(null)}
          onSubmit={async reason => {
            await financeService.reopenPeriod(reopening.id, reason);
            toast.success('Đã mở khóa sổ.');
            setReopening(null);
            await load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

export default function FinanceReports() {
  const { hasPermission, currentTreeName } = useFamilyTree();
  const [searchParams, setSearchParams] = useSearchParams();
  const { lookups, loading, error, reload } = useFinanceLookups();
  const exporter = useDocumentExport();

  const tabs = [
    hasPermission('finance_report.view') && { value: 'summary', label: 'Tổng hợp & biểu đồ' },
    hasPermission('finance_ledger.view') && { value: 'ledger', label: 'Sổ quỹ' },
    hasPermission('finance_report.view') && { value: 'honor', label: 'Bảng vàng công đức' },
    (hasPermission('finance_ledger.view') || hasPermission('finance_period.close') || hasPermission('finance_period.reopen')) && { value: 'periods', label: 'Khóa sổ' },
  ].filter(Boolean);
  const requested = searchParams.get('tab');
  const tab = tabs.some(item => item.value === requested) ? requested : tabs[0]?.value;
  const setTab = value => setSearchParams({ tab: value }, { replace: true });

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fin-page">
        <PageHeader title="Sổ quỹ & Báo cáo" />
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}
        {tabs.length > 1 && <div className="fin-filters"><Tabs value={tab} onChange={setTab} items={tabs} /></div>}
        {loading ? <div className="fin-center"><Spinner label="Đang tải..." /></div> : (
          <>
            {tab === 'summary' && <SummaryTab lookups={lookups} treeName={currentTreeName} exporter={exporter} />}
            {tab === 'ledger' && <LedgerTab lookups={lookups} treeName={currentTreeName} exporter={exporter} initialFundId={searchParams.get('fundId')} />}
            {tab === 'honor' && <HonorTab lookups={lookups} treeName={currentTreeName} exporter={exporter} />}
            {tab === 'periods' && <PeriodsTab onChanged={reload} />}
          </>
        )}
      </main>
      <DocumentExporter job={exporter.job} onDone={exporter.done} />
    </div>
  );
}
