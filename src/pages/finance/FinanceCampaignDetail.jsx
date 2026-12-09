import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import useFinanceLookups from '../../hooks/useFinanceLookups';
import useDocumentExport from '../../hooks/useDocumentExport';
import { normalizeText } from '../../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, DatePicker, Icon, ModalShell, PageHeader, Select, Spinner, Switch, Tabs, TextField, useFeedback,
} from '../../components/ui';
import { ExportButtons, MoneyInput, StatCard, TxStatusBadge } from '../../components/finance/FinanceShared';
import { DocumentExporter, PledgeListDocument } from '../../components/finance/FinanceDocuments';
import { CampaignForm, CampaignProgress } from './FinanceCampaigns';
import {
  amountInWords, CAMPAIGN_STATUS, errorMessage, formatDate, formatMoney, lunarTextOf, PAYMENT_OPTIONS, PLEDGE_STATUS, PLEDGE_STATUS_META, TARGET_TYPE, todayValue,
} from '../../utils/financeUtils';
import { exportPledgesExcel } from '../../utils/financeExport';
import '../../styles/finance.css';

function PaymentModal({ campaign, pledge, onClose, onSaved }) {
  const remaining = Math.max(0, pledge.expectedAmount - pledge.paidAmount);
  const [form, setForm] = useState({ amount: remaining || '', transactionDate: todayValue(), paymentMethod: 0, description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    if (!Number(form.amount)) { setError('Vui lòng nhập số tiền.'); return; }
    setSaving(true); setError('');
    try {
      const result = await financeService.recordPayment(campaign.id, pledge.id, { ...form, amount: Number(form.amount), lunarDate: lunarTextOf(form.transactionDate) });
      onSaved(result);
    } catch (exception) {
      setError(errorMessage(exception, 'Không ghi nhận được.'));
      setSaving(false);
    }
  };
  return (
    <ModalShell open as="form" onSubmit={submit} onClose={onClose} busy={saving} mobileSheet title="Ghi nhận nộp tiền" subtitle={pledge.memberName} icon={<Icon name="check" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name="check" />} loading={saving}>Ghi nhận & lập phiếu thu</Button>
      </>}>
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <div className="fin-mini-stats">
          <span>Phải nộp <b>{formatMoney(pledge.expectedAmount)}</b></span>
          <span>Đã nộp <b>{formatMoney(pledge.paidAmount)}</b></span>
          <span>Còn thiếu <b>{formatMoney(remaining)}</b></span>
        </div>
        <MoneyInput required allowEmpty value={form.amount} onChange={value => update('amount', value)} helperText={Number(form.amount) ? amountInWords(form.amount) : undefined} data-autofocus />
        <div className="ui-form-grid">
          <DatePicker label="Ngày nộp" required value={form.transactionDate} onChange={value => update('transactionDate', value)} helperText={form.transactionDate ? `Âm lịch: ${lunarTextOf(form.transactionDate)}` : undefined} />
          <Select label="Hình thức" options={PAYMENT_OPTIONS} value={form.paymentMethod} onChange={value => update('paymentMethod', value)} />
        </div>
        <TextField label="Ghi chú" maxLength={2000} placeholder={`Đóng góp ${campaign.name}`} value={form.description} onChange={event => update('description', event.target.value)} />
        <p className="ui-muted fin-small">Hệ thống tự lập phiếu thu vào quỹ <b>{campaign.fundName}</b>. Ảnh biên lai có thể thêm trong chi tiết phiếu thu.</p>
      </div>
    </ModalShell>
  );
}

