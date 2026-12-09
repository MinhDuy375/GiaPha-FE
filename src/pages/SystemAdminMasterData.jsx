import { useEffect, useMemo, useState } from 'react';
import SystemAdminLayout from '../components/SystemAdminLayout';
import systemAdminService from '../services/systemAdminService';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, EmptyState, Icon, ModalShell, PageHeader, Spinner, TextField, useFeedback,
} from '../components/ui';
import '../styles/systemAdmin.css';

const emptyValue = { name: '', dataValue: '', dataDescription: '' };

function Dialog({ title, saving, error, submitLabel, onClose, onSubmit, children }) {
  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={event => { event.preventDefault(); onSubmit(); }}
      title={title}
      icon={<Icon name="database" />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving}>{submitLabel}</Button>
      </>}
    >
      <div className="ui-form-grid">
        {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
        {children}
      </div>
    </ModalShell>
  );
}

function ValueFields({ value, onChange, autoFocus }) {
  const update = (key, next) => onChange({ ...value, [key]: next });
  return <>
    <TextField label="Tên hiển thị" required maxLength={30} value={value.name} onChange={event => update('name', event.target.value)} data-autofocus={autoFocus || undefined} />
    <TextField label="Mã giá trị (DataValue)" required maxLength={30} value={value.dataValue} onChange={event => update('dataValue', event.target.value)} />
    <TextField fieldClassName="ui-span-all" label="Mô tả" maxLength={191} value={value.dataDescription} onChange={event => update('dataDescription', event.target.value)} />
  </>;
}

