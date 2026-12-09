import { useEffect, useMemo, useState } from 'react';
import SystemAdminLayout from '../components/SystemAdminLayout';
import MenuIcon from '../components/MenuIcon';
import { MENU_ICONS } from '../utils/menuIcons';
import systemAdminService from '../services/systemAdminService';
import {
  Alert, Badge, Button, DataTable, Icon, ModalShell, PageHeader, Select, TextField, useFeedback,
} from '../components/ui';
import '../styles/systemAdmin.css';

const emptyForm = { name: '', alias: '', icon: 'menu', moduleId: '', parentId: '', sortOrder: 10 };
const ICON_OPTIONS = Object.entries(MENU_ICONS).map(([key, icon]) => ({
  value: key,
  label: icon.label,
  description: key,
  icon: <MenuIcon name={key} className="" size={18} />,
}));

function MenuForm({ menu, modules, parents, saving, error, onClose, onSave }) {
  const [form, setForm] = useState(() => menu ? {
    name: menu.name,
    alias: menu.alias || '',
    icon: menu.icon || 'menu',
    moduleId: menu.moduleId,
    parentId: menu.parentId || '',
    sortOrder: menu.sortOrder,
  } : emptyForm);
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = event => {
    event.preventDefault();
    onSave({ ...form, parentId: form.parentId || null, sortOrder: Number(form.sortOrder) || 0 });
  };
  const hasChildren = menu && !menu.parentId && menu.childCount > 0;

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={submit}
      title={menu ? 'Chỉnh sửa menu' : 'Thêm menu'}
      icon={<MenuIcon name={form.icon} className="" size={20} />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!form.name.trim() || !form.moduleId}>{menu ? 'Cập nhật' : 'Thêm menu'}</Button>
      </>}
    >
      <div className="ui-form-grid">
        {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
        <TextField label="Tên menu" required value={form.name} onChange={event => update('name', event.target.value)} data-autofocus />
        <TextField label="Alias / mã định tuyến" value={form.alias} onChange={event => update('alias', event.target.value)} placeholder="vd: members" />
        <Select
          fieldClassName="ui-span-all"
          label="Biểu tượng"
          searchable
          searchPlaceholder="Tìm theo tên hoặc mã..."
          options={ICON_OPTIONS}
          value={form.icon}
          onChange={value => update('icon', value)}
        />
        <Select
          label="Module"
          required
          placeholder="Chọn module"
          options={modules.map(module => ({ value: module.id, label: module.name }))}
          value={form.moduleId}
          onChange={value => update('moduleId', value)}
        />
        <Select
          label="Menu cha"
          clearable
          disabled={hasChildren}
          placeholder="Không có — tạo menu cha"
          options={parents.filter(parent => parent.id !== menu?.id).map(parent => ({ value: parent.id, label: parent.name, icon: <MenuIcon name={parent.icon} className="" size={16} /> }))}
          value={form.parentId}
          onChange={value => update('parentId', value)}
          helperText={hasChildren ? 'Menu này đang có menu con nên giữ ở cấp cha.' : undefined}
        />
        <TextField label="Thứ tự" type="number" min="0" value={form.sortOrder} onChange={event => update('sortOrder', event.target.value)} helperText="Số nhỏ hiển thị trước." />
      </div>
    </ModalShell>
  );
}

