import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import useFinanceLookups from '../../hooks/useFinanceLookups';
import { normalizeText } from '../../components/ui/internal/utils';
import { Alert, Button, DataTable, DatePicker, Icon, PageHeader, Select, Tabs, TextField } from '../../components/ui';
import TransactionFormModal from '../../components/finance/TransactionFormModal';
import TransactionDetailModal from '../../components/finance/TransactionDetailModal';
import { ExportButtons, StatCard, TxStatusBadge } from '../../components/finance/FinanceShared';
import { categoryName, errorMessage, formatDate, formatMoney, TX_STATUS, TX_TYPE } from '../../utils/financeUtils';
import { exportTransactionsExcel } from '../../utils/financeExport';
import '../../styles/finance.css';

/** Danh sách phiếu thu (type=1) hoặc phiếu chi (type=2). */
export default function FinanceTransactions({ type }) {
  const income = type === TX_TYPE.INCOME;
  const { hasPermission, currentTreeName } = useFamilyTree();
  const canManage = hasPermission(income ? 'finance_income.manage' : 'finance_expense.manage');
  const canApprove = !income && hasPermission('finance_expense.approve');
  const { lookups, reload: reloadLookups, error: lookupError } = useFinanceLookups();
  const [searchParams, setSearchParams] = useSearchParams();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(canApprove ? 'pending-first' : 'all');
  const [fundId, setFundId] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null); // { transaction?, adjustOf? }
  const [detailId, setDetailId] = useState(searchParams.get('id'));

  const categories = income ? lookups.incomeCategories : lookups.expenseCategories;

  const load = useCallback(() => financeService.getTransactions({ type })
    .then(data => { setRows(data); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không tải được danh sách phiếu.')))
    .finally(() => setLoading(false)), [type]);
  useEffect(() => { load(); }, [load]);

  const refresh = () => { load(); reloadLookups(); };

  const counts = useMemo(() => {
    const result = { all: rows.length };
    Object.values(TX_STATUS).forEach(value => { result[value] = rows.filter(row => row.status === value).length; });
    return result;
  }, [rows]);

  const filtered = useMemo(() => {
    const keyword = normalizeText(search);
    const list = rows.filter(row =>
      (status === 'all' || status === 'pending-first' || row.status === Number(status)) &&
      (!fundId || row.fundId === fundId) &&
      (!category || row.category === category) &&
      (!from || row.transactionDate.slice(0, 10) >= from) &&
      (!to || row.transactionDate.slice(0, 10) <= to) &&
      (!keyword || normalizeText(`${row.code} ${row.description || ''} ${row.memberName || ''} ${row.counterpartyName || ''} ${row.campaignName || ''}`).includes(keyword)));
    // Mặc định với người duyệt: phiếu chờ duyệt lên đầu.
    return status === 'pending-first' ? [...list].sort((a, b) => (b.status === TX_STATUS.PENDING) - (a.status === TX_STATUS.PENDING)) : list;
  }, [rows, status, fundId, category, from, to, search]);

  const completedTotal = filtered.filter(row => row.status === TX_STATUS.COMPLETED).reduce((sum, row) => sum + row.amount, 0);
  const pendingTotal = filtered.filter(row => row.status === TX_STATUS.PENDING).reduce((sum, row) => sum + row.amount, 0);
  const filtering = Boolean(fundId || category || from || to || search) || !['all', 'pending-first'].includes(status);

  const openDetail = id => { setDetailId(id); setSearchParams(id ? { id } : {}, { replace: true }); };

  const columns = [
    { key: 'code', title: 'Mã phiếu', sortable: true, mobilePrimary: true, render: row => <span className="fin-code">{row.code}{row.isAdjustment && <small className="fin-tag">ĐC</small>}</span> },
    { key: 'transactionDate', title: 'Ngày', sortable: true, render: row => <span>{formatDate(row.transactionDate)}{row.lunarDate && <small className="fin-sub">ÂL {row.lunarDate}</small>}</span> },
    { key: 'fundName', title: 'Quỹ', sortable: true, hideOnMobile: true },
    { key: 'category', title: income ? 'Nguồn thu' : 'Mục đích', sortable: true, sortValue: row => categoryName(categories, row.category), render: row => categoryName(categories, row.category) },
    { key: 'party', title: income ? 'Người nộp' : 'Người nhận', sortable: true, sortValue: row => row.memberName || row.counterpartyName || '', render: row => row.memberName || row.counterpartyName || <span className="ui-muted">—</span> },
    { key: 'description', title: 'Diễn giải', hideOnMobile: true, render: row => <span className="fin-ellipsis" title={row.description || ''}>{row.description || row.campaignName || '—'}</span> },
    { key: 'amount', title: 'Số tiền', sortable: true, align: 'right', render: row => <strong className={`fin-amount ${income ? 'is-income' : 'is-expense'}${row.status === TX_STATUS.CANCELLED ? ' is-cancelled' : ''}`}>{formatMoney(row.amount)}</strong> },
    { key: 'status', title: 'Trạng thái', sortable: true, render: row => <TxStatusBadge status={row.status} locked={row.isLocked} /> },
    { key: 'attachmentCount', title: '', align: 'right', hideOnMobile: true, render: row => (row.attachmentCount ? <span className="fin-clip" title={`${row.attachmentCount} chứng từ`}><Icon name="image" size={14} /> {row.attachmentCount}</span> : null) },
  ];

  const statusTabs = [
    { value: canApprove ? 'pending-first' : 'all', label: 'Tất cả', count: counts.all },
    { value: String(TX_STATUS.DRAFT), label: 'Nháp', count: counts[TX_STATUS.DRAFT] },
    ...(!income ? [{ value: String(TX_STATUS.PENDING), label: 'Chờ duyệt', count: counts[TX_STATUS.PENDING] }] : []),
    { value: String(TX_STATUS.COMPLETED), label: 'Hoàn tất', count: counts[TX_STATUS.COMPLETED] },
    { value: String(TX_STATUS.CANCELLED), label: 'Đã hủy', count: counts[TX_STATUS.CANCELLED] },
  ];

  const exportExcel = () => exportTransactionsExcel({
    type, rows: filtered, treeName: currentTreeName, categories,
    subtitle: from || to ? `Từ ${from ? formatDate(from) : '...'} đến ${to ? formatDate(to) : '...'}` : 'Toàn bộ thời gian',
  });
  const noFund = lookups.funds.length === 0;

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fin-page">
        <PageHeader
          title={income ? 'Phiếu thu' : 'Phiếu chi'}
          actions={canManage && (
            <Button icon={<Icon name="plus" />} onClick={() => setForm({})} disabled={noFund} title={noFund ? 'Cần tạo quỹ trước' : undefined}>
              {income ? 'Lập phiếu thu' : 'Lập phiếu chi'}
            </Button>
          )}
        />
        {(error || lookupError) && <Alert variant="error" style={{ marginBottom: 16 }}>{error || lookupError}</Alert>}
        {noFund && !loading && canManage && <Alert variant="info" style={{ marginBottom: 16 }}>Chưa có quỹ nào. Hãy tạo quỹ ở mục <b>Danh mục quỹ</b> trước khi lập phiếu.</Alert>}

        <div className="fin-stats">
          <StatCard label={income ? 'Tổng thu (hoàn tất, theo bộ lọc)' : 'Tổng chi (hoàn tất, theo bộ lọc)'} value={completedTotal} tone={income ? 'income' : 'expense'} />
          {!income && <StatCard label="Đang chờ duyệt" value={pendingTotal} tone="neutral" hint={`${counts[TX_STATUS.PENDING] || 0} phiếu`} />}
          <StatCard label="Số phiếu đang hiển thị" value={filtered.length} money={false} />
          {lookups.lockDate && <StatCard label="Đã khóa sổ đến" value={formatDate(lookups.lockDate)} money={false} />}
        </div>

        <div className="fin-filters">
          <Tabs variant="pill" size="sm" value={status} onChange={setStatus} items={statusTabs} aria-label="Lọc trạng thái" />
          <div className="fin-filters__row">
            <TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm mã, diễn giải, người nộp/nhận..." value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm phiếu" />
            <Select size="sm" clearable placeholder="Tất cả quỹ" options={lookups.funds.map(item => ({ value: item.id, label: item.name }))} value={fundId} onChange={setFundId} />
            <Select size="sm" clearable placeholder={income ? 'Mọi nguồn thu' : 'Mọi mục đích'} options={categories.map(item => ({ value: item.value, label: item.name }))} value={category} onChange={setCategory} />
            <DatePicker size="sm" placeholder="Từ ngày" value={from} onChange={setFrom} showLunar={false} />
            <DatePicker size="sm" placeholder="Đến ngày" value={to} onChange={setTo} showLunar={false} />
            {filtering && <Button size="sm" variant="text" color="neutral" onClick={() => { setFundId(''); setCategory(''); setFrom(''); setTo(''); setSearch(''); setStatus(canApprove ? 'pending-first' : 'all'); }}>Xóa lọc</Button>}
            <ExportButtons onExcel={exportExcel} disabled={!filtered.length} />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          pageSize={20}
          onRowClick={row => openDetail(row.id)}
          rowClassName={row => (row.status === TX_STATUS.CANCELLED ? 'fin-row-cancelled' : row.status === TX_STATUS.PENDING ? 'fin-row-pending' : undefined)}
          emptyTitle={filtering ? 'Không có phiếu phù hợp' : income ? 'Chưa có phiếu thu' : 'Chưa có phiếu chi'}
          emptyDescription={filtering ? 'Thử đổi bộ lọc.' : income ? 'Ghi nhận các khoản đóng quỹ, công đức, tài trợ của dòng họ.' : 'Ghi nhận các khoản chi kèm chứng từ đối chiếu.'}
          emptyAction={canManage && !filtering && !noFund && <Button size="sm" icon={<Icon name="plus" />} onClick={() => setForm({})}>{income ? 'Lập phiếu thu' : 'Lập phiếu chi'}</Button>}
        />
      </main>

      {form && (
        <TransactionFormModal
          type={type}
          lookups={lookups}
          transaction={form.transaction}
          adjustOf={form.adjustOf}
          onClose={() => setForm(null)}
          onSaved={result => { setForm(null); refresh(); openDetail(result.id); }}
        />
      )}
      {detailId && !form && (
        <TransactionDetailModal
          key={detailId}
          id={detailId}
          incomeCategories={lookups.incomeCategories}
          expenseCategories={lookups.expenseCategories}
          treeName={currentTreeName}
          onClose={() => openDetail(null)}
          onEdit={transaction => setForm({ transaction })}
          onAdjust={original => setForm({ adjustOf: original })}
          onChanged={refresh}
        />
      )}
    </div>
  );
}
