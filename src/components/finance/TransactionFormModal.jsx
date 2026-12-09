import { useMemo, useState } from 'react';
import { Alert, Button, DatePicker, FileInput, Icon, ModalShell, Select, Tabs, TextField, useFeedback } from '../ui';
import financeService from '../../services/financeService';
import {
  amountInWords, errorMessage, formatMoney, lunarTextOf, PAYMENT_OPTIONS, toDateValue, todayValue, TX_STATUS, TX_TYPE,
} from '../../utils/financeUtils';
import { MoneyInput } from './FinanceShared';

const ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.heic,.pdf';
const MAX_FILE = 10 * 1024 * 1024;

/**
 * Form lập / sửa phiếu thu chi.
 * - transaction: phiếu đang sửa (null = lập mới)
 * - adjustOf: phiếu gốc (thuộc kỳ đã khóa) khi lập phiếu điều chỉnh
 */
export default function TransactionFormModal({ type: initialType, lookups, transaction, adjustOf, defaults, onClose, onSaved }) {
  const { confirm, toast } = useFeedback();
  const editing = Boolean(transaction);
  const [type, setType] = useState(transaction?.type ?? initialType ?? TX_TYPE.INCOME);
  const income = type === TX_TYPE.INCOME;
  const fromPledge = Boolean(transaction?.pledgeId);
  const source = transaction || adjustOf;

  const [form, setForm] = useState(() => ({
    fundId: source?.fundId || defaults?.fundId || lookups.funds.find(fund => fund.isActive)?.id || '',
    transactionDate: transaction ? toDateValue(transaction.transactionDate) : todayValue(),
    category: transaction?.category || (adjustOf ? 'DIEU_CHINH' : defaults?.category || ''),
    amount: transaction?.amount ?? '',
    paymentMethod: transaction?.paymentMethod ?? 0,
    description: transaction?.description || (adjustOf ? `Điều chỉnh cho phiếu ${adjustOf.code}: ` : ''),
    partyMode: source?.memberId || (!source?.counterpartyName && !adjustOf) ? 'member' : 'guest',
    memberId: source?.memberId || defaults?.memberId || '',
    counterpartyName: source?.counterpartyName || '',
    counterpartyAddress: source?.counterpartyAddress || '',
    familyEventId: source?.familyEventId || defaults?.familyEventId || '',
    ancestralHallId: source?.ancestralHallId || '',
    deceasedProfileId: source?.deceasedProfileId || '',
    campaignId: source?.campaignId || defaults?.campaignId || '',
  }));
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const categories = income ? lookups.incomeCategories : lookups.expenseCategories;
  const fund = lookups.funds.find(item => item.id === form.fundId);
  const lockDate = lookups.lockDate ? toDateValue(lookups.lockDate) : null;
  const dateLocked = lockDate && form.transactionDate && form.transactionDate <= lockDate;

  const fundOptions = useMemo(() => lookups.funds
    .filter(item => item.isActive || item.id === source?.fundId)
    .map(item => ({ value: item.id, label: item.name, description: `Số dư ${formatMoney(item.currentBalance)}${item.isActive ? '' : ' · Tạm ngưng'}` })), [lookups.funds, source]);
  const memberOptions = useMemo(() => lookups.members.map(member => ({
    value: member.id, label: member.fullName, description: `Đời ${member.generationLevel}${member.isAlive ? '' : ' · Đã mất'}${member.isInLaw ? ' · Dâu/Rể' : ''}`,
  })), [lookups.members]);
  const optionsOf = (list, label) => list.map(item => ({ value: item.id, label: label(item) }));

  // Số dư dự kiến sau phiếu (chỉ tính phần chênh nếu đang sửa phiếu đã hoàn tất cùng quỹ).
  const amount = Number(form.amount) || 0;
  const alreadyCounted = transaction?.status === TX_STATUS.COMPLETED && transaction.fundId === form.fundId ? transaction.amount : 0;
  const projected = fund ? fund.currentBalance + (income ? amount - alreadyCounted : -(amount - alreadyCounted)) : null;
  const needsApproval = !income && fund?.approvalThreshold != null && amount > fund.approvalThreshold;

  const validate = () => {
    if (!form.fundId) return 'Vui lòng chọn quỹ.';
    if (!form.transactionDate) return 'Vui lòng chọn ngày giao dịch.';
    if (dateLocked) return `Ngày giao dịch thuộc kỳ đã khóa sổ (đến ${new Date(lookups.lockDate).toLocaleDateString('vi-VN')}).`;
    if (!form.category) return income ? 'Vui lòng chọn nguồn thu.' : 'Vui lòng chọn mục đích chi.';
    if (!amount || amount <= 0) return 'Số tiền phải lớn hơn 0.';
    if (income && form.partyMode === 'member' && !form.memberId) return 'Vui lòng chọn thành viên nộp tiền.';
    if (income && form.partyMode === 'guest' && !form.counterpartyName.trim()) return 'Vui lòng nhập tên người nộp.';
    return null;
  };

  const save = async saveAsDraft => {
    const message = validate();
    if (message) { setError(message); return; }
    setError('');
    const affectsBalance = !saveAsDraft && !needsApproval && transaction?.status !== TX_STATUS.PENDING;
    if (!income && affectsBalance && projected != null && projected < 0) {
      const ok = await confirm({
        variant: 'warning',
        title: 'Quỹ sẽ bị âm',
        message: <>Sau phiếu chi này, quỹ <b>{fund.name}</b> còn <b>{formatMoney(projected)}</b>. Vẫn tiếp tục?</>,
        confirmText: 'Vẫn chi',
      });
      if (!ok) return;
    }
    const payload = {
      type,
      fundId: form.fundId,
      transactionDate: form.transactionDate,
      lunarDate: lunarTextOf(form.transactionDate),
      category: form.category,
      amount,
      paymentMethod: Number(form.paymentMethod),
      description: form.description,
      memberId: form.partyMode === 'member' ? form.memberId || null : null,
      counterpartyName: form.partyMode === 'guest' ? form.counterpartyName : null,
      counterpartyAddress: form.counterpartyAddress,
      familyEventId: form.familyEventId || null,
      ancestralHallId: form.ancestralHallId || null,
      deceasedProfileId: form.deceasedProfileId || null,
      campaignId: form.campaignId || null,
      adjustsTransactionId: adjustOf?.id || transaction?.adjustsTransactionId || null,
      saveAsDraft,
    };
    setSaving(true);
    try {
      const result = editing
        ? await financeService.updateTransaction(transaction.id, payload)
        : await financeService.createTransaction(payload);
      if (files.length) {
        try {
          await financeService.uploadAttachments(result.id, files);
        } catch (exception) {
          toast.error(errorMessage(exception, 'Đã lưu phiếu nhưng tải chứng từ thất bại.'));
        }
      }
      if (result.warning) toast.warning(result.warning);
      onSaved(result);
    } catch (exception) {
      setError(errorMessage(exception, 'Không lưu được phiếu.'));
      setSaving(false);
    }
  };

  const draftOnly = transaction && transaction.status !== TX_STATUS.DRAFT;
  const mainLabel = draftOnly ? 'Lưu thay đổi' : income ? 'Ghi sổ' : needsApproval ? 'Gửi duyệt' : 'Ghi sổ chi';
  const title = adjustOf ? 'Lập phiếu điều chỉnh' : `${editing ? 'Sửa' : 'Lập'} ${income ? 'phiếu thu' : 'phiếu chi'}${transaction ? ` ${transaction.code}` : ''}`;

  return (
    <ModalShell
      open
      onClose={onClose}
      busy={saving}
      size="lg"
      mobileSheet
      title={title}
      icon={<Icon name="file" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        {(!transaction || transaction.status === TX_STATUS.DRAFT) && (
          <Button variant="soft" color="neutral" icon={<Icon name="save" />} onClick={() => save(true)} disabled={saving}>Lưu nháp</Button>
        )}
        <Button icon={<Icon name="check" />} onClick={() => save(false)} loading={saving}>{mainLabel}</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        {adjustOf && (
          <>
            <Alert variant="info" compact>
              Phiếu gốc <b>{adjustOf.code}</b> ({formatMoney(adjustOf.amount)}) thuộc kỳ đã khóa sổ. Lập phiếu thu hoặc chi bù trừ trong kỳ đang mở.
            </Alert>
            <Tabs variant="pill" size="sm" value={type} onChange={value => { setType(value); update('category', 'DIEU_CHINH'); }}
              items={[{ value: TX_TYPE.INCOME, label: 'Điều chỉnh tăng (thu)' }, { value: TX_TYPE.EXPENSE, label: 'Điều chỉnh giảm (chi)' }]} />
          </>
        )}
        {transaction?.rejectReason && <Alert variant="warning" compact>Bị từ chối: {transaction.rejectReason}</Alert>}
        {fromPledge && <Alert variant="info" compact>Phiếu sinh từ đợt thu <b>{transaction.campaignName}</b>: không đổi được quỹ, người nộp và đợt thu.</Alert>}

        <div className="ui-form-grid">
          <Select label="Quỹ" required options={fundOptions} value={form.fundId} onChange={value => update('fundId', value)} disabled={fromPledge}
            helperText={fund ? `Số dư hiện tại ${formatMoney(fund.currentBalance)}${fund.approvalThreshold != null && !income ? ` · Hạn mức duyệt ${formatMoney(fund.approvalThreshold)}` : ''}` : undefined} />
          <DatePicker label="Ngày giao dịch" required value={form.transactionDate} onChange={value => update('transactionDate', value)}
            error={dateLocked ? 'Thuộc kỳ đã khóa sổ' : undefined}
            helperText={form.transactionDate ? `Âm lịch: ${lunarTextOf(form.transactionDate)}` : undefined} />
          <Select label={income ? 'Nguồn thu' : 'Mục đích chi'} required options={categories.map(item => ({ value: item.value, label: item.name }))}
            value={form.category} onChange={value => update('category', value)} />
          <Select label="Hình thức" options={PAYMENT_OPTIONS} value={form.paymentMethod} onChange={value => update('paymentMethod', value)} />
          <div className="ui-span-all">
            <MoneyInput required value={form.amount} allowEmpty onChange={value => update('amount', value)}
              helperText={amount ? amountInWords(amount) : 'Nhập số tiền (VND)'} data-autofocus />
          </div>
        </div>

        {fund && amount > 0 && (
          <div className={`fin-projection${projected < 0 ? ' is-negative' : ''}`}>
            <span>Số dư quỹ sau phiếu (dự kiến)</span>
            <strong>{formatMoney(projected)}</strong>
            {needsApproval && <em>Vượt hạn mức {formatMoney(fund.approvalThreshold)} → cần duyệt trước khi chi</em>}
          </div>
        )}

        <fieldset className="fin-fieldset">
          <legend>{income ? 'Người nộp tiền' : 'Người nhận tiền'}</legend>
          <Tabs variant="pill" size="sm" value={form.partyMode} onChange={value => !fromPledge && update('partyMode', value)}
            items={[{ value: 'member', label: 'Thành viên dòng họ' }, { value: 'guest', label: income ? 'Người ngoài / khách công đức' : 'Người / đơn vị khác' }]} />
          <div className="ui-form-grid" style={{ marginTop: 12 }}>
            {form.partyMode === 'member'
              ? <Select label="Thành viên" searchable clearable={!income} options={memberOptions} value={form.memberId} onChange={value => update('memberId', value)} disabled={fromPledge} required={income} />
              : <TextField label={income ? 'Họ tên người nộp' : 'Tên người / đơn vị nhận'} required={income} maxLength={255} value={form.counterpartyName} onChange={event => update('counterpartyName', event.target.value)} />}
            <TextField label="Địa chỉ" maxLength={500} value={form.counterpartyAddress} onChange={event => update('counterpartyAddress', event.target.value)} />
          </div>
        </fieldset>

        <fieldset className="fin-fieldset">
          <legend>Liên kết (không bắt buộc)</legend>
          <div className="ui-form-grid">
            <Select label="Sự kiện" searchable clearable options={optionsOf(lookups.events, item => `${item.title} · ${new Date(item.eventDate).toLocaleDateString('vi-VN')}`)} value={form.familyEventId} onChange={value => update('familyEventId', value)} />
            <Select label="Nhà thờ họ" clearable options={optionsOf(lookups.halls, item => item.name)} value={form.ancestralHallId} onChange={value => update('ancestralHallId', value)} />
            <Select label="Mộ phần" searchable clearable options={optionsOf(lookups.graves, item => `${item.name}${item.cemeteryName ? ` · ${item.cemeteryName}` : ''}`)} value={form.deceasedProfileId} onChange={value => update('deceasedProfileId', value)} />
            {income && <Select label="Đợt thu / vận động" searchable clearable options={optionsOf(lookups.campaigns, item => item.name)} value={form.campaignId} onChange={value => update('campaignId', value)} disabled={fromPledge} />}
          </div>
        </fieldset>

        <TextField label="Diễn giải" multiline rows={3} maxLength={2000} value={form.description} onChange={event => update('description', event.target.value)} />
        <FileInput label={income ? 'Ảnh biên lai / xác nhận chuyển khoản' : 'Chứng từ (hóa đơn, bảng kê, phiếu ký nhận)'} multiple maxFiles={10}
          accept={ACCEPT} maxSize={MAX_FILE} value={files} onChange={setFiles} compact hint="Ảnh hoặc PDF, tối đa 10MB mỗi file" />
      </div>
    </ModalShell>
  );
}