export default function SystemAdminMenus() {
  const { toast, confirm } = useFeedback();
  const [menus, setMenus] = useState([]);
  const [modules, setModules] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState('');

  const load = () => Promise.all([systemAdminService.getMenus(), systemAdminService.getMenuModules()])
    .then(([menuRows, moduleRows]) => { setMenus(menuRows); setModules(moduleRows); setError(''); })
    .catch(exception => setError(exception.response?.data?.message || 'Không thể tải cấu trúc menu.'))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const openForm = menu => { setEditing(menu); setFormError(''); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); };

  const save = async payload => {
    setSaving(true); setFormError('');
    try {
      if (editing) await systemAdminService.updateMenu(editing.id, payload);
      else await systemAdminService.createMenu(payload);
      toast.success(editing ? 'Đã cập nhật menu.' : 'Đã thêm menu.');
      closeForm();
      await load();
    } catch (exception) {
      setFormError(exception.response?.data?.message || 'Không thể lưu menu.');
    } finally { setSaving(false); }
  };

  const remove = async menu => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa menu?',
      message: <>Xóa menu <b>{menu.name}</b>. Người dùng sẽ không thấy mục này trên thanh menu.</>,
      confirmText: 'Xóa',
      onConfirm: () => systemAdminService.deleteMenu(menu.id),
    });
    if (!ok) return;
    toast.success('Đã xóa menu.');
    await load();
  };

  const parents = useMemo(() => menus.filter(menu => !menu.parentId).sort((a, b) => a.sortOrder - b.sortOrder), [menus]);
  // Danh sách phẳng giữ thứ tự cha → các con.
  const rows = useMemo(() => parents
    .filter(parent => !moduleFilter || String(parent.moduleId) === String(moduleFilter))
    .flatMap(parent => [
      { ...parent, isChild: false },
      ...menus.filter(menu => menu.parentId === parent.id).sort((a, b) => a.sortOrder - b.sortOrder).map(child => ({ ...child, isChild: true })),
    ]), [menus, parents, moduleFilter]);

  const columns = [
    {
      key: 'name', title: 'Tên menu', mobilePrimary: true,
      render: menu => <span className="sa-menu-name" style={{ paddingLeft: menu.isChild ? 26 : 0 }}>
        {menu.isChild && <span className="ui-muted" aria-hidden="true">└</span>}
        <span className="sa-icon-badge"><MenuIcon name={menu.icon} className="" size={16} /></span>{menu.name}
      </span>,
    },
    { key: 'level', title: 'Cấp', render: menu => <Badge size="sm" shape="rounded" color={menu.isChild ? 'neutral' : 'primary'} variant={menu.isChild ? 'outline' : 'soft'}>{menu.isChild ? 'Menu con' : `Menu cha${menu.childCount ? ` · ${menu.childCount}` : ''}`}</Badge> },
    { key: 'moduleName', title: 'Module' },
    { key: 'alias', title: 'Alias', render: menu => <code>{menu.alias || '—'}</code> },
    { key: 'icon', title: 'Biểu tượng', hideOnMobile: true, render: menu => <code>{menu.icon || '—'}</code> },
    { key: 'sortOrder', title: 'Thứ tự', align: 'center' },
    {
      key: 'actions', title: '', align: 'right',
      render: menu => <div className="ui-actions-cell">
        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => openForm(menu)} />
        {(menu.isChild || menu.childCount === 0)
          ? <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => remove(menu)} />
          : <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="trash" />} title="Xóa các menu con trước" disabled />}
      </div>,
    },
  ];

  return (
    <SystemAdminLayout>
      <PageHeader
        title="Quản lý menu"
        actions={<Button icon={<Icon name="plus" />} onClick={() => openForm(null)}>Thêm menu</Button>}
      />
      {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}

      <DataTable
        className="sa-menu-table"
        columns={columns}
        data={rows}
        loading={loading}
        rowClassName={menu => (menu.isChild ? '' : 'sa-row-parent')}
        dense
        emptyTitle="Chưa có menu"
        emptyAction={<Button size="sm" icon={<Icon name="plus" />} onClick={() => openForm(null)}>Thêm menu</Button>}
        toolbar={<>
          <div style={{ width: 240 }}>
            <Select size="sm" clearable placeholder="Mọi module" options={modules.map(module => ({ value: module.id, label: module.name }))} value={moduleFilter} onChange={setModuleFilter} />
          </div>
          <span className="ui-muted" style={{ fontSize: '.84rem' }}>{parents.length} menu cha · {menus.length - parents.length} menu con</span>
        </>}
      />
      {formOpen && <MenuForm menu={editing} modules={modules} parents={parents} saving={saving} error={formError} onClose={closeForm} onSave={save} />}
    </SystemAdminLayout>
  );
}
