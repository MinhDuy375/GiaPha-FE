import { useEffect, useMemo, useState } from 'react';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import roleGroupService from '../services/roleGroupService';
import Navbar from '../components/Navbar';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, Checkbox, DataTable, Icon, ModalShell, PageHeader, TextField, useFeedback,
} from '../components/ui';

/* ── Modal tạo / sửa nhóm quyền ────────────────────────────── */
function RoleGroupModal({ onClose, onSave, matrix, editingGroup }) {
  const [name, setName] = useState(editingGroup?.name || '');
  const [desc, setDesc] = useState(editingGroup?.description || '');
  const [checkedCodes, setCheckedCodes] = useState(() => new Set(editingGroup?.permissions || []));
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allCodes = useMemo(() => matrix.flatMap(mod => mod.menus.flatMap(menu => menu.permissions.map(p => p.code))), [matrix]);
  const needle = normalizeText(filter);
  const visibleMatrix = useMemo(() => matrix
    .map(mod => ({
      ...mod,
      menus: mod.menus
        .map(menu => ({ ...menu, permissions: needle && !normalizeText(`${mod.name} ${menu.name}`).includes(needle) ? menu.permissions.filter(p => normalizeText(`${p.name} ${p.code}`).includes(needle)) : menu.permissions }))
        .filter(menu => menu.permissions.length > 0),
    }))
    .filter(mod => mod.menus.length > 0), [matrix, needle]);

  const setMany = (codes, checked) => setCheckedCodes(prev => {
    const next = new Set(prev);
    codes.forEach(code => (checked ? next.add(code) : next.delete(code)));
    return next;
  });
  const toggle = code => setMany([code], !checkedCodes.has(code));
  const stateOf = codes => {
    const count = codes.filter(code => checkedCodes.has(code)).length;
    return { checked: codes.length > 0 && count === codes.length, indeterminate: count > 0 && count < codes.length, count };
  };

  const handleSave = async event => {
    event.preventDefault();
    if (!name.trim()) { setError('Tên nhóm quyền không được để trống.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave(name.trim(), desc.trim(), [...checkedCodes]);
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={handleSave}
      size="lg"
      title={editingGroup ? 'Chỉnh sửa nhóm quyền' : 'Tạo nhóm quyền mới'}
      icon={<Icon name="shield" />}
      busy={saving}
      mobileSheet
      footer={<>
        <span className="ui-muted" style={{ marginRight: 'auto', fontSize: '.86rem', alignSelf: 'center' }}>Đã chọn <b style={{ color: 'var(--color-text-primary)' }}>{checkedCodes.size}</b>/{allCodes.length} quyền</span>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!name.trim()}>{editingGroup ? 'Lưu thay đổi' : 'Tạo nhóm quyền'}</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <div className="ui-form-grid">
          <TextField label="Tên nhóm quyền" required value={name} onChange={e => setName(e.target.value)} placeholder="VD: Thư ký gia phả" data-autofocus />
          <TextField label="Mô tả" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Mô tả ngắn về vai trò" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '.85rem', textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--color-text-secondary)' }}>Ma trận phân quyền</strong>
          <span style={{ flex: 1 }} />
          <div style={{ width: 220, maxWidth: '100%' }}>
            <TextField size="sm" icon={<Icon name="search" />} placeholder="Lọc quyền..." value={filter} onChange={e => setFilter(e.target.value)} aria-label="Lọc quyền" />
          </div>
          <Button size="sm" variant="text" color="neutral" onClick={() => setMany(allCodes, true)}>Chọn tất cả</Button>
          <Button size="sm" variant="text" color="neutral" onClick={() => setCheckedCodes(new Set())}>Bỏ chọn</Button>
        </div>

        {visibleMatrix.length === 0 && <p className="ui-muted">Không có quyền phù hợp.</p>}
        {visibleMatrix.map(mod => {
          const moduleCodes = mod.menus.flatMap(menu => menu.permissions.map(p => p.code));
          const moduleState = stateOf(moduleCodes);
          return (
            <section key={mod.id} className="perm-module">
              <div className="perm-module__head">
                <Checkbox label={<b>{mod.name}</b>} checked={moduleState.checked} indeterminate={moduleState.indeterminate} onChange={checked => setMany(moduleCodes, checked)} />
                <Badge size="sm" color={moduleState.count ? 'primary' : 'neutral'} variant="outline">{moduleState.count}/{moduleCodes.length}</Badge>
              </div>
              {mod.menus.map(menu => {
                const codes = menu.permissions.map(p => p.code);
                const menuState = stateOf(codes);
                return (
                  <div key={menu.id} className="perm-menu">
                    <div className="perm-menu__name">
                      <Checkbox size="sm" label={menu.name} checked={menuState.checked} indeterminate={menuState.indeterminate} onChange={checked => setMany(codes, checked)} />
                    </div>
                    <div className="perm-menu__perms">
                      {menu.permissions.map(p => (
                        <Checkbox key={p.code} size="sm" label={p.name} title={p.code} checked={checkedCodes.has(p.code)} onChange={() => toggle(p.code)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </ModalShell>
  );
}

/* ── Main Page ───────────────────────────────────────────────── */
export default function Permissions() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const [roleGroups, setRoleGroups] = useState([]);
  const [matrix, setMatrix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [error, setError] = useState('');

  const canManage = hasPermission('role_group.manage');
  const totalPermissions = matrix.reduce((sum, mod) => sum + mod.menus.reduce((menuSum, menu) => menuSum + menu.permissions.length, 0), 0);

  const loadData = async () => {
    setLoading(true);
    try {
      const [groups, mat] = await Promise.all([
        roleGroupService.getRoleGroups(),
        roleGroupService.getPermissionMatrix(),
      ]);
      setRoleGroups(groups);
      setMatrix(mat);
      setError('');
    } catch (e) {
      setError('Không thể tải dữ liệu phân quyền. ' + (e.response?.data?.message || ''));
    } finally {
      setLoading(false);
    }
  };
  // Tải trong microtask để không setState đồng bộ trong effect.
  useEffect(() => { Promise.resolve().then(loadData); }, []);

  const handleOpenCreate = () => { setEditingGroup(null); setModalOpen(true); };
  const handleOpenEdit = g => { setEditingGroup(g); setModalOpen(true); };

  const handleSave = async (name, desc, codes) => {
    if (editingGroup) {
      await roleGroupService.updateRoleGroup(editingGroup.id, name, desc, codes);
      toast.success('Cập nhật nhóm quyền thành công.');
    } else {
      await roleGroupService.createRoleGroup(name, desc, codes);
      toast.success('Tạo nhóm quyền thành công.');
    }
    await loadData();
  };

  const handleDelete = async group => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa nhóm quyền?',
      message: <>Xóa nhóm quyền <b>{group.name}</b>. Hành động này không thể khôi phục.</>,
      confirmText: 'Xóa nhóm quyền',
      onConfirm: () => roleGroupService.deleteRoleGroup(group.id),
    });
    if (!ok) return;
    toast.success('Đã xóa nhóm quyền.');
    await loadData();
  };

  const columns = [
    {
      key: 'name', title: 'Tên nhóm quyền', sortable: true, mobilePrimary: true,
      render: g => <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="ui-modal__icon" style={{ width: 32, height: 32 }} aria-hidden="true"><Icon name="shield" size={16} /></span>
        <strong>{g.name}</strong>
      </div>,
    },
    { key: 'description', title: 'Mô tả', render: g => g.description || <span className="ui-muted" style={{ fontStyle: 'italic' }}>Chưa có mô tả</span> },
    {
      key: 'permissions', title: 'Số quyền hạn', sortable: true, align: 'center', sortValue: g => g.permissions.length,
      render: g => <Badge size="sm" color={g.permissions.length === totalPermissions && totalPermissions ? 'primary' : 'neutral'} shape="rounded">{g.permissions.length}{totalPermissions ? `/${totalPermissions}` : ''} quyền</Badge>,
    },
    ...(canManage ? [{
      key: 'actions', title: '', align: 'right',
      render: g => <div className="ui-actions-cell">
        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Chỉnh sửa" onClick={() => handleOpenEdit(g)} />
        <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => handleDelete(g)} />
      </div>,
    }] : []),
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content">
        <PageHeader
          title="Phân quyền dòng họ"
          actions={canManage && <Button icon={<Icon name="plus" />} onClick={handleOpenCreate}>Tạo nhóm quyền</Button>}
        />

        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={loadData}>Thử lại</Button>}>{error}</Alert>}

        <DataTable
          columns={columns}
          data={roleGroups}
          loading={loading}
          onRowClick={canManage ? handleOpenEdit : undefined}
          emptyTitle="Chưa có nhóm quyền nào"
          emptyAction={canManage && <Button size="sm" icon={<Icon name="plus" />} onClick={handleOpenCreate}>Tạo nhóm quyền</Button>}
        />
      </main>

      {modalOpen && (
        <RoleGroupModal
          key={editingGroup?.id || 'new'}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          matrix={matrix}
          editingGroup={editingGroup}
        />
      )}
    </div>
  );
}
