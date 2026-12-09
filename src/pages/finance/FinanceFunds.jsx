import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import { Alert, Badge, Button, EmptyState, Icon, ModalShell, PageHeader, Spinner, Switch, TextField, useFeedback } from '../../components/ui';
import { MoneyInput, StatCard } from '../../components/finance/FinanceShared';
import { errorMessage, formatDateTime, formatMoney } from '../../utils/financeUtils';
import '../../styles/finance.css';

const SUGGESTIONS = ['Quỹ thường niên / Giỗ tổ', 'Quỹ khuyến học', 'Quỹ xây dựng & tu bổ nhà thờ họ', 'Quỹ hiếu hỉ / tương trợ'];

function FundForm({ fund, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    name: fund?.name || '',
    description: fund?.description || '',
    openingBalance: fund?.openingBalance ?? 0,
    useThreshold: fund ? fund.approvalThreshold != null : false,
    approvalThreshold: fund?.approvalThreshold ?? 5000000,
    isActive: fund?.isActive ?? true,
    sortOrder: fund?.sortOrder ?? 0,
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const lockedOpening = fund && fund.transactionCount > 0;

  const submit = async event => {
    event.preventDefault();
    if (!form.name.trim()) { setError('Vui lòng nhập tên quỹ.'); return; }
    setSaving(true); setError('');
    const payload = {
      name: form.name,
      description: form.description,
      openingBalance: Number(form.openingBalance) || 0,
      approvalThreshold: form.useThreshold ? Number(form.approvalThreshold) || 0 : null,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (fund) await financeService.updateFund(fund.id, payload);
      else await financeService.createFund(payload);
      onSaved();
    } catch (exception) {
      setError(errorMessage(exception, 'Không lưu được quỹ.'));
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      as="form"
      onSubmit={submit}
      onClose={onClose}
      busy={saving}
      mobileSheet
      title={fund ? 'Sửa quỹ' : 'Thêm quỹ'}
      icon={<Icon name="book" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name="save" />} loading={saving}>{fund ? 'Cập nhật' : 'Tạo quỹ'}</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <TextField label="Tên quỹ" required maxLength={255} value={form.name} onChange={event => update('name', event.target.value)} data-autofocus />
        {!fund && (
          <div className="fin-chips">
            {SUGGESTIONS.map(name => <button key={name} type="button" className="fin-chip" onClick={() => update('name', name)}>{name}</button>)}
          </div>
        )}
        <TextField label="Mục đích sử dụng" multiline rows={3} maxLength={1000} value={form.description} onChange={event => update('description', event.target.value)} />
        <MoneyInput label="Số dư đầu kỳ" value={form.openingBalance} onChange={value => update('openingBalance', value)} disabled={lockedOpening}
          helperText={lockedOpening ? 'Quỹ đã có phiếu nên không sửa được số dư đầu kỳ. Hãy lập phiếu điều chỉnh.' : 'Số tiền quỹ đang có trước khi đưa vào hệ thống.'} />
        <Switch label="Phiếu chi lớn cần phê duyệt" description="Phiếu chi vượt hạn mức phải chờ người có quyền duyệt rồi mới trừ tiền quỹ." checked={form.useThreshold} onChange={value => update('useThreshold', value)} />
        {form.useThreshold && <MoneyInput label="Hạn mức chi không cần duyệt" value={form.approvalThreshold} onChange={value => update('approvalThreshold', value)} helperText="Phiếu chi có số tiền lớn hơn mức này sẽ chuyển sang Chờ duyệt." />}
        <Switch label="Đang hoạt động" description="Quỹ tạm ngưng không nhận phiếu mới, vẫn xem và báo cáo được." checked={form.isActive} onChange={value => update('isActive', value)} />
      </div>
    </ModalShell>
  );
}

export default function FinanceFunds() {
  const navigate = useNavigate();
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canManage = hasPermission('finance_fund.manage');
  const canLedger = hasPermission('finance_ledger.view');
  const [funds, setFunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = đóng, null = thêm mới

  const load = useCallback(() => financeService.getFunds()
    .then(data => { setFunds(data); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không tải được danh sách quỹ.')))
    .finally(() => setLoading(false)), []);
  useEffect(() => { load(); }, [load]);

  const remove = async fund => {
    const ok = await confirm({ variant: 'danger', title: 'Xóa quỹ?', message: <>Xóa quỹ <b>{fund.name}</b>. Chỉ xóa được quỹ chưa có phiếu hoặc đợt thu.</>, confirmText: 'Xóa', onConfirm: () => financeService.deleteFund(fund.id) });
    if (ok) { toast.success('Đã xóa quỹ.'); load(); }
  };

  const reconcile = async fund => {
    try {
      const result = await financeService.reconcileFund(fund.id);
      if (result.matched) toast.success(`Số dư quỹ "${fund.name}" khớp với sổ: ${formatMoney(result.actual)}.`);
      else toast.warning(`Đã điều chỉnh số dư từ ${formatMoney(result.stored)} về đúng ${formatMoney(result.actual)}.`);
      load();
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không đối soát được.'));
    }
  };

  const active = funds.filter(fund => fund.isActive);
  const total = funds.reduce((sum, fund) => sum + fund.currentBalance, 0);

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fin-page">
        <PageHeader title="Danh mục quỹ" actions={canManage && <Button icon={<Icon name="plus" />} onClick={() => setEditing(null)}>Thêm quỹ</Button>} />
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}

        {loading ? <div className="fin-center"><Spinner label="Đang tải quỹ..." /></div> : funds.length === 0 ? (
          <EmptyState icon={<Icon name="book" size={32} />} title="Chưa có quỹ nào"
            description="Tách các nguồn tiền theo mục đích: quỹ thường niên, khuyến học, xây dựng nhà thờ họ, hiếu hỉ..."
            action={canManage && <Button icon={<Icon name="plus" />} onClick={() => setEditing(null)}>Thêm quỹ đầu tiên</Button>} />
        ) : (
          <>
            <div className="fin-stats">
              <StatCard label="Tổng số dư các quỹ" value={total} tone="balance" />
              <StatCard label="Quỹ đang hoạt động" value={`${active.length}/${funds.length}`} money={false} />
              <StatCard label="Phiếu chi chờ duyệt" value={funds.reduce((sum, fund) => sum + fund.pendingCount, 0)} money={false} />
            </div>
            <div className="fin-fund-grid">
              {funds.map(fund => (
                <article key={fund.id} className={`fin-fund${fund.isActive ? '' : ' is-inactive'}`}>
                  <header>
                    <h3>{fund.name}</h3>
                    <Badge size="sm" dot color={fund.isActive ? 'success' : 'neutral'}>{fund.isActive ? 'Đang hoạt động' : 'Tạm ngưng'}</Badge>
                  </header>
                  {fund.description && <p className="fin-fund__desc">{fund.description}</p>}
                  <div className={`fin-fund__balance${fund.currentBalance < 0 ? ' is-negative' : ''}`}>
                    <span>Số dư khả dụng</span>
                    <strong>{formatMoney(fund.currentBalance)}</strong>
                  </div>
                  <dl className="fin-fund__meta">
                    <div><dt>Đầu kỳ</dt><dd>{formatMoney(fund.openingBalance)}</dd></div>
                    <div><dt>Tổng thu</dt><dd className="is-income">+{formatMoney(fund.totalIncome)}</dd></div>
                    <div><dt>Tổng chi</dt><dd className="is-expense">−{formatMoney(fund.totalExpense)}</dd></div>
                    <div><dt>Hạn mức duyệt</dt><dd>{fund.approvalThreshold != null ? formatMoney(fund.approvalThreshold) : 'Không'}</dd></div>
                  </dl>
                  {fund.pendingCount > 0 && <Alert variant="warning" compact>{fund.pendingCount} phiếu chi đang chờ duyệt</Alert>}
                  <footer>
                    <span className="fin-fund__audit" title={`Tạo bởi ${fund.createdByName || '—'}`}>
                      {fund.transactionCount} phiếu · cập nhật {formatDateTime(fund.updatedAt || fund.createdAt)}
                    </span>
                    <div className="ui-actions-cell">
                      {canLedger && <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="book" />} title="Xem sổ quỹ" onClick={() => navigate(`/finance/reports?tab=ledger&fundId=${fund.id}`)} />}
                      {canManage && <>
                        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="refresh" />} title="Đối soát số dư" onClick={() => reconcile(fund)} />
                        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => setEditing(fund)} />
                        {fund.transactionCount === 0 && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => remove(fund)} />}
                      </>}
                    </div>
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
      {editing !== undefined && (
        <FundForm fund={editing} onClose={() => setEditing(undefined)} onSaved={() => { toast.success(editing ? 'Đã cập nhật quỹ.' : 'Đã tạo quỹ.'); setEditing(undefined); load(); }} />
      )}
    </div>
  );
}
