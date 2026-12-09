import { useState } from 'react';
import { API_ORIGIN } from '../services/api';
import { solarToLunar } from '../utils/lunarCalendar';
import { useMasterOptions } from '../utils/masterOptions';
import { toMemberOptions } from '../utils/memberOptions';
import { Alert, Button, Checkbox, Icon, Select, TextField } from './ui';

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const toText = value => (value === null || value === undefined ? '' : String(value));
const toNumber = value => (value === '' || value === null || value === undefined ? null : Number(value));

function formFrom(member) {
  return {
    fullName: member?.fullName || '',
    gender: toText(member?.gender ?? 0),
    generationLevel: toText(member?.generationLevel || 1),
    birthOrder: toText(member?.birthOrder),
    isInLaw: !!member?.isInLaw,
    isInfoVerified: !!member?.isInfoVerified,
    isAlive: member ? member.isAlive !== false : true,
    occupation: member?.occupation || '',
    birthDay: toText(member?.birthDay), birthMonth: toText(member?.birthMonth), birthYear: toText(member?.birthYear),
    birthLunarDay: toText(member?.birthLunarDay), birthLunarMonth: toText(member?.birthLunarMonth), birthLunarYear: toText(member?.birthLunarYear),
    deathDay: toText(member?.deathDay), deathMonth: toText(member?.deathMonth), deathYear: toText(member?.deathYear),
    deathLunarDay: toText(member?.deathLunarDay), deathLunarMonth: toText(member?.deathLunarMonth), deathLunarYear: toText(member?.deathLunarYear),
    fatherId: '', motherId: '', spouseId: '',
  };
}

// Ngày/tháng/năm nhập riêng vì gia phả thường chỉ biết một phần (vd chỉ biết năm).
function DateRow({ label, prefix, form, update, lunar = false }) {
  const key = part => `${prefix}${lunar ? 'Lunar' : ''}${part}`;
  return (
    <div className="ui-field mif-date">
      <span className="ui-field__label">{label}</span>
      <div className="mif-date-inputs">
        <TextField type="number" min="1" max={lunar ? 30 : 31} placeholder="Ngày" value={form[key('Day')]} onChange={event => update(key('Day'), event.target.value)} aria-label={`${label} - ngày`} />
        <TextField type="number" min="1" max="12" placeholder="Tháng" value={form[key('Month')]} onChange={event => update(key('Month'), event.target.value)} aria-label={`${label} - tháng`} />
        <TextField type="number" min="1400" max="2100" placeholder="Năm" value={form[key('Year')]} onChange={event => update(key('Year'), event.target.value)} aria-label={`${label} - năm`} />
      </div>
    </div>
  );
}

/**
 * Form thông tin chung của thành viên, sửa ngay trong trang hồ sơ (thay cho popup).
 * Khi tạo mới (isNew) có thêm chọn cha, mẹ, vợ/chồng.
 */
