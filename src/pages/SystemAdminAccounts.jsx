import { useEffect, useMemo, useState } from 'react';
import SystemAdminLayout from '../components/SystemAdminLayout';
import systemAdminService from '../services/systemAdminService';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, Icon, ModalShell, PageHeader, Switch, TextField, useFeedback,
} from '../components/ui';

const blankForm = { email: '', fullName: '', password: '', isActive: true };

export default function SystemAdminAccounts() {
  const { toast } = useFeedback();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setAccounts(await systemAdminService.getAccounts());
      setError('');
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể tải tài khoản quản trị.');
    } finally {
      setLoading(false);
    }
  };
  // Tải trong microtask để không setState đồng bộ trong effect.
  useEffect(() => { Promise.resolve().then(load); }, []);

  const openCreate = () => { setEditing(null); setForm(blankForm); setFormError(''); setModalOpen(true); };
  const openEdit = account => {
    setEditing(account);
    setForm({ email: account.email, fullName: account.fullName, password: '', isActive: account.isActive });
    setFormError('');
    setModalOpen(true);
  };
  const setField = field => value => setForm(current => ({ ...current, [field]: value }));

  const save = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = { ...form, password: form.password || null };
      if (editing) await systemAdminService.updateAccount(editing.id, payload);
      else await systemAdminService.createAccount(payload);
      toast.success(editing ? 'Đã cập nhật tài khoản quản trị.' : 'Đã tạo tài khoản quản trị.');
      setModalOpen(false);
      await load();
    } catch (exception) {
      setFormError(exception.response?.data?.message || 'Không thể lưu tài khoản quản trị.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const needle = normalizeText(search);
    return needle ? accounts.filter(account => normalizeText(`${account.fullName} ${account.email}`).includes(needle)) : accounts;
  }, [accounts, search]);

  const columns = [
    { key: 'fullName', title: 'Họ tên', sortable: true, mobilePrimary: true, render: account => <strong>{account.fullName}</strong> },
    { key: 'email', title: 'Email', sortable: true },
    { key: 'isActive', title: 'Trạng thái', sortable: true, sortValue: account => (account.isActive ? 0 : 1), render: account => <Badge dot color={account.isActive ? 'success' : 'error'}>{account.isActive ? 'Đang hoạt động' : 'Đã khóa'}</Badge> },
    { key: 'createdAt', title: 'Ngày tạo', sortable: true, sortValue: account => new Date(account.createdAt).getTime(), render: account => new Date(account.createdAt).toLocaleDateString('vi-VN') },
    { key: 'actions', title: '', align: 'right', render: account => <Button size="sm" variant="text" color="neutral" icon={<Icon name="edit" />} onClick={() => openEdit(account)}>Sửa</Button> },
  ];

  return (
    <SystemAdminLayout>
      <PageHeader
        title="Tài khoản quản trị viên"
        actions={<Button icon={<Icon name="plus" />} onClick={openCreate}>Tạo tài khoản QTV</Button>}
      />
      {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{error}</Alert>}

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        pageSize={20}
        onRowClick={openEdit}
        emptyTitle={search ? 'Không tìm thấy tài khoản' : 'Chưa có tài khoản QTV nào'}
        emptyAction={!search && <Button size="sm" icon={<Icon name="plus" />} onClick={openCreate}>Tạo tài khoản</Button>}
        toolbar={<div style={{ width: 300, maxWidth: '100%' }}>
          <TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm theo tên, email" value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm tài khoản" />
        </div>}
      />

      <ModalShell
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        as="form"
        onSubmit={save}
        title={editing ? 'Cập nhật tài khoản' : 'Tạo tài khoản QTV'}
        icon={<Icon name="user-shield" />}
        busy={saving}
        mobileSheet
        footer={<>
          <Button variant="outline" color="neutral" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</Button>
          <Button type="submit" loading={saving}>{editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}</Button>
        </>}
      >
        <div className="ui-stack">
          {formError && <Alert variant="error" compact>{formError}</Alert>}
          <TextField label="Họ tên" required maxLength={100} value={form.fullName} onChange={event => setField('fullName')(event.target.value)} icon={<Icon name="user" />} data-autofocus />
          <TextField label="Email đăng nhập" type="email" required maxLength={255} value={form.email} onChange={event => setField('email')(event.target.value)} autoComplete="off" />
          <TextField
            label={editing ? 'Mật khẩu mới' : 'Mật khẩu tạm thời'}
            type="password"
            autoComplete="new-password"
            required={!editing}
            minLength={8}
            maxLength={100}
            value={form.password}
            onChange={event => setField('password')(event.target.value)}
            icon={<Icon name="lock" />}
            helperText={editing ? 'Để trống nếu không đổi. Tối thiểu 8 ký tự.' : 'Tối thiểu 8 ký tự.'}
          />
          <Switch label="Tài khoản đang hoạt động" description="Tắt để khóa đăng nhập." checked={form.isActive} onChange={setField('isActive')} />
        </div>
      </ModalShell>
    </SystemAdminLayout>
  );
}
