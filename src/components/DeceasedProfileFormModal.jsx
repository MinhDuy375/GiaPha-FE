import { useState } from 'react';
import DeceasedProfileMap from './DeceasedProfileMap';
import '../styles/deceasedProfiles.css';
import { useMasterOptions } from '../utils/masterOptions';
import { toMemberOptions } from '../utils/memberOptions';
import {
  Alert, Badge, Button, DatePicker, FileInput, Icon, ModalShell, Select, Tabs, TextField,
} from './ui';

const emptyMember = {
  fullName: '',
  tabooName: '',
  courtesyName: '',
  otherNames: '',
  gender: '0',
  generationLevel: '1',
  birthDateSolar: '',
  birthDateLunar: '',
  birthLunarYear: '',
  birthLunarMonth: '',
  birthLunarDay: '',
  deathDateSolar: '',
  deathDateLunar: '',
  deathLunarYear: '',
  deathLunarMonth: '',
  deathLunarDay: '',
  biography: '',
  note: '',
  fatherId: '',
  motherId: '',
  spouseId: '',
};

const emptyGrave = {
  posthumousTitle: '',
  obituary: '',
  finalWish: '',
  incenseContactName: '',
  incenseContactPhone: '',
  intermentDate: '',
  reintermentDate: '',
  graveType: '',
  graveStatus: '',
  material: '',
  lengthMeters: '',
  widthMeters: '',
  heightMeters: '',
  orientation: '',
  cemeteryName: '',
  cemeteryArea: '',
  rowName: '',
  lotName: '',
  graveNumber: '',
  locationName: '',
  notes: '',
  latitude: '',
  longitude: '',
};

const toDateInput = value => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const memberFrom = value => ({
  ...emptyMember,
  fullName: value?.fullName || '',
  tabooName: value?.tabooName || '',
  courtesyName: value?.courtesyName || '',
  otherNames: value?.otherNames || '',
  gender: String(value?.gender ?? 0),
  generationLevel: String(value?.generationLevel || 1),
  birthDateSolar: toDateInput(value?.birthDateSolar),
  birthDateLunar: value?.birthDateLunar || '',
  birthLunarYear: value?.birthLunarYear || '',
  birthLunarMonth: value?.birthLunarMonth || '',
  birthLunarDay: value?.birthLunarDay || '',
  deathDateSolar: toDateInput(value?.deathDateSolar),
  deathDateLunar: value?.deathDateLunar || '',
  deathLunarYear: value?.deathLunarYear || '',
  deathLunarMonth: value?.deathLunarMonth || '',
  deathLunarDay: value?.deathLunarDay || '',
  biography: value?.biography || '',
  note: value?.note || '',
});

const graveFrom = value => Object.fromEntries(
  Object.keys(emptyGrave).map(key => [
    key,
    key === 'intermentDate' || key === 'reintermentDate'
      ? toDateInput(value?.[key])
      : value?.[key] ?? '',
  ]),
);

// Ô nhập dùng trong form: bọc TextField / Select của UI kit, thêm cờ wide (chiếm cả hàng).
const wideClass = wide => (wide ? 'ui-span-all' : undefined);

function TextInput({ label, value, onChange, wide = false, ...props }) {
  return <TextField fieldClassName={wideClass(wide)} label={label} value={value ?? ''} onChange={event => onChange(event.target.value)} {...props} />;
}

function TextArea({ label, value, onChange, rows = 3, wide = false, ...props }) {
  return <TextField fieldClassName={wideClass(wide)} label={label} multiline rows={rows} value={value ?? ''} onChange={event => onChange(event.target.value)} {...props} />;
}

function SelectInput({ label, value, onChange, options, placeholder = 'Chưa chọn', wide = false, ...props }) {
  return <Select fieldClassName={wideClass(wide)} label={label} clearable placeholder={placeholder} value={value ?? ''} onChange={next => onChange(next === '' || next == null ? '' : String(next))} options={options} {...props} />;
}

