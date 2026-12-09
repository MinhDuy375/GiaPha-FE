import { useEffect, useMemo, useState } from 'react';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import userService from '../services/userService';
import roleGroupService from '../services/roleGroupService';
import Navbar from '../components/Navbar';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, Icon, ModalShell, PageHeader, Select, Tabs, TextField, useFeedback,
} from '../components/ui';

const displayName = u => u.fullName || u.username;

/* ── Modal đổi vai trò ──────────────────────────────────────── */
function EditRoleModal({ onClose, onSave, user, roleGroups }) {
  const [roleGroupId, setRoleGroupId] = useState(user.roleGroupId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (event) => {
    event.preventDefault();
    if (!roleGroupId) { setError('Vui lòng chọn vai trò.'); return; }
    setSaving(true); setError('');
    try { await onSave(user, roleGroupId); onClose(); }
    catch (e) { setError(e.response?.data?.message || 'Có lỗi xảy ra.'); }
    finally { setSaving(false); }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={handleSave}
      size="sm"
      title="Đổi vai trò"
      icon={<Icon name="shield" />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!roleGroupId || roleGroupId === user.roleGroupId}>Cập nhật</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <Select
          label="Vai trò trong dòng họ"
          required
          placeholder="Chọn vai trò"
          options={roleGroups.map(rg => ({ value: rg.id, label: rg.name, description: rg.id === user.roleGroupId ? 'Vai trò hiện tại' : rg.description }))}
          value={roleGroupId}
          onChange={setRoleGroupId}
        />
      </div>
    </ModalShell>
  );
}

/* ── Trang chính ────────────────────────────────────────────── */
export default function Users() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canManage = hasPermission('user.manage');

  const [users, setUsers] = useState([]);
  const [roleGroups, setRoleGroups] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRole, setFilterRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingUser, setEditingUser] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [userData, groupData] = await Promise.all([userService.getUsers(), roleGroupService.getRoleGroups()]);
      setUsers(userData); setRoleGroups(groupData); setError('');
    } catch (e) {
      setError(e.response?.data?.message || 'Không thể tải danh sách người dùng.');
    } finally { setLoading(false); }
  };
  // Tải trong microtask để không setState đồng bộ trong effect.
  useEffect(() => { Promise.resolve().then(load); }, []);

  const filtered = useMemo(() => {
    const needle = normalizeText(search);
    return users.filter(u => {
      const matchSearch = !needle || normalizeText(`${u.fullName} ${u.username} ${u.email}`).includes(needle);
      const matchStatus = filterStatus === 'all'
        || (filterStatus === 'active' && u.isActive)
        || (filterStatus === 'locked' && !u.isActive);
      const matchRole = !filterRole || String(u.roleGroupId) === String(filterRole);
      return matchSearch && matchStatus && matchRole;
    });
  }, [users, search, filterStatus, filterRole]);

  const activeCount = users.filter(u => u.isActive).length;
  const hasFilter = Boolean(search || filterStatus !== 'all' || filterRole);
  const resetFilter = () => { setSearch(''); setFilterStatus('all'); setFilterRole(''); };

  const handleUpdateRole = async (user, roleGroupId) => {
    await userService.updateUserRole(user.id, roleGroupId);
    toast.success(`Đã cập nhật vai trò cho ${displayName(user)}.`);
    await load();
  };

  const handleToggleStatus = async (u) => {
    const locking = u.isActive;
    let result;
    const ok = await confirm({
      variant: locking ? 'warning' : 'success',
      title: locking ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?',
      message: locking
        ? <><b>{displayName(u)}</b> sẽ không đăng nhập vào dòng họ được cho tới khi mở khóa.</>
        : <><b>{displayName(u)}</b> sẽ đăng nhập lại được.</>,
      confirmText: locking ? 'Khóa' : 'Mở khóa',
      onConfirm: async () => { result = await userService.updateUserStatus(u.userId, !u.isActive); },
    });
    if (!ok) return;
    toast.success(result?.message || (locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.'));
    await load();
  };

  const handleRemove = async (u) => {
    let result;
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa khỏi dòng họ?',
      message: <>Xóa <b>{displayName(u)}</b> khỏi dòng họ. Hành động này không thể hoàn tác.</>,
      confirmText: 'Xóa',
      onConfirm: async () => { result = await userService.removeUser(u.id); },
    });
    if (!ok) return;
    toast.success(result?.message || 'Đã xóa người dùng khỏi dòng họ.');
    await load();
  };

  const columns = [
    {
      key: 'fullName', title: 'Người dùng', sortable: true, mobilePrimary: true, sortValue: displayName,
      render: u => <div><div style={{ fontWeight: 700 }}>{u.fullName || '—'}</div><div className="ui-muted" style={{ fontSize: '.78rem' }}>@{u.username}</div></div>,
    },
    { key: 'email', title: 'Email', sortable: true, render: u => <span style={{ color: 'var(--color-text-secondary)' }}>{u.email}</span> },
    { key: 'roleGroupName', title: 'Vai trò', sortable: true, render: u => u.roleGroupName ? <Badge color="primary" shape="rounded" size="sm">{u.roleGroupName}</Badge> : '—' },
    { key: 'joinedAt', title: 'Ngày tham gia', sortable: true, sortValue: u => new Date(u.joinedAt).getTime(), render: u => new Date(u.joinedAt).toLocaleDateString('vi-VN') },
    {
      key: 'isActive', title: 'Trạng thái', sortable: true, sortValue: u => (u.isActive ? 0 : 1),
      render: u => <Badge color={u.isActive ? 'success' : 'error'} dot>{u.isActive ? 'Hoạt động' : 'Đã khóa'}</Badge>,
    },
    ...(canManage ? [{
      key: 'actions', title: '', align: 'right',
      render: u => <div className="ui-actions-cell">
        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Đổi vai trò" onClick={() => setEditingUser(u)} />
        <Button
          size="sm" variant="text" color={u.isActive ? 'warning' : 'success'} iconOnly
          icon={<Icon name={u.isActive ? 'lock' : 'unlock'} />}
          title={u.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
          onClick={() => handleToggleStatus(u)}
        />
        <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa khỏi dòng họ" onClick={() => handleRemove(u)} />
      </div>,
    }] : []),
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content">
        <PageHeader
          title="Quản lý người dùng"
          actions={<Button variant="outline" color="neutral" icon={<Icon name="refresh" />} onClick={load} loading={loading}>Làm mới</Button>}
        />

        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{error}</Alert>}

        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          pageSize={20}
          emptyTitle={hasFilter ? 'Không tìm thấy người dùng phù hợp' : 'Dòng họ chưa có tài khoản nào'}
          emptyDescription={hasFilter ? 'Thử từ khóa khác hoặc bỏ bớt bộ lọc.' : undefined}
          emptyAction={hasFilter && <Button size="sm" variant="outline" onClick={resetFilter}>Xóa bộ lọc</Button>}
          toolbar={<>
            <Tabs
              variant="pill"
              size="sm"
              value={filterStatus}
              onChange={setFilterStatus}
              aria-label="Lọc trạng thái"
              items={[
                { value: 'all', label: 'Tất cả', count: users.length },
                { value: 'active', label: 'Hoạt động', count: activeCount },
                { value: 'locked', label: 'Đã khóa', count: users.length - activeCount },
              ]}
            />
            <span style={{ flex: 1 }} />
            <div style={{ width: 190, maxWidth: '100%' }}>
              <Select size="sm" clearable placeholder="Mọi vai trò" options={roleGroups.map(rg => ({ value: rg.id, label: rg.name }))} value={filterRole} onChange={setFilterRole} />
            </div>
            <div style={{ width: 240, maxWidth: '100%' }}>
              <TextField
                size="sm"
                icon={<Icon name="search" />}
                placeholder="Tên, username, email..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Tìm người dùng"
                suffix={search && <button type="button" className="ui-select__clear" onClick={() => setSearch('')} aria-label="Xóa từ khóa"><Icon name="close" size={14} /></button>}
              />
            </div>
          </>}
        />
      </main>

      {editingUser && (
        <EditRoleModal
          key={editingUser.id}
          onClose={() => setEditingUser(null)}
          onSave={handleUpdateRole}
          user={editingUser}
          roleGroups={roleGroups}
        />
      )}
    </div>
  );
}