function PledgeEditModal({ campaign, pledge, onClose, onSaved }) {
  const [form, setForm] = useState({ expectedAmount: pledge.expectedAmount, isExempt: pledge.status === PLEDGE_STATUS.EXEMPT, note: pledge.note || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = async event => {
    event.preventDefault();
    if (form.isExempt && !form.note.trim()) { setError('Vui lòng ghi lý do miễn giảm.'); return; }
    setSaving(true); setError('');
    try {
      await financeService.updatePledge(campaign.id, pledge.id, { ...form, expectedAmount: Number(form.expectedAmount) || 0 });
      onSaved();
    } catch (exception) {
      setError(errorMessage(exception, 'Không lưu được.'));
      setSaving(false);
    }
  };
  return (
    <ModalShell open as="form" onSubmit={submit} onClose={onClose} busy={saving} size="sm" title="Nghĩa vụ đóng góp" subtitle={pledge.memberName} icon={<Icon name="edit" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name="save" />} loading={saving}>Lưu</Button>
      </>}>
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <MoneyInput label="Số phải nộp" value={form.expectedAmount} onChange={value => update('expectedAmount', value)} helperText="Giảm mức đóng cho trường hợp khó khăn, hoặc tăng nếu tự nguyện đóng thêm." />
        <Switch label="Miễn giảm toàn bộ" description="Không tính vào tổng phải thu của đợt." checked={form.isExempt} onChange={value => update('isExempt', value)} />
        <TextField label={form.isExempt ? 'Lý do miễn giảm' : 'Ghi chú'} required={form.isExempt} multiline rows={3} maxLength={1000} value={form.note} onChange={event => update('note', event.target.value)} />
      </div>
    </ModalShell>
  );
}

function AddMembersModal({ campaign, lookups, existingIds, onClose, onSaved }) {
  const [memberIds, setMemberIds] = useState([]);
  const [amount, setAmount] = useState(campaign.amountPerUnit ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const options = useMemo(() => lookups.members.filter(member => !existingIds.has(member.id)).map(member => ({
    value: member.id, label: member.fullName, description: `Đời ${member.generationLevel}${member.isAlive ? '' : ' · Đã mất'}${member.isInLaw ? ' · Dâu/Rể' : ''}`,
  })), [lookups.members, existingIds]);
  const submit = async event => {
    event.preventDefault();
    if (!memberIds.length) { setError('Chọn ít nhất một thành viên.'); return; }
    setSaving(true);
    try {
      const result = await financeService.addPledges(campaign.id, memberIds, amount === '' ? null : Number(amount));
      onSaved(result.added);
    } catch (exception) {
      setError(errorMessage(exception, 'Không thêm được.'));
      setSaving(false);
    }
  };
  return (
    <ModalShell open as="form" onSubmit={submit} onClose={onClose} busy={saving} title="Thêm người vào danh sách" icon={<Icon name="plus" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name="plus" />} loading={saving}>Thêm {memberIds.length || ''}</Button>
      </>}>
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <Select label="Thành viên" multiple searchable chips options={options} value={memberIds} onChange={setMemberIds} />
        <MoneyInput label="Số phải nộp mỗi người" allowEmpty value={amount} onChange={setAmount} />
      </div>
    </ModalShell>
  );
}

function PaymentsModal({ campaign, pledge, onClose, onOpenTransaction }) {
  const [payments, setPayments] = useState(null);
  useEffect(() => { financeService.getPledgePayments(campaign.id, pledge.id).then(setPayments).catch(() => setPayments([])); }, [campaign.id, pledge.id]);
  return (
    <ModalShell open onClose={onClose} title="Lịch sử nộp tiền" subtitle={pledge.memberName} icon={<Icon name="clock" />} footer={<Button onClick={onClose}>Đóng</Button>}>
      {!payments ? <div className="fin-center"><Spinner /></div> : payments.length === 0 ? <p className="ui-muted">Chưa có lần nộp nào.</p> : (
        <ul className="fin-payments">
          {payments.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => onOpenTransaction(item.id)}>
                <span><b>{item.code}</b> · {formatDate(item.transactionDate)}{item.lunarDate ? ` (ÂL ${item.lunarDate})` : ''}</span>
                <strong>{formatMoney(item.amount)}</strong>
                <TxStatusBadge status={item.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </ModalShell>
  );
}

export default function FinanceCampaignDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission, currentTreeName } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const exporter = useDocumentExport();
  const canManage = hasPermission('finance_campaign.manage');
  const canViewIncome = hasPermission('finance_income.view') || hasPermission('finance_income.manage');
  const { lookups, reload: reloadLookups } = useFinanceLookups();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null); // { kind, pledge? }

  const load = useCallback(() => financeService.getCampaign(id)
    .then(result => { setData(result); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không tải được đợt thu.'))), [id]);
  useEffect(() => { load(); }, [load]);

  const pledges = useMemo(() => data?.pledges ?? [], [data]);
  const filtered = useMemo(() => {
    const keyword = normalizeText(search);
    return pledges.filter(row => (status === 'all' || row.status === Number(status)) && (!keyword || normalizeText(row.memberName).includes(keyword)));
  }, [pledges, status, search]);
  const existingIds = useMemo(() => new Set(pledges.map(row => row.memberId)), [pledges]);

  if (!data) {
    return (
      <div className="page"><Navbar /><main className="page-content fin-page">
        {error ? <Alert variant="error">{error}</Alert> : <div className="fin-center"><Spinner label="Đang tải đợt thu..." /></div>}
      </main></div>
    );
  }

  const { campaign, otherIncomes } = data;
  const open = campaign.status === CAMPAIGN_STATUS.OPEN;
  const expected = pledges.filter(row => row.status !== PLEDGE_STATUS.EXEMPT).reduce((sum, row) => sum + row.expectedAmount, 0);
  const pledgePaid = pledges.reduce((sum, row) => sum + row.paidAmount, 0);
  const countOf = value => pledges.filter(row => row.status === value).length;
  const closeDialog = () => setDialog(null);
  const afterChange = message => { if (message) toast.success(message); closeDialog(); load(); };

  const run = async (action, message) => {
    try { await action(); afterChange(message); } catch (exception) { toast.error(errorMessage(exception, 'Không thực hiện được.')); }
  };
  const generate = () => run(async () => {
    const result = await financeService.generatePledges(campaign.id);
    toast.info(result.added ? `Đã thêm ${result.added} người còn thiếu.` : 'Danh sách đã đầy đủ, không có ai mới.');
  });
  const removePledge = async pledge => {
    const ok = await confirm({ variant: 'danger', title: 'Bỏ khỏi danh sách?', message: <>Bỏ <b>{pledge.memberName}</b> khỏi danh sách đợt thu.</>, confirmText: 'Bỏ', onConfirm: () => financeService.deletePledge(campaign.id, pledge.id) });
    if (ok) afterChange('Đã bỏ khỏi danh sách.');
  };
  const removeCampaign = async () => {
    const ok = await confirm({ variant: 'danger', title: 'Xóa đợt thu?', message: <>Xóa đợt <b>{campaign.name}</b> và danh sách nghĩa vụ. Chỉ xóa được khi chưa có phiếu thu.</>, confirmText: 'Xóa', onConfirm: () => financeService.deleteCampaign(campaign.id) });
    if (ok) { toast.success('Đã xóa đợt thu.'); navigate('/finance/campaigns'); }
  };
  const toggleStatus = async () => {
    const ok = await confirm({
      variant: 'question',
      title: open ? 'Kết thúc đợt thu?' : 'Mở lại đợt thu?',
      message: open ? 'Sau khi kết thúc sẽ không ghi nhận nộp thêm (có thể mở lại).' : 'Cho phép ghi nhận nộp tiền tiếp.',
      confirmText: open ? 'Kết thúc' : 'Mở lại',
      onConfirm: () => (open ? financeService.closeCampaign(campaign.id) : financeService.reopenCampaign(campaign.id)),
    });
    if (ok) afterChange(open ? 'Đã kết thúc đợt thu.' : 'Đã mở lại đợt thu.');
  };
  const doc = <PledgeListDocument campaign={campaign} pledges={filtered} treeName={currentTreeName} />;
  const openTransaction = txId => navigate(`/finance/income?id=${txId}`);

  const columns = [
    { key: 'memberName', title: 'Họ và tên', sortable: true, mobilePrimary: true, render: row => <span><strong>{row.memberName}</strong>{!row.isAlive && <small className="fin-sub">Đã mất</small>}</span> },
    { key: 'generationLevel', title: 'Đời', sortable: true, align: 'center' },
    { key: 'expectedAmount', title: 'Phải nộp', sortable: true, align: 'right', render: row => (row.status === PLEDGE_STATUS.EXEMPT ? <span className="ui-muted">Miễn</span> : formatMoney(row.expectedAmount)) },
    { key: 'paidAmount', title: 'Đã nộp', sortable: true, align: 'right', render: row => <strong className="fin-amount is-income">{formatMoney(row.paidAmount)}</strong> },
    { key: 'status', title: 'Trạng thái', sortable: true, render: row => <Badge size="sm" dot color={PLEDGE_STATUS_META[row.status].color}>{PLEDGE_STATUS_META[row.status].label}</Badge> },
    { key: 'lastPaymentDate', title: 'Lần nộp gần nhất', sortable: true, hideOnMobile: true, render: row => (row.lastPaymentDate ? `${formatDate(row.lastPaymentDate)} · ${row.paymentCount} lần` : '—') },
    { key: 'note', title: 'Ghi chú', hideOnMobile: true, render: row => <span className="fin-ellipsis" title={row.note || ''}>{row.note || ''}</span> },
    {
      key: 'actions', title: '', align: 'right',
      render: row => (
        <div className="ui-actions-cell">
          {canManage && open && row.status !== PLEDGE_STATUS.EXEMPT && <Button size="sm" variant="soft" icon={<Icon name="plus" />} onClick={() => setDialog({ kind: 'pay', pledge: row })}>Nộp</Button>}
          {row.paymentCount > 0 && <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="clock" />} title="Lịch sử nộp" onClick={() => setDialog({ kind: 'payments', pledge: row })} />}
          {canManage && <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa / miễn giảm" onClick={() => setDialog({ kind: 'edit', pledge: row })} />}
          {canManage && row.paymentCount === 0 && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Bỏ khỏi danh sách" onClick={() => removePledge(row)} />}
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fin-page">
        <PageHeader
          title={campaign.name}
          actions={<>
            <Button variant="outline" color="neutral" icon={<Icon name="chevronLeft" />} onClick={() => navigate('/finance/campaigns')}>Danh sách</Button>
            {canManage && <>
              <Button variant="outline" icon={<Icon name="edit" />} onClick={() => setDialog({ kind: 'campaign' })}>Sửa</Button>
              <Button variant="outline" color={open ? 'warning' : 'success'} onClick={toggleStatus}>{open ? 'Kết thúc đợt' : 'Mở lại'}</Button>
              {campaign.collectedTotal === 0 && <Button variant="text" color="danger" icon={<Icon name="trash" />} onClick={removeCampaign}>Xóa</Button>}
            </>}
          </>}
        />
        <div className="fin-campaign-head">
          <Badge dot color={open ? 'success' : 'neutral'}>{open ? 'Đang thu' : 'Đã kết thúc'}</Badge>
          <span><Icon name="calendar" size={14} /> {formatDate(campaign.startDate)}{campaign.endDate ? ` – ${formatDate(campaign.endDate)}` : ''}</span>
          <span>Quỹ thụ hưởng: <b>{campaign.fundName}</b>{!campaign.fundIsActive && ' (tạm ngưng)'}</span>
          <span>{campaign.targetType === TARGET_TYPE.HOUSEHOLD ? 'Theo hộ' : 'Theo suất đinh'} · {campaign.branchRootName ? `Chi ${campaign.branchRootName}` : 'Toàn họ'}</span>
          <span>Định mức: <b>{campaign.amountPerUnit ? formatMoney(campaign.amountPerUnit) : 'Tự nguyện'}</b></span>
        </div>
        {campaign.description && <p className="fin-campaign-desc">{campaign.description}</p>}

        <div className="fin-stats">
          <StatCard label="Đã thu (gồm khách công đức)" value={campaign.collectedTotal} tone="income" />
          <StatCard label="Tổng phải thu" value={expected} hint={`${pledges.length - countOf(PLEDGE_STATUS.EXEMPT)} người phải nộp`} />
          <StatCard label="Còn thiếu theo danh sách" value={Math.max(0, expected - pledgePaid)} tone="expense" />
          <div className="fin-stat"><span className="fin-stat__label">Tiến độ</span><CampaignProgress expected={expected} collected={pledgePaid} /></div>
        </div>

        <div className="fin-filters">
          <Tabs variant="pill" size="sm" value={status} onChange={setStatus} items={[
            { value: 'all', label: 'Tất cả', count: pledges.length },
            ...Object.values(PLEDGE_STATUS).map(value => ({ value: String(value), label: PLEDGE_STATUS_META[value].label, count: countOf(value) })),
          ]} />
          <div className="fin-filters__row">
            <TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm thành viên..." value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm thành viên" />
            {canManage && open && <>
              <Button size="sm" variant="outline" icon={<Icon name="refresh" />} onClick={generate}>Sinh lại danh sách</Button>
              <Button size="sm" variant="outline" icon={<Icon name="plus" />} onClick={() => setDialog({ kind: 'add' })}>Thêm người</Button>
            </>}
            <ExportButtons
              busy={exporter.busy}
              disabled={!filtered.length}
              onExcel={() => exportPledgesExcel({ campaign, pledges: filtered, treeName: currentTreeName })}
              onPdf={() => exporter.run(doc, { action: 'pdf', fileName: `bang-ke-${campaign.name}` })}
              onPrint={() => exporter.run(doc, { action: 'print', title: `Bảng kê ${campaign.name}` })}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          pageSize={30}
          rowKey="id"
          emptyTitle={pledges.length ? 'Không có người phù hợp' : 'Danh sách trống'}
          emptyDescription={pledges.length ? 'Thử đổi bộ lọc.' : 'Bấm "Sinh lại danh sách" để tạo theo phạm vi áp dụng, hoặc thêm người thủ công.'}
        />

        {otherIncomes.length > 0 && (
          <section className="fin-panel" style={{ marginTop: 20 }}>
            <h3 className="fin-section-title">Khoản thu khác gắn với đợt ({otherIncomes.length})</h3>
            <ul className="fin-payments">
              {otherIncomes.map(item => (
                <li key={item.id}>
                  <button type="button" onClick={() => canViewIncome && openTransaction(item.id)} disabled={!canViewIncome}>
                    <span><b>{item.code}</b> · {item.name || 'Khách công đức'} · {formatDate(item.transactionDate)}</span>
                    <strong>{formatMoney(item.amount)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {dialog?.kind === 'pay' && <PaymentModal campaign={campaign} pledge={dialog.pledge} onClose={closeDialog} onSaved={result => { afterChange(`Đã ghi nhận, lập phiếu thu ${result.code}.`); reloadLookups(); }} />}
      {dialog?.kind === 'edit' && <PledgeEditModal campaign={campaign} pledge={dialog.pledge} onClose={closeDialog} onSaved={() => afterChange('Đã cập nhật.')} />}
      {dialog?.kind === 'add' && <AddMembersModal campaign={campaign} lookups={lookups} existingIds={existingIds} onClose={closeDialog} onSaved={added => afterChange(`Đã thêm ${added} người.`)} />}
      {dialog?.kind === 'payments' && <PaymentsModal campaign={campaign} pledge={dialog.pledge} onClose={closeDialog} onOpenTransaction={txId => (canViewIncome ? openTransaction(txId) : null)} />}
      {dialog?.kind === 'campaign' && <CampaignForm campaign={campaign} lookups={lookups} onClose={closeDialog} onSaved={() => afterChange('Đã cập nhật đợt thu.')} />}
      <DocumentExporter job={exporter.job} onDone={exporter.done} />
    </div>
  );
}
