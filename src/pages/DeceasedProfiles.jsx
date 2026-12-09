import { useCallback, useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import DeceasedProfileDetailModal from '../components/DeceasedProfileDetailModal';
import DeceasedProfileFormModal from '../components/DeceasedProfileFormModal';
import deceasedProfileService from '../services/deceasedProfileService';
import masterDataService from '../services/masterDataService';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { API_ORIGIN } from '../services/api';
import { solarToLunar } from '../utils/lunarCalendar';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, Icon, PageHeader, Select, Spinner, TextField, useFeedback,
} from '../components/ui';
import '../styles/deceasedProfiles.css';

const emptyOptions = { graveType: [], graveStatus: [], graveMaterial: [], graveOrientation: [] };
const canStems = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const zodiacBranches = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

const formatDate = value => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
const asAsset = value => value?.startsWith('http') ? value : `${API_ORIGIN}${value}`;

function canChi(year) {
  if (!year) return '';
  return `${canStems[(Number(year) + 6) % 10]} ${zodiacBranches[(Number(year) + 8) % 12]}`;
}

function ageOf(member) {
  if (!member?.birthDateSolar || !member?.deathDateSolar) return null;
  const birth = new Date(member.birthDateSolar);
  const death = new Date(member.deathDateSolar);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(death.getTime()) || death < birth) return null;
  return death.getFullYear() - birth.getFullYear() -
    (death.getMonth() < birth.getMonth() || (death.getMonth() === birth.getMonth() && death.getDate() < birth.getDate()) ? 1 : 0);
}

function deathDateText(member) {
  const solar = formatDate(member.deathDateSolar);
  const solarLunar = member.deathDateSolar ? solarToLunar(member.deathDateSolar) : null;
  const year = member.deathLunarYear || solarLunar?.year;
  const day = member.deathLunarDay || solarLunar?.day;
  const month = member.deathLunarMonth || solarLunar?.month;
  const lunar = member.deathDateLunar || (day && month ? `${day}/${month}` : '—');
  return `${solar} · ${lunar}${year ? ` (${canChi(year)})` : ''}`;
}

