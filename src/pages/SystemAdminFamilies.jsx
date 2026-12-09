import { useEffect, useMemo, useState } from 'react';
import SystemAdminLayout from '../components/SystemAdminLayout';
import systemAdminService from '../services/systemAdminService';
import {
  Alert, Badge, Button, Checkbox, EmptyState, Icon, PageHeader, Select, Spinner, Tabs, useFeedback,
} from '../components/ui';

const sameSet = (a = [], b = []) => a.length === b.length && a.every(code => b.includes(code));

export default function SystemAdminFamilies() {
  const { toast, confirm } = useFeedback();
  const [families, setFamilies] = useState([]);
  const [familyId, setFamilyId] = useState('');
  const [groups, setGroups] = useState([]);
  const [savedGroups, setSavedGroups] = useState([]);
  const [groupId, setGroupId] = useState('');
  const [matrix, setMatrix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([systemAdminService.getFamilies(), systemAdminService.getPermissionMatrix()])
      .then(([familyList, permissionMatrix]) => {
        setFamilies(familyList);
        setFamilyId(familyList[0]?.id || '');
        setMatrix(permissionMatrix);
      })
      .catch(exception => setError(exception.response?.data?.message || 'Không thể tải dữ liệu gia phả.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!familyId) return undefined;
    let active = true;
    Promise.resolve().then(() => active && setGroupsLoading(true));
    systemAdminService.getFamilyRoleGroups(familyId)
      .then(data => {
        if (!active) return;
        setGroups(data);
        setSavedGroups(data);
        setGroupId(data[0]?.id || '');
        setError('');
      })
      .catch(exception => {
        if (active) setError(exception.response?.data?.message || 'Không thể tải nhóm quyền của gia phả.');
      })
      .finally(() => active && setGroupsLoading(false));
    return () => { active = false; };
  }, [familyId]);

  const selectedGroup = groups.find(group => group.id === groupId);
  const savedGroup = savedGroups.find(group => group.id === groupId);
  const selectedPermissions = useMemo(() => new Set(selectedGroup?.permissions || []), [selectedGroup]);
  const dirtyGroupIds = groups.filter(group => !sameSet(group.permissions, savedGroups.find(saved => saved.id === group.id)?.permissions)).map(group => group.id);
  const isDirty = dirtyGroupIds.includes(groupId);
  const totalPermissions = matrix.reduce((sum, module) => sum + module.menus.reduce((menuSum, menu) => menuSum + menu.permissions.length, 0), 0);

  const setGroupPermissions = updater => {
    setGroups(current => current.map(group => {
      if (group.id !== groupId) return group;
      const permissions = new Set(group.permissions);
      updater(permissions);
      return { ...group, permissions: [...permissions] };
    }));
  };
  const togglePermission = code => setGroupPermissions(permissions => (permissions.has(code) ? permissions.delete(code) : permissions.add(code)));
  const setMany = (codes, checked) => setGroupPermissions(permissions => codes.forEach(code => (checked ? permissions.add(code) : permissions.delete(code))));

  const confirmDiscard = async () => dirtyGroupIds.length === 0 || confirm({
    variant: 'warning',
    title: 'Bỏ thay đổi chưa lưu?',
    message: `Có ${dirtyGroupIds.length} nhóm quyền đã sửa nhưng chưa lưu.`,
    confirmText: 'Bỏ thay đổi',
    cancelText: 'Ở lại',
  });

  const changeFamily = async value => {
    if (!value || value === familyId || !(await confirmDiscard())) return;
    setGroups([]); setSavedGroups([]); setGroupId('');
    setFamilyId(value);
  };

  const save = async () => {
    if (!familyId || !groupId || !selectedGroup) return;
    setSaving(true);
    try {
      await systemAdminService.updateFamilyRolePermissions(familyId, groupId, selectedGroup.permissions);
      setSavedGroups(current => current.map(group => (group.id === groupId ? { ...group, permissions: selectedGroup.permissions } : group)));
      toast.success(`Đã cập nhật quyền cho nhóm "${selectedGroup.name}".`);
    } catch (exception) {
      toast.error(exception.response?.data?.message || 'Không thể cập nhật quyền.');
    } finally {
      setSaving(false);
    }
  };

  const undo = () => setGroups(current => current.map(group => (group.id === groupId ? { ...group, permissions: savedGroup?.permissions || [] } : group)));

  const currentFamily = families.find(family => family.id === familyId);

  return (
    <SystemAdminLayout>
      <PageHeader title="Quản lý gia phả" />
      {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}

      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        {loading ? <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải gia phả" /></div>
          : families.length === 0 ? <EmptyState icon={<Icon name="tree" size={28} />} title="Chưa có gia phả trong hệ thống" />
            : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
                <div style={{ flex: '1 1 320px', maxWidth: 560 }}>
                  <Select
                    label="Chọn gia phả"
                    searchable
                    options={families.map(family => ({ value: family.id, label: family.name, description: `${Number(family.memberCount).toLocaleString('vi-VN')} thành viên · ${Number(family.userCount).toLocaleString('vi-VN')} tài khoản` }))}
                    value={familyId}
                    onChange={changeFamily}
                  />
                </div>
                {currentFamily && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingBottom: 8 }}>
                    <Badge color="primary" shape="rounded" icon={<Icon name="users" />}>{Number(currentFamily.memberCount).toLocaleString('vi-VN')} thành viên</Badge>
                    <Badge color="secondary" shape="rounded" icon={<Icon name="user" />}>{Number(currentFamily.userCount).toLocaleString('vi-VN')} tài khoản</Badge>
                    <Badge color="neutral" shape="rounded" icon={<Icon name="calendar" />}>Tạo {new Date(currentFamily.createdAt).toLocaleDateString('vi-VN')}</Badge>
                  </div>
                )}
              </div>
            )}
      </div>

      {!loading && families.length > 0 && (
        <div className="card" style={{ padding: 20 }}>
          {groupsLoading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 30, color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải nhóm quyền" /></div>
            : groups.length === 0 ? <EmptyState icon={<Icon name="shield" size={28} />} title="Gia phả này chưa có nhóm quyền" />
              : (
                <>
                  <Tabs
                    variant="pill"
                    value={groupId}
                    onChange={setGroupId}
                    aria-label="Nhóm quyền"
                    items={groups.map(group => ({
                      value: group.id,
                      label: dirtyGroupIds.includes(group.id) ? `${group.name} •` : group.name,
                      count: group.permissions.length,
                    }))}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '16px 0' }}>
                    <span className="ui-muted" style={{ fontSize: '.88rem' }}>Đã cấp <b style={{ color: 'var(--color-text-primary)' }}>{selectedPermissions.size}</b> / {totalPermissions} quyền</span>
                    {isDirty && <Badge color="warning" dot size="sm">Chưa lưu</Badge>}
                    <span style={{ flex: 1 }} />
                    <Button size="sm" variant="text" color="neutral" onClick={() => setMany(matrix.flatMap(module => module.menus.flatMap(menu => menu.permissions.map(p => p.code))), true)}>Chọn tất cả</Button>
                    <Button size="sm" variant="text" color="neutral" onClick={() => setMany([...selectedPermissions], false)}>Bỏ chọn tất cả</Button>
                  </div>

                  {matrix.map(module => (
                    <section key={module.id} style={{ marginBottom: 20 }}>
                      <h2 style={{ fontSize: '.95rem', color: 'var(--color-primary)', marginBottom: 10 }}>{module.name}</h2>
                      {module.menus.map(menu => {
                        const codes = menu.permissions.map(permission => permission.code);
                        const checkedCount = codes.filter(code => selectedPermissions.has(code)).length;
                        return (
                          <fieldset key={menu.id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '10px 14px 14px', margin: '0 0 10px' }}>
                            <legend style={{ padding: '0 6px' }}>
                              <Checkbox
                                label={<b>{menu.name}</b>}
                                checked={codes.length > 0 && checkedCount === codes.length}
                                indeterminate={checkedCount > 0 && checkedCount < codes.length}
                                onChange={checked => setMany(codes, checked)}
                                disabled={codes.length === 0}
                              />
                            </legend>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 20px' }}>
                              {menu.permissions.map(permission => (
                                <Checkbox
                                  key={permission.id}
                                  size="sm"
                                  label={permission.name}
                                  checked={selectedPermissions.has(permission.code)}
                                  onChange={() => togglePermission(permission.code)}
                                  title={permission.code}
                                />
                              ))}
                            </div>
                          </fieldset>
                        );
                      })}
                    </section>
                  ))}
                  <div style={{ position: 'sticky', bottom: 0, display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 0 0', background: 'var(--color-surface)', borderTop: '1px solid var(--color-border)' }}>
                    <Button variant="outline" color="neutral" onClick={undo} disabled={!isDirty || saving}>Hoàn tác</Button>
                    <Button icon={<Icon name="save" />} onClick={save} loading={saving} disabled={!isDirty}>Lưu phân quyền</Button>
                  </div>
                </>
              )}
        </div>
      )}
    </SystemAdminLayout>
  );
}