export default function MemberInfoForm({ member, isNew = false, members = [], onCancel, onSubmit }) {
  const genderOptions = useMasterOptions('GENDER');
  const [form, setForm] = useState(() => formFrom(member));
  const [avatarFile, setAvatarFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));

  // Quy đổi ngày dương đầy đủ sang âm lịch.
  const convert = prefix => {
    const year = Number(form[`${prefix}Year`]);
    const month = Number(form[`${prefix}Month`]);
    const day = Number(form[`${prefix}Day`]);
    if (!year || !month || !day) { setError('Cần nhập đủ ngày/tháng/năm dương lịch để quy đổi.'); return; }
    const lunar = solarToLunar(new Date(year, month - 1, day));
    if (!lunar) return;
    setError('');
    setForm(current => ({ ...current, [`${prefix}LunarDay`]: String(lunar.day), [`${prefix}LunarMonth`]: String(lunar.month), [`${prefix}LunarYear`]: String(lunar.year) }));
  };

  const pickAvatar = file => {
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) { setError('Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Ảnh đại diện tối đa 5MB.'); return; }
    setError('');
    setAvatarFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async event => {
    event.preventDefault();
    const birthYear = toNumber(form.birthYear);
    const deathYear = toNumber(form.deathYear);
    const generationLevel = Number(form.generationLevel);
    if (!form.fullName.trim()) { setError('Vui lòng nhập họ và tên.'); return; }
    if (birthYear !== null && (birthYear < 1400 || birthYear > 2100)) { setError('Năm sinh phải nằm trong khoảng 1400 – 2100.'); return; }
    if (deathYear !== null && (deathYear < 1400 || deathYear > 2100)) { setError('Năm mất phải nằm trong khoảng 1400 – 2100.'); return; }
    if (form.isAlive && deathYear !== null) { setError('Thành viên còn sống không được có năm mất.'); return; }
    if (birthYear !== null && deathYear !== null && deathYear < birthYear) { setError('Năm mất không thể trước năm sinh.'); return; }
    if (!Number.isInteger(generationLevel) || generationLevel < 1 || generationLevel > 30) { setError('Đời thứ phải từ 1 đến 30.'); return; }

    const dead = !form.isAlive;
    // Giữ nguyên các trường do tab khác quản lý (tên gọi, liên lạc, ghi chú, ảnh hiện tại).
    const payload = {
      fullName: form.fullName.trim(),
      tabooName: member?.tabooName || null,
      courtesyName: member?.courtesyName || null,
      otherNames: member?.otherNames || null,
      biography: member?.biography || null,
      note: member?.note || null,
      phoneNumber: member?.phoneNumber || null,
      currentResidence: member?.currentResidence || null,
      avatarUrl: member?.avatarUrl || null,
      gender: Number(form.gender),
      generationLevel,
      birthOrder: toNumber(form.birthOrder),
      isInLaw: form.isInLaw,
      isInfoVerified: form.isInfoVerified,
      isAlive: form.isAlive,
      occupation: form.occupation.trim() || null,
      birthYear, birthMonth: toNumber(form.birthMonth), birthDay: toNumber(form.birthDay),
      birthDateLunar: form.birthLunarDay || form.birthLunarMonth ? null : member?.birthDateLunar || null,
      birthLunarYear: toNumber(form.birthLunarYear), birthLunarMonth: toNumber(form.birthLunarMonth), birthLunarDay: toNumber(form.birthLunarDay),
      deathYear: dead ? deathYear : null, deathMonth: dead ? toNumber(form.deathMonth) : null, deathDay: dead ? toNumber(form.deathDay) : null,
      deathDateLunar: !dead || form.deathLunarDay || form.deathLunarMonth ? null : member?.deathDateLunar || null,
      deathLunarYear: dead ? toNumber(form.deathLunarYear) : null, deathLunarMonth: dead ? toNumber(form.deathLunarMonth) : null, deathLunarDay: dead ? toNumber(form.deathLunarDay) : null,
      ...(isNew ? { fatherId: form.fatherId || null, motherId: form.motherId || null, spouseId: form.spouseId || null } : {}),
    };

    setSaving(true); setError('');
    try { await onSubmit(payload, avatarFile); }
    catch (exception) { setError(exception.response?.data?.message || 'Không thể lưu thông tin thành viên.'); }
    finally { setSaving(false); }
  };

  const currentAvatar = preview || (member?.avatarUrl ? (member.avatarUrl.startsWith('http') ? member.avatarUrl : `${API_ORIGIN}${member.avatarUrl}`) : (Number(form.gender) === 1 ? '/women.jpg' : '/man.jpg'));
  const people = [...members].sort((a, b) => (a.generationLevel || 0) - (b.generationLevel || 0) || a.fullName.localeCompare(b.fullName, 'vi'));
  const personOptions = filter => toMemberOptions(people.filter(filter));
  const setRelation = key => value => update(key, value ? String(value) : '');
  const lunarPreview = prefix => {
    const year = Number(form[`${prefix}Year`]); const month = Number(form[`${prefix}Month`]); const day = Number(form[`${prefix}Day`]);
    if (!year || !month || !day) return null;
    const lunar = solarToLunar(new Date(year, month - 1, day));
    if (!lunar || (String(lunar.day) === form[`${prefix}LunarDay`] && String(lunar.month) === form[`${prefix}LunarMonth`] && String(lunar.year) === form[`${prefix}LunarYear`])) return null;
    return `${lunar.day}/${lunar.month}/${lunar.year}${lunar.leap ? ' (nhuận)' : ''}`;
  };

  const convertButton = prefix => {
    const preview = lunarPreview(prefix);
    return preview && <Button size="sm" variant="soft" icon={<Icon name="switch" />} onClick={() => convert(prefix)}>Dùng âm lịch {preview}</Button>;
  };

  return (
    <form className="md-form mif" onSubmit={submit}>
      {error && <Alert variant="error" compact onClose={() => setError('')} style={{ marginBottom: 14 }}>{error}</Alert>}
      <div className={`mif-top${isNew ? '' : ' mif-top--no-avatar'}`}>
        {isNew && (
          <label className="mif-avatar" title="Chọn ảnh đại diện (JPG, PNG, WEBP · tối đa 5MB)">
            <img src={currentAvatar} alt="" />
            <span>Chọn ảnh</span>
            <input type="file" accept={AVATAR_TYPES.join(',')} onChange={event => pickAvatar(event.target.files?.[0])} hidden />
          </label>
        )}
        <div className="ui-form-grid mif-grid">
          <TextField fieldClassName="ui-span-all" label="Họ và tên" required maxLength={255} value={form.fullName} onChange={event => update('fullName', event.target.value)} autoFocus={isNew} />
          <Select label="Giới tính" options={genderOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={form.gender} onChange={value => update('gender', String(value))} />
          <TextField label="Đời thứ" type="number" min="1" max="30" required value={form.generationLevel} onChange={event => update('generationLevel', event.target.value)} />
          <TextField label="Thứ tự sinh" type="number" min="1" value={form.birthOrder} onChange={event => update('birthOrder', event.target.value)} helperText="Con thứ mấy trong gia đình" />
          <TextField label="Nghề nghiệp" maxLength={255} value={form.occupation} onChange={event => update('occupation', event.target.value)} />
        </div>
      </div>

      <div className="mif-toggles">
        <Checkbox label="Là con dâu / con rể" checked={form.isInLaw} onChange={checked => update('isInLaw', checked)} />
        <Checkbox label="Đã mất" checked={!form.isAlive} onChange={checked => update('isAlive', !checked)} />
        <Checkbox label="Đã kiểm tra đủ thông tin" checked={form.isInfoVerified} onChange={checked => update('isInfoVerified', checked)} />
      </div>

      <div className="mif-dates">
        <DateRow label="Ngày sinh (dương lịch)" prefix="birth" form={form} update={update} />
        <div className="mif-date-lunar">
          <DateRow label="Ngày sinh (âm lịch)" prefix="birth" form={form} update={update} lunar />
          {member?.birthDateLunar && !form.birthLunarDay && !form.birthLunarMonth && <small className="mif-legacy">Đang lưu: “{member.birthDateLunar}”</small>}
          {convertButton('birth')}
        </div>
        {!form.isAlive && <>
          <DateRow label="Ngày mất (dương lịch)" prefix="death" form={form} update={update} />
          <div className="mif-date-lunar">
            <DateRow label="Ngày mất (âm lịch)" prefix="death" form={form} update={update} lunar />
            {member?.deathDateLunar && !form.deathLunarDay && !form.deathLunarMonth && <small className="mif-legacy">Đang lưu: “{member.deathDateLunar}”</small>}
            {convertButton('death')}
          </div>
        </>}
      </div>

      {isNew && (
        <div className="ui-form-grid mif-relations">
          <Select label="Cha" searchable clearable placeholder="Chưa chọn" options={personOptions(person => person.gender === 0)} value={form.fatherId} onChange={setRelation('fatherId')} />
          <Select label="Mẹ" searchable clearable placeholder="Chưa chọn" options={personOptions(person => person.gender === 1)} value={form.motherId} onChange={setRelation('motherId')} />
          <Select fieldClassName="ui-span-all" label="Vợ / chồng" searchable clearable placeholder="Chưa chọn" options={personOptions(person => String(person.gender) !== form.gender)} value={form.spouseId} onChange={setRelation('spouseId')} />
        </div>
      )}

      <div className="md-form-actions">
        {onCancel && <Button variant="outline" color="neutral" onClick={onCancel} disabled={saving}>Hủy</Button>}
        <Button type="submit" icon={<Icon name={isNew ? 'plus' : 'save'} />} loading={saving}>{isNew ? 'Thêm thành viên' : 'Lưu thông tin'}</Button>
      </div>
    </form>
  );
}