export default function SystemAdminMasterData() {
  const { toast, confirm } = useFeedback();
  const [rows, setRows] = useState([]);
  const [dialog, setDialog] = useState(null); // { kind: 'type' | 'rename' | 'value', ... }
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const groups = useMemo(() => {
    const byKey = new Map();
    for (const row of rows) {
      if (!byKey.has(row.dataKey)) byKey.set(row.dataKey, { dataKey: row.dataKey, typeName: row.typeName, values: [] });
      byKey.get(row.dataKey).values.push(row);
    }
    const keyword = normalizeText(search);
    return [...byKey.values()].filter(group => !keyword
      || normalizeText(group.dataKey).includes(keyword)
      || normalizeText(group.typeName).includes(keyword)
      || group.values.some(value => normalizeText(value.name).includes(keyword)));
  }, [rows, search]);

  const load = () => systemAdminService.getMasterData()
    .then(data => { setRows(data); setError(''); })
    .catch(exception => setError(exception.response?.data?.message || 'Không thể tải Master Data.'))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const openDialog = next => { setDialogError(''); setDialog(next); };

  const run = async (action, successMessage) => {
    setSaving(true); setDialogError('');
    try {
      await action();
      await load();
      toast.success(successMessage);
      setDialog(null);
    } catch (exception) {
      setDialogError(exception.response?.data?.message || 'Không thể lưu Master Data.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (title, message, action, successMessage) => {
    const ok = await confirm({ variant: 'danger', title, message, confirmText: 'Xóa', onConfirm: action });
    if (!ok) return;
    toast.success(successMessage);
    await load();
  };

  const submitDialog = () => {
    if (dialog.kind === 'type') {
      return run(() => systemAdminService.createMasterDataType({ dataKey: dialog.dataKey, typeName: dialog.typeName, firstValue: dialog.value }), 'Đã tạo loại dữ liệu.');
    }
    if (dialog.kind === 'rename') {
      return run(() => systemAdminService.renameMasterDataType(dialog.dataKey, dialog.typeName), 'Đã đổi tên loại dữ liệu.');
    }
    return dialog.id
      ? run(() => systemAdminService.updateMasterDataValue(dialog.id, dialog.value), 'Đã cập nhật giá trị.')
      : run(() => systemAdminService.createMasterDataValue(dialog.dataKey, dialog.value), 'Đã thêm giá trị.');
  };

  const patchDialog = patch => setDialog(current => ({ ...current, ...patch }));

  const valueColumns = group => [
    { key: 'name', title: 'Tên', sortable: true, mobilePrimary: true },
    { key: 'dataValue', title: 'DataValue', sortable: true, render: value => <code>{value.dataValue}</code> },
    { key: 'dataDescription', title: 'Mô tả', render: value => <span className="sa-muted">{value.dataDescription || '—'}</span> },
    {
      key: 'actions', title: '', align: 'right',
      render: value => <div className="ui-actions-cell">
        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => openDialog({ kind: 'value', dataKey: group.dataKey, typeName: group.typeName, id: value.id, value: { name: value.name, dataValue: value.dataValue, dataDescription: value.dataDescription || '' } })} />
        <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => remove('Xóa giá trị?', <>Xóa giá trị <b>{value.name}</b>. Dữ liệu sẽ được xóa mềm.</>, () => systemAdminService.deleteMasterDataValue(value.id), 'Đã xóa giá trị.')} />
      </div>,
    },
  ];

  return (
    <SystemAdminLayout>
      <PageHeader
        title="Master Data"
        actions={<Button icon={<Icon name="plus" />} onClick={() => openDialog({ kind: 'type', dataKey: '', typeName: '', value: emptyValue })}>Thêm loại dữ liệu</Button>}
      />
      {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}
      <div className="sa-search">
        <TextField icon={<Icon name="search" />} placeholder="Tìm theo mã loại, tên loại hoặc giá trị..." value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm Master Data" />
      </div>

      {loading ? <div className="card" style={{ padding: 30, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải Master Data" /></div>
        : groups.length === 0 ? <div className="card"><EmptyState title={search ? 'Không có loại dữ liệu phù hợp' : 'Chưa có loại dữ liệu'} /></div>
          : (
            <div className="sa-md-grid">
              {groups.map(group => (
                <DataTable
                  key={group.dataKey}
                  columns={valueColumns(group)}
                  data={group.values}
                  dense
                  mobileLayout="scroll"
                  emptyTitle="Chưa có giá trị"
                  toolbar={<>
                    <div style={{ minWidth: 0 }}>
                      <h2 style={{ margin: '0 0 4px', fontSize: '1rem', color: 'var(--color-text-primary)' }}>{group.typeName}</h2>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <Badge size="sm" shape="rounded" color="secondary" variant="outline">{group.dataKey}</Badge>
                        <span className="sa-md-count">{group.values.length} giá trị</span>
                      </div>
                    </div>
                    <span style={{ flex: 1 }} />
                    <div className="ui-actions-cell">
                      <Button size="sm" variant="soft" icon={<Icon name="plus" />} onClick={() => openDialog({ kind: 'value', dataKey: group.dataKey, typeName: group.typeName, id: null, value: emptyValue })}>Giá trị</Button>
                      <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Đổi tên loại" onClick={() => openDialog({ kind: 'rename', dataKey: group.dataKey, typeName: group.typeName })} />
                      <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa loại" onClick={() => remove('Xóa loại dữ liệu?', <>Xóa loại <b>{group.typeName}</b> và toàn bộ giá trị của loại này. Dữ liệu sẽ được xóa mềm.</>, () => systemAdminService.deleteMasterDataType(group.dataKey), 'Đã xóa loại dữ liệu.')} />
                    </div>
                  </>}
                />
              ))}
            </div>
          )}

      {dialog?.kind === 'type' && (
        <Dialog title="Thêm loại dữ liệu" saving={saving} error={dialogError} submitLabel="Tạo loại" onClose={() => setDialog(null)} onSubmit={submitDialog}>
          <TextField label="Mã loại (DataKey)" required maxLength={10} pattern="[A-Za-z0-9_]+" placeholder="VD: ETHNICITY" value={dialog.dataKey} onChange={event => patchDialog({ dataKey: event.target.value.toUpperCase() })} helperText="Chỉ gồm chữ, số, dấu gạch dưới." data-autofocus />
          <TextField label="Tên loại" required maxLength={30} value={dialog.typeName} onChange={event => patchDialog({ typeName: event.target.value })} />
          <p className="ui-span-all sa-dialog-note"><b>Giá trị đầu tiên</b></p>
          <ValueFields value={dialog.value} onChange={value => patchDialog({ value })} />
        </Dialog>
      )}
      {dialog?.kind === 'rename' && (
        <Dialog title={`Đổi tên loại ${dialog.dataKey}`} saving={saving} error={dialogError} submitLabel="Lưu" onClose={() => setDialog(null)} onSubmit={submitDialog}>
          <TextField fieldClassName="ui-span-all" label="Tên loại" required maxLength={30} value={dialog.typeName} onChange={event => patchDialog({ typeName: event.target.value })} data-autofocus />
        </Dialog>
      )}
      {dialog?.kind === 'value' && (
        <Dialog title={`${dialog.id ? 'Sửa' : 'Thêm'} giá trị · ${dialog.typeName}`} saving={saving} error={dialogError} submitLabel={dialog.id ? 'Cập nhật' : 'Thêm giá trị'} onClose={() => setDialog(null)} onSubmit={submitDialog}>
          <ValueFields value={dialog.value} onChange={value => patchDialog({ value })} autoFocus />
          {dialog.id && <Alert className="ui-span-all" variant="warning" compact>Hệ thống dùng DataValue làm mã cố định (VD giới tính 0/1/2, kiểu lặp 0/1/2). Chỉ nên đổi tên hiển thị.</Alert>}
        </Dialog>
      )}
    </SystemAdminLayout>
  );
}