export default function DeceasedProfiles() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const [profiles, setProfiles] = useState([]);
  const [availableMembers, setAvailableMembers] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [initialMemberId, setInitialMemberId] = useState('');
  const [options, setOptions] = useState(emptyOptions);
  const [search, setSearch] = useState('');
  const [generation, setGeneration] = useState('');
  const [graveStatus, setGraveStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('member');
  const [busyId, setBusyId] = useState(null);

  const fetchData = useCallback(async () => Promise.all([
    deceasedProfileService.getProfiles(),
    deceasedProfileService.getAvailableMembers(),
    deceasedProfileService.getFamilyMembers(),
  ]), []);

  const applyData = useCallback(([profileRows, eligibleMembers, allMembers]) => {
    setProfiles(profileRows);
    setAvailableMembers(eligibleMembers);
    setFamilyMembers(allMembers);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      applyData(await fetchData());
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể tải danh sách người đã mất.');
    } finally {
      setLoading(false);
    }
  }, [applyData, fetchData]);

  useEffect(() => {
    let active = true;
    fetchData()
      .then(data => { if (active) applyData(data); })
      .catch(exception => {
        if (active) setError(exception.response?.data?.message || 'Không thể tải danh sách người đã mất.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applyData, fetchData]);

  useEffect(() => {
    let active = true;
    const keys = Object.keys(emptyOptions);
    Promise.all(keys.map(key => masterDataService.getOptions({
      graveType: 'GRAVE_TYPE',
      graveStatus: 'GRAVE_STATUS',
      graveMaterial: 'GRAVE_MATERIAL',
      graveOrientation: 'GRAVE_ORIENT',
    }[key])))
      .then(rows => {
        if (active) setOptions(Object.fromEntries(keys.map((key, index) => [key, rows[index]])));
      })
      .catch(exception => {
        if (active) setError(exception.response?.data?.message || 'Không thể tải danh mục mộ phần.');
      });
    return () => { active = false; };
  }, []);

  const statusLabel = useMemo(() => new Map(options.graveStatus.map(item => [item.dataValue, item.name])), [options.graveStatus]);
  const deceasedRows = useMemo(() => {
    const profilesByMemberId = new Map(profiles.map(profile => [profile.memberId, profile]));
    return familyMembers
      .filter(member => !member.isAlive)
      .map(member => ({ id: member.id, member, profile: profilesByMemberId.get(member.id) || null }));
  }, [familyMembers, profiles]);
  const generations = useMemo(() => [...new Set(deceasedRows.map(row => row.member.generationLevel))].sort((a, b) => a - b), [deceasedRows]);
  const statuses = useMemo(() => [...new Set(profiles.map(profile => profile.graveStatus).filter(Boolean))], [profiles]);
  const filteredRows = useMemo(() => {
    const needle = normalizeText(search);
    return deceasedRows.filter(({ member, profile }) => {
      const matchesText = !needle || normalizeText(`${member.fullName} ${member.tabooName || ''} ${profile?.cemeteryName || ''} ${profile?.locationName || ''}`).includes(needle);
      return matchesText &&
        (!generation || String(member.generationLevel) === String(generation)) &&
        (!graveStatus || (graveStatus === '__none__' ? !profile?.graveStatus : profile?.graveStatus === graveStatus));
    });
  }, [deceasedRows, search, generation, graveStatus]);
  const withProfileCount = deceasedRows.filter(row => row.profile).length;
  const hasFilter = Boolean(search || generation || graveStatus);
  const clearFilters = () => { setSearch(''); setGeneration(''); setGraveStatus(''); };

  const openNew = member => {
    setEditingProfile(null);
    setInitialMemberId(member?.id || '');
    setFormOpen(true);
  };

  const openEdit = async profile => {
    setBusyId(profile.id);
    try {
      const full = await deceasedProfileService.getProfile(profile.id);
      setEditingProfile(full);
      setFormOpen(true);
    } catch (exception) {
      toast.error(exception.response?.data?.message || 'Không thể tải hồ sơ để chỉnh sửa.');
    } finally {
      setBusyId(null);
    }
  };

  const openDetail = async (profile, tab = 'member') => {
    setDetailTab(tab);
    setBusyId(profile.id);
    try {
      setDetail(await deceasedProfileService.getProfile(profile.id));
    } catch (exception) {
      toast.error(exception.response?.data?.message || 'Không thể tải chi tiết hồ sơ.');
    } finally {
      setBusyId(null);
    }
  };

  const saveProfile = async (request, avatarFile) => {
    const saved = editingProfile
      ? await deceasedProfileService.updateProfile(editingProfile.profile.id, request)
      : await deceasedProfileService.createProfile(request);
    const profileId = editingProfile?.profile.id || saved.id;
    const wasEditing = Boolean(editingProfile);
    setFormOpen(false);
    setEditingProfile(null);
    await loadData();
    if (avatarFile) {
      try {
        await deceasedProfileService.uploadAvatar(profileId, avatarFile);
        toast.success('Đã lưu hồ sơ và ảnh đại diện.');
      } catch (exception) {
        toast.warning(exception.response?.data?.message || 'Đã lưu hồ sơ nhưng chưa tải được ảnh đại diện.');
      }
      return;
    }
    toast.success(wasEditing ? 'Đã cập nhật hồ sơ.' : 'Đã lưu hồ sơ người đã mất và mộ phần.');
  };

  const archiveProfile = async profile => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Ẩn hồ sơ mộ phần?',
      message: <>Ẩn hồ sơ mộ phần của <b>{profile.member.fullName}</b>.<br />Chỉ xóa mềm hồ sơ mộ phần; thành viên, quan hệ gia phả và hình ảnh vẫn được giữ lại.</>,
      confirmText: 'Ẩn hồ sơ',
      onConfirm: () => deceasedProfileService.deleteProfile(profile.id),
    });
    if (!ok) return;
    if (detail?.profile?.id === profile.id) setDetail(null);
    toast.success('Đã ẩn hồ sơ mộ phần; dữ liệu gia phả vẫn được giữ nguyên.');
    await loadData();
  };

  const refreshDetail = async () => {
    if (!detail?.profile?.id) return;
    const updated = await deceasedProfileService.getProfile(detail.profile.id);
    setDetail(updated);
    await loadData();
  };

  const uploadImage = async file => {
    await deceasedProfileService.uploadImage(detail.profile.id, file);
    await refreshDetail();
  };

  const deleteImage = async imageId => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa hình ảnh?',
      message: 'Xóa hình ảnh này khỏi hồ sơ.',
      confirmText: 'Xóa',
      onConfirm: () => deceasedProfileService.deleteImage(detail.profile.id, imageId),
    });
    if (!ok) return;
    toast.success('Đã xóa hình ảnh.');
    await refreshDetail();
  };

  const placeholder = message => toast.info(message);
  const canManage = hasPermission('deceased_profile.manage');

  const columns = [
    {
      key: 'member', title: 'Thành viên', sortable: true, mobilePrimary: true, sortValue: row => row.member.fullName,
      render: ({ member, profile }) => {
        const avatar = member.avatarUrl ? asAsset(member.avatarUrl) : member.gender === 1 ? '/women.jpg' : '/man.jpg';
        return (
          <div className="deceased-member-cell">
            <img src={avatar} alt="" />
            <div><strong>{profile ? <button type="button" className="deceased-name-link" onClick={() => openDetail(profile)}>{member.fullName}</button> : member.fullName}</strong><span>Đời thứ {member.generationLevel}{member.tabooName ? ` · ${member.tabooName}` : ''}</span></div>
          </div>
        );
      },
    },
    { key: 'deathDate', title: 'Ngày mất', sortable: true, sortValue: row => row.member.deathDateSolar || '', render: ({ member }) => deathDateText(member) },
    {
      key: 'age', title: 'Hưởng thọ / dương', sortable: true, sortValue: row => ageOf(row.member) ?? -1,
      render: ({ member }) => {
        const age = ageOf(member);
        return age === null ? <span className="ui-muted">Chưa đủ dữ liệu</span> : <Badge size="sm" color={age >= 60 ? 'accent' : 'secondary'} shape="rounded">{age >= 60 ? 'Hưởng thọ' : 'Hưởng dương'} {age} tuổi</Badge>;
      },
    },
    {
      key: 'profile', title: 'Mộ phần', sortable: true, sortValue: row => (row.profile ? 0 : 1),
      render: ({ profile }) => <div>
        <Badge size="sm" dot color={profile ? 'success' : 'neutral'}>{profile ? 'Đã có thông tin' : 'Chưa có thông tin'}</Badge>
        {profile?.graveStatus && <span className="deceased-table-secondary">{statusLabel.get(profile.graveStatus) || profile.graveStatus}</span>}
      </div>,
    },
    {
      key: 'interment', title: 'An táng / Cát táng', hideOnMobile: true,
      render: ({ profile }) => (profile ? <><span>An táng: {formatDate(profile.intermentDate)}</span><span className="deceased-table-secondary">Cát táng: {formatDate(profile.reintermentDate)}</span></> : '—'),
    },
    {
      key: 'location', title: 'Vị trí mộ phần',
      render: ({ profile }) => (profile ? <>
        <strong>{profile.locationName || profile.cemeteryName || 'Chưa cập nhật'}</strong>
        {profile.cemeteryArea && <span className="deceased-table-secondary">{[profile.cemeteryArea, profile.rowName, profile.lotName, profile.graveNumber].filter(Boolean).join(' · ')}</span>}
        {profile.latitude != null && profile.longitude != null && <a className="deceased-map-link" href={`https://www.google.com/maps/dir/?api=1&destination=${profile.latitude},${profile.longitude}`} target="_blank" rel="noreferrer" title="Mở chỉ đường"><Icon name="map-pin" size={14} /> Chỉ đường</a>}
      </> : '—'),
    },
    { key: 'notes', title: 'Ghi chú', hideOnMobile: true, render: ({ member, profile }) => <span className="deceased-note-preview" title={profile?.notes || member.note || ''}>{profile?.notes || member.note || '—'}</span> },
    { key: 'updatedAt', title: 'Cập nhật cuối', hideOnMobile: true, sortable: true, sortValue: row => row.profile?.updatedAt || '', render: ({ profile }) => <><span>{profile?.updatedByName || '—'}</span><span className="deceased-table-secondary">{formatDate(profile?.updatedAt)}</span></> },
    {
      key: 'actions', title: '', align: 'right',
      render: ({ member, profile }) => (profile && busyId === profile.id
        ? <span style={{ color: 'var(--color-primary)', paddingRight: 12 }}><Spinner size="sm" label="Đang tải" /></span>
        : <div className="ui-actions-cell">
          {profile && <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="eye" />} title="Xem hồ sơ" onClick={() => openDetail(profile)} />}
          <Button
            size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="map-pin" />}
            disabled={!profile || profile.latitude == null || profile.longitude == null}
            title={!profile ? 'Chưa có thông tin mộ phần' : profile.latitude == null ? 'Chưa ghim tọa độ mộ phần' : 'Xem vị trí trên bản đồ'}
            onClick={() => openDetail(profile, 'map')}
          />
          {canManage && <>
            {profile
              ? <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa hồ sơ" onClick={() => openEdit(profile)} />
              : <Button size="sm" variant="soft" icon={<Icon name="plus" />} title="Bổ sung thông tin mộ phần" onClick={() => openNew(member)}>Bổ sung</Button>}
            <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} disabled={!profile} title={profile ? 'Ẩn hồ sơ mộ phần' : 'Chưa có hồ sơ mộ phần để xóa'} onClick={() => archiveProfile(profile)} />
          </>}
        </div>),
    },
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content deceased-page">
        <PageHeader
          title="Người đã mất & Mộ phần"
          actions={<>
            <Button variant="outline" color="neutral" icon={<Icon name="bell" />} onClick={() => placeholder('Nhắc lịch Giỗ / Tảo mộ — Chức năng đang được tích hợp.')}>Nhắc lịch Giỗ / Tảo mộ</Button>
            <Button variant="outline" color="neutral" icon={<Icon name="wallet" />} onClick={() => placeholder('Quỹ tu tảo mộ phần — Chức năng đang được tích hợp.')}>Quỹ tu tảo mộ phần</Button>
            {canManage && <Button icon={<Icon name="plus" />} onClick={() => openNew()}>Thêm người mất / Mộ phần</Button>}
          </>}
        />

        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={loadData}>Thử lại</Button>}>{error}</Alert>}

        <DataTable
          className="deceased-list-card"
          columns={columns}
          data={filteredRows}
          loading={loading}
          pageSize={20}
          emptyTitle={hasFilter ? 'Không có thành viên phù hợp' : 'Chưa có thành viên đã mất trong gia phả'}
          emptyDescription={hasFilter ? 'Thử từ khóa khác hoặc bỏ bớt bộ lọc.' : 'Thành viên được đánh dấu "đã mất" trong hồ sơ sẽ hiện ở đây.'}
          emptyAction={hasFilter && <Button size="sm" variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button>}
          toolbar={<>
            <div style={{ flex: '1 1 240px', maxWidth: 340 }}>
              <TextField size="sm" icon={<Icon name="search" />} aria-label="Tìm tên, nghĩa trang, vị trí" placeholder="Tìm tên, nghĩa trang, vị trí..." value={search} onChange={event => setSearch(event.target.value)} />
            </div>
            <div style={{ width: 160 }}>
              <Select size="sm" clearable placeholder="Tất cả đời" options={generations.map(level => ({ value: level, label: `Đời thứ ${level}` }))} value={generation} onChange={setGeneration} />
            </div>
            <div style={{ width: 210 }}>
              <Select
                size="sm"
                clearable
                placeholder="Mọi trạng thái mộ"
                options={[...statuses.map(status => ({ value: status, label: statusLabel.get(status) || status })), { value: '__none__', label: 'Chưa cập nhật' }]}
                value={graveStatus}
                onChange={setGraveStatus}
              />
            </div>
            <span className="deceased-record-count">{filteredRows.length} thành viên · {withProfileCount}/{deceasedRows.length} có hồ sơ mộ phần</span>
          </>}
        />
      </main>

      {formOpen && (
        <DeceasedProfileFormModal
          key={editingProfile?.profile?.id || 'new-profile'}
          open={formOpen}
          onClose={() => { setFormOpen(false); setEditingProfile(null); }}
          onSave={saveProfile}
          editingProfile={editingProfile}
          initialMemberId={initialMemberId}
          availableMembers={availableMembers}
          familyMembers={familyMembers}
          options={options}
        />
      )}
      {detail && <DeceasedProfileDetailModal
        key={`${detail.profile?.id}-${detailTab}`}
        initialTab={detailTab}
        detail={detail}
        canManage={canManage}
        onClose={() => setDetail(null)}
        onPlaceholder={placeholder}
        onUploadImage={uploadImage}
        onDeleteImage={deleteImage}
      />}
    </div>
  );
}
