import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import useFinanceLookups from '../../hooks/useFinanceLookups';
import { Alert, Badge, Button, DatePicker, EmptyState, Icon, ModalShell, PageHeader, Select, Spinner, Switch, Tabs, TextField } from '../../components/ui';
import { MoneyInput } from '../../components/finance/FinanceShared';
import { CAMPAIGN_STATUS, errorMessage, formatDate, formatMoney, TARGET_OPTIONS, TARGET_TYPE, toDateValue, todayValue } from '../../utils/financeUtils';
import '../../styles/finance.css';

/** Form tạo / sửa đợt thu (dùng cả ở màn chi tiết). */
export function CampaignForm({ campaign, lookups, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    name: campaign?.name || '',
    description: campaign?.description || '',
    fundId: campaign?.fundId || lookups.funds.find(fund => fund.isActive)?.id || '',
    startDate: campaign ? toDateValue(campaign.startDate) : todayValue(),
    endDate: campaign?.endDate ? toDateValue(campaign.endDate) : '',
    amountPerUnit: campaign?.amountPerUnit ?? '',
    targetType: campaign?.targetType ?? TARGET_TYPE.PERSON,
    scope: campaign?.branchRootMemberId ? 'branch' : 'all',
    branchRootMemberId: campaign?.branchRootMemberId || '',
    generatePledges: true,
  }));
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const branchRoot = form.scope === 'branch' ? form.branchRootMemberId : '';

  // Xem trước số người sẽ có trong danh sách theo phạm vi.
  useEffect(() => {
    if (campaign) return undefined;
    if (form.scope === 'branch' && !branchRoot) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      financeService.previewCampaign({ targetType: form.targetType, branchRootMemberId: branchRoot, startDate: form.startDate })
        .then(data => { if (alive) setPreview(data.count); })
        .catch(() => { if (alive) setPreview(null); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [campaign, form.targetType, form.scope, branchRoot, form.startDate]);

  const memberOptions = useMemo(() => lookups.members.filter(member => !member.isInLaw).map(member => ({
    value: member.id, label: member.fullName, description: `Đời ${member.generationLevel}${member.isAlive ? '' : ' · Đã mất'}`,
  })), [lookups.members]);
  const fundOptions = lookups.funds.filter(fund => fund.isActive || fund.id === campaign?.fundId).map(fund => ({ value: fund.id, label: fund.name }));

  const submit = async event => {
    event.preventDefault();
    if (!form.name.trim()) { setError('Vui lòng nhập tên đợt thu.'); return; }
    if (!form.fundId) { setError('Vui lòng chọn quỹ thụ hưởng.'); return; }
    if (form.scope === 'branch' && !form.branchRootMemberId) { setError('Vui lòng chọn thành viên gốc của chi / nhánh.'); return; }
    setSaving(true); setError('');
    const payload = {
      name: form.name,
      description: form.description,
      fundId: form.fundId,
      startDate: form.startDate,
      endDate: form.endDate || null,
      amountPerUnit: form.amountPerUnit === '' ? null : Number(form.amountPerUnit),
      targetType: Number(form.targetType),
      branchRootMemberId: branchRoot || null,
      generatePledges: form.generatePledges,
    };
    try {
      if (campaign) {
        await financeService.updateCampaign(campaign.id, payload);
        onSaved({ id: campaign.id });
      } else {
        onSaved(await financeService.createCampaign(payload));
      }
    } catch (exception) {
      setError(errorMessage(exception, 'Không lưu được đợt thu.'));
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
      size="lg"
      mobileSheet
      title={campaign ? 'Sửa đợt thu' : 'Khởi tạo đợt thu'}
      icon={<Icon name="flag" />}
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name="save" />} loading={saving}>{campaign ? 'Cập nhật' : 'Tạo đợt thu'}</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <TextField label="Tên đợt thu" required maxLength={255} placeholder="VD: Thu quỹ giỗ tổ năm 2027" value={form.name} onChange={event => update('name', event.target.value)} data-autofocus />
        <div className="ui-form-grid">
          <Select label="Quỹ thụ hưởng" required options={fundOptions} value={form.fundId} onChange={value => update('fundId', value)} />
          <MoneyInput label="Mức đóng mỗi suất / hộ" allowEmpty value={form.amountPerUnit} onChange={value => update('amountPerUnit', value)} helperText="Để trống nếu là đợt vận động tự nguyện." />
          <DatePicker label="Ngày bắt đầu" required value={form.startDate} onChange={value => update('startDate', value)} />
          <DatePicker label="Ngày kết thúc" value={form.endDate} onChange={value => update('endDate', value)} min={form.startDate} />
        </div>
        {campaign && <Alert variant="info" compact>Đổi định mức sẽ cập nhật các dòng đang để đúng định mức cũ; dòng đã chỉnh tay giữ nguyên.</Alert>}
        <fieldset className="fin-fieldset">
          <legend>Đối tượng áp dụng</legend>
          <div className="ui-stack">
            <Tabs variant="pill" size="sm" value={form.targetType} onChange={value => update('targetType', value)} items={TARGET_OPTIONS.map(item => ({ value: item.value, label: item.label }))} />
            <p className="ui-muted fin-small">{TARGET_OPTIONS.find(item => item.value === form.targetType)?.description}. Có thể thêm / bớt người sau khi tạo.</p>
            <Tabs variant="pill" size="sm" value={form.scope} onChange={value => update('scope', value)} items={[{ value: 'all', label: 'Toàn dòng họ' }, { value: 'branch', label: 'Theo chi / nhánh' }]} />
            {form.scope === 'branch' && (
              <Select label="Thành viên gốc của chi / nhánh" searchable required options={memberOptions} value={form.branchRootMemberId} onChange={value => update('branchRootMemberId', value)}
                helperText="Áp dụng cho người này và toàn bộ con cháu." />
            )}
            {!campaign && (
              <>
                <Switch label="Sinh danh sách nghĩa vụ ngay khi tạo" checked={form.generatePledges} onChange={value => update('generatePledges', value)} />
                {preview != null && (form.scope === 'all' || branchRoot) && (
                  <Alert variant="info" compact>
                    Sẽ có <b>{preview}</b> {form.targetType === TARGET_TYPE.HOUSEHOLD ? 'hộ' : 'suất đinh'} trong danh sách
                    {form.amountPerUnit ? <> · dự kiến thu <b>{formatMoney(preview * Number(form.amountPerUnit))}</b></> : null}.
                  </Alert>
                )}
              </>
            )}
          </div>
        </fieldset>
        <TextField label="Mô tả / nội dung vận động" multiline rows={3} maxLength={2000} value={form.description} onChange={event => update('description', event.target.value)} />
      </div>
    </ModalShell>
  );
}

export function CampaignProgress({ expected, collected }) {
  const percent = expected > 0 ? Math.min(100, Math.round((collected / expected) * 100)) : null;
  return (
    <div className="fin-progress">
      <div className="fin-progress__bar"><span style={{ width: `${percent ?? (collected > 0 ? 100 : 0)}%` }} /></div>
      <div className="fin-progress__text">
        <strong>{formatMoney(collected)}</strong>
        <span>{expected > 0 ? ` / ${formatMoney(expected)} · ${percent}%` : ' đã thu (tự nguyện)'}</span>
      </div>
    </div>
  );
}

export default function FinanceCampaigns() {
  const navigate = useNavigate();
  const { hasPermission } = useFamilyTree();
  const canManage = hasPermission('finance_campaign.manage');
  const { lookups } = useFinanceLookups();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('open');
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(() => financeService.getCampaigns()
    .then(data => { setCampaigns(data); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không tải được đợt thu.')))
    .finally(() => setLoading(false)), []);
  useEffect(() => { load(); }, [load]);

  const openCount = campaigns.filter(item => item.status === CAMPAIGN_STATUS.OPEN).length;
  const visible = campaigns.filter(item => status === 'all' || (status === 'open' ? item.status === CAMPAIGN_STATUS.OPEN : item.status === CAMPAIGN_STATUS.CLOSED));

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fin-page">
        <PageHeader title="Đợt thu & Đóng góp" actions={canManage && (
          <Button icon={<Icon name="plus" />} onClick={() => setFormOpen(true)} disabled={!lookups.funds.length}>Khởi tạo đợt thu</Button>
        )} />
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}
        {!loading && !lookups.funds.length && canManage && <Alert variant="info" style={{ marginBottom: 16 }}>Cần tạo quỹ ở mục <b>Danh mục quỹ</b> trước khi khởi tạo đợt thu.</Alert>}

        <div className="fin-filters">
          <Tabs variant="pill" size="sm" value={status} onChange={setStatus} items={[
            { value: 'open', label: 'Đang thu', count: openCount },
            { value: 'closed', label: 'Đã kết thúc', count: campaigns.length - openCount },
            { value: 'all', label: 'Tất cả', count: campaigns.length },
          ]} />
        </div>

        {loading ? <div className="fin-center"><Spinner label="Đang tải..." /></div> : visible.length === 0 ? (
          <EmptyState icon={<Icon name="flag" size={32} />} title={campaigns.length ? 'Không có đợt thu trong mục này' : 'Chưa có đợt thu'}
            description="Tổ chức thu quỹ thường niên hoặc vận động công đức cho sự kiện, công trình."
            action={canManage && !campaigns.length && lookups.funds.length > 0 && <Button icon={<Icon name="plus" />} onClick={() => setFormOpen(true)}>Khởi tạo đợt thu</Button>} />
        ) : (
          <div className="fin-campaign-grid">
            {visible.map(item => (
              <button key={item.id} type="button" className="fin-campaign" onClick={() => navigate(`/finance/campaigns/${item.id}`)}>
                <header>
                  <h3>{item.name}</h3>
                  <Badge size="sm" dot color={item.status === CAMPAIGN_STATUS.OPEN ? 'success' : 'neutral'}>{item.status === CAMPAIGN_STATUS.OPEN ? 'Đang thu' : 'Đã kết thúc'}</Badge>
                </header>
                <p className="fin-campaign__meta">
                  <Icon name="calendar" size={14} /> {formatDate(item.startDate)}{item.endDate ? ` – ${formatDate(item.endDate)}` : ''}
                  <span>· {item.fundName}</span>
                </p>
                <p className="fin-campaign__meta">
                  {item.targetType === TARGET_TYPE.HOUSEHOLD ? 'Theo hộ' : 'Theo suất đinh'}{item.branchRootName ? ` · Chi ${item.branchRootName}` : ' · Toàn họ'}
                  {item.amountPerUnit ? ` · ${formatMoney(item.amountPerUnit)}/${item.targetType === TARGET_TYPE.HOUSEHOLD ? 'hộ' : 'suất'}` : ' · Tự nguyện'}
                </p>
                <CampaignProgress expected={item.expectedTotal} collected={item.collectedTotal} />
                <div className="fin-campaign__counts">
                  <span className="is-paid">{item.paidCount} đã nộp</span>
                  <span className="is-partial">{item.partialCount} một phần</span>
                  <span>{item.unpaidCount} chưa nộp</span>
                  {item.exemptCount > 0 && <span className="is-exempt">{item.exemptCount} miễn giảm</span>}
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
      {formOpen && (
        <CampaignForm lookups={lookups} onClose={() => setFormOpen(false)} onSaved={result => { setFormOpen(false); navigate(`/finance/campaigns/${result.id}`); }} />
      )}
    </div>
  );
}