export default function DeceasedProfileFormModal({
  open,
  onClose,
  onSave,
  editingProfile,
  initialMemberId = '',
  availableMembers,
  familyMembers,
  options,
}) {
  const [tab, setTab] = useState('member');
  const genderOptions = useMasterOptions('GENDER');
  const [memberId, setMemberId] = useState(() => editingProfile?.profile?.memberId || initialMemberId);
  const [member, setMember] = useState(() => memberFrom(
    editingProfile?.profile?.member ||
    availableMembers.find(item => String(item.id) === String(initialMemberId)),
  ));
  const [grave, setGrave] = useState(() => graveFrom(editingProfile?.profile));
  const [avatarFile, setAvatarFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errorTab, setErrorTab] = useState('');

  // Chọn thành viên có sẵn thì điền sẵn form; không chọn thì tự nhập và tạo thành viên mới.
  const source = editingProfile || memberId ? 'existing' : 'new';

  const updateMember = (key, value) => setMember(current => ({ ...current, [key]: value }));
  const updateGrave = (key, value) => setGrave(current => ({ ...current, [key]: value }));

  const chooseMember = value => {
    const next = value ? String(value) : '';
    setMemberId(next);
    const selected = availableMembers.find(item => String(item.id) === next);
    setMember(current => selected ? memberFrom(selected) : { ...emptyMember, fullName: current.fullName && !memberId ? current.fullName : '' });
  };

  const toPayload = value => ({
    ...value,
    gender: Number(value.gender),
    generationLevel: Number(value.generationLevel),
    birthDateSolar: value.birthDateSolar || null,
    birthLunarYear: value.birthLunarYear ? Number(value.birthLunarYear) : null,
    birthLunarMonth: value.birthLunarMonth ? Number(value.birthLunarMonth) : null,
    birthLunarDay: value.birthLunarDay ? Number(value.birthLunarDay) : null,
    deathDateSolar: value.deathDateSolar || null,
    deathLunarYear: value.deathLunarYear ? Number(value.deathLunarYear) : null,
    deathLunarMonth: value.deathLunarMonth ? Number(value.deathLunarMonth) : null,
    deathLunarDay: value.deathLunarDay ? Number(value.deathLunarDay) : null,
    fatherId: value.fatherId || null,
    motherId: value.motherId || null,
    spouseId: value.spouseId || null,
  });

  const fail = (message, targetTab) => { setTab(targetTab); setErrorTab(targetTab); setError(message); };

  const handleSubmit = async event => {
    event.preventDefault();
    if (!member.fullName.trim()) {
      fail('Vui lòng nhập họ tên người đã mất.', 'member');
      return;
    }
    const latitude = grave.latitude === '' ? null : Number(grave.latitude);
    const longitude = grave.longitude === '' ? null : Number(grave.longitude);
    if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (latitude < -90 || latitude > 90)) ||
      (longitude !== null && (longitude < -180 || longitude > 180))) {
      fail('Tọa độ GPS không hợp lệ.', 'grave');
      return;
    }

    const profileData = {
      ...grave,
      intermentDate: grave.intermentDate || null,
      reintermentDate: grave.reintermentDate || null,
      lengthMeters: grave.lengthMeters === '' ? null : Number(grave.lengthMeters),
      widthMeters: grave.widthMeters === '' ? null : Number(grave.widthMeters),
      heightMeters: grave.heightMeters === '' ? null : Number(grave.heightMeters),
      latitude,
      longitude,
    };

    setSaving(true);
    setError('');
    setErrorTab('');
    try {
      const memberData = toPayload(member);
      const request = editingProfile
        ? { ...profileData, member: memberData }
        : source === 'existing'
          ? { ...profileData, memberId, member: memberData }
          : { ...profileData, newMember: memberData };
      await onSave(request, avatarFile);
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể lưu hồ sơ. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  // Danh mục mộ phần lấy hoàn toàn từ Master Data (GRAVE_TYPE, GRAVE_STATUS, GRAVE_MATERIAL, GRAVE_ORIENT).
  const dataOptions = key => (options[key] || []).map(item => ({ value: item.dataValue, label: item.name }));
  const relativeOptions = toMemberOptions(familyMembers);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      as="form"
      onSubmit={handleSubmit}
      size="xl"
      title={editingProfile ? 'Chỉnh sửa hồ sơ người đã mất & mộ phần' : 'Thêm người đã mất & mộ phần'}
      subtitle="Hồ sơ mộ phần được lưu riêng và liên kết 1–1 với thành viên gia phả."
      icon={<Icon name="grave" />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" disabled={saving} onClick={onClose}>Hủy</Button>
        <Button type="submit" icon={<Icon name="save" />} loading={saving}>Lưu hồ sơ</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact onClose={() => setError('')}>{error}</Alert>}
        {!editingProfile && (
          <Select
            label="Chọn thành viên có sẵn trong gia phả (không bắt buộc)"
            searchable
            clearable
            placeholder="— Không chọn: tự nhập thông tin và tạo thành viên mới —"
            options={toMemberOptions(availableMembers)}
            value={memberId}
            onChange={chooseMember}
            helperText={memberId ? 'Thông tin bên dưới đã được điền từ hồ sơ thành viên; chỉnh sửa sẽ cập nhật vào gia phả.' : 'Người mất sẽ được thêm vào gia phả như một thành viên mới.'}
          />
        )}

        <Tabs
          value={tab}
          onChange={setTab}
          aria-label="Nội dung hồ sơ"
          items={[
            { value: 'member', label: errorTab === 'member' && error ? 'Thông tin người mất •' : 'Thông tin người mất', icon: <Icon name="user" /> },
            { value: 'grave', label: errorTab === 'grave' && error ? 'Thông tin mộ phần •' : 'Thông tin mộ phần', icon: <Icon name="map-pin" /> },
          ]}
        />

        <section hidden={tab !== 'member'}>
          <div className="ui-form-grid">
            <TextInput label="Họ và tên" required value={member.fullName} onChange={value => updateMember('fullName', value)} maxLength={255} />
            <TextInput label="Đời thứ" type="number" min="1" max="30" value={member.generationLevel} onChange={value => updateMember('generationLevel', value)} />
            <div className="ui-field">
              <span className="ui-field__label">Trạng thái gia phả</span>
              <div style={{ minHeight: 42, display: 'flex', alignItems: 'center' }}><Badge color="neutral" dot>Đã mất</Badge></div>
            </div>
            <TextInput label="Tên húy" value={member.tabooName} onChange={value => updateMember('tabooName', value)} maxLength={255} />
            <TextInput label="Tên tự" value={member.courtesyName} onChange={value => updateMember('courtesyName', value)} maxLength={255} />
            <TextInput label="Thụy hiệu" value={grave.posthumousTitle} onChange={value => updateGrave('posthumousTitle', value)} maxLength={255} />
            <TextInput label="Tên gọi khác" value={member.otherNames} onChange={value => updateMember('otherNames', value)} maxLength={255} />
            <SelectInput label="Giới tính" value={member.gender} onChange={value => updateMember('gender', value)} options={genderOptions.map(option => ({ value: option.dataValue, label: option.name }))} />
            <FileInput label="Ảnh đại diện" compact accept="image/jpeg,image/png,image/webp" value={avatarFile} onChange={setAvatarFile} hint="JPG, PNG, WEBP" />
            <DatePicker label="Ngày sinh dương lịch" value={member.birthDateSolar} onChange={value => updateMember('birthDateSolar', value)} />
            <TextInput label="Ngày sinh âm lịch" value={member.birthDateLunar} onChange={value => updateMember('birthDateLunar', value)} placeholder="Ngày/tháng/năm" />
            <DatePicker label="Ngày mất dương lịch" value={member.deathDateSolar} onChange={value => updateMember('deathDateSolar', value)} min={member.birthDateSolar || undefined} />
            <TextInput label="Ngày mất âm lịch" value={member.deathDateLunar} onChange={value => updateMember('deathDateLunar', value)} placeholder="Ngày/tháng/năm" helperText="Dùng để tính ngày giỗ." />
            <TextArea wide label="Tiểu sử" value={member.biography} onChange={value => updateMember('biography', value)} />
            <TextArea label="Điếu văn" value={grave.obituary} onChange={value => updateGrave('obituary', value)} />
            <TextArea label="Di nguyện" value={grave.finalWish} onChange={value => updateGrave('finalWish', value)} />
            <TextInput label="Người đại diện nhang khói" value={grave.incenseContactName} onChange={value => updateGrave('incenseContactName', value)} maxLength={255} icon={<Icon name="user" />} />
            <TextInput label="Điện thoại liên hệ" type="tel" value={grave.incenseContactPhone} onChange={value => updateGrave('incenseContactPhone', value)} maxLength={50} />
            {source === 'new' && !editingProfile && (
              <>
                <SelectInput label="Cha" searchable value={member.fatherId} onChange={value => updateMember('fatherId', value)} options={relativeOptions} />
                <SelectInput label="Mẹ" searchable value={member.motherId} onChange={value => updateMember('motherId', value)} options={relativeOptions} />
                <SelectInput label="Vợ / chồng" searchable value={member.spouseId} onChange={value => updateMember('spouseId', value)} options={relativeOptions} />
              </>
            )}
          </div>
        </section>

        <section hidden={tab !== 'grave'} className="ui-stack">
          <h3 className="deceased-section-title">Chi tiết mộ phần</h3>
          <div className="ui-form-grid">
            <SelectInput label="Loại mộ" value={grave.graveType} onChange={value => updateGrave('graveType', value)} options={dataOptions('graveType')} />
            <SelectInput label="Trạng thái" value={grave.graveStatus} onChange={value => updateGrave('graveStatus', value)} options={dataOptions('graveStatus')} />
            <DatePicker label="Ngày an táng" value={grave.intermentDate} onChange={value => updateGrave('intermentDate', value)} />
            <DatePicker label="Ngày cát táng / cải táng" value={grave.reintermentDate} min={grave.intermentDate || undefined} onChange={value => updateGrave('reintermentDate', value)} />
            <SelectInput label="Chất liệu" value={grave.material} onChange={value => updateGrave('material', value)} options={dataOptions('graveMaterial')} />
            <SelectInput label="Hướng mộ" value={grave.orientation} onChange={value => updateGrave('orientation', value)} options={dataOptions('graveOrientation')} />
            <TextInput label="Dài" type="number" min="0" step="0.01" suffix="m" value={grave.lengthMeters} onChange={value => updateGrave('lengthMeters', value)} />
            <TextInput label="Rộng" type="number" min="0" step="0.01" suffix="m" value={grave.widthMeters} onChange={value => updateGrave('widthMeters', value)} />
            <TextInput label="Cao" type="number" min="0" step="0.01" suffix="m" value={grave.heightMeters} onChange={value => updateGrave('heightMeters', value)} />
            <TextInput label="Nghĩa trang" value={grave.cemeteryName} onChange={value => updateGrave('cemeteryName', value)} maxLength={255} />
            <TextInput label="Khu" value={grave.cemeteryArea} onChange={value => updateGrave('cemeteryArea', value)} maxLength={100} />
            <TextInput label="Dãy" value={grave.rowName} onChange={value => updateGrave('rowName', value)} maxLength={100} />
            <TextInput label="Lô" value={grave.lotName} onChange={value => updateGrave('lotName', value)} maxLength={100} />
            <TextInput label="Số mộ" value={grave.graveNumber} onChange={value => updateGrave('graveNumber', value)} maxLength={100} />
            <TextInput label="Tên ngắn vị trí" value={grave.locationName} onChange={value => updateGrave('locationName', value)} maxLength={255} />
            <TextArea wide label="Ghi chú" value={grave.notes} onChange={value => updateGrave('notes', value)} />
          </div>

          <h3 className="deceased-section-title">Vị trí GPS · nhấp bản đồ để ghim tọa độ</h3>
          <div className="ui-form-grid">
            <TextInput label="Vĩ độ" type="number" step="0.0000001" value={grave.latitude} onChange={value => updateGrave('latitude', value)} />
            <TextInput label="Kinh độ" type="number" step="0.0000001" value={grave.longitude} onChange={value => updateGrave('longitude', value)} />
            {(grave.latitude !== '' || grave.longitude !== '') && (
              <div className="ui-field" style={{ justifyContent: 'flex-end' }}>
                <Button variant="text" color="neutral" icon={<Icon name="close" />} onClick={() => setGrave(current => ({ ...current, latitude: '', longitude: '' }))}>Bỏ ghim tọa độ</Button>
              </div>
            )}
          </div>
          {tab === 'grave' && (
            <DeceasedProfileMap
              latitude={grave.latitude}
              longitude={grave.longitude}
              interactive
              onChange={coordinates => setGrave(current => ({ ...current, ...coordinates }))}
              name={member.fullName}
            />
          )}
        </section>
      </div>
    </ModalShell>
  );
}
