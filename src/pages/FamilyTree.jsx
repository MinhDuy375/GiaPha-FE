import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { openMemberProfile } from '../utils/memberProfileNav';
import memberService from '../services/memberService';
import Navbar from '../components/Navbar';
import { GENDER_COLORS } from '../utils/treeLayout';
import RecursiveTree from '../components/RecursiveTree';
import TreePrintPreview from '../components/TreePrintPreview';
import { exportPdf, exportPng, nextPaint, printTree as printTreeImage } from '../utils/treeExport';
import { API_ORIGIN } from '../services/api';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import membershipService from '../services/membershipService';
import relationshipService from '../services/relationshipService';
import familyTreeService from '../services/familyTreeService';
import TreeDisplaySettingsPanel from '../components/TreeDisplaySettingsPanel';
import { DEFAULT_TREE_DISPLAY_SETTINGS, normalizeTreeDisplaySettings } from '../utils/treeDisplaySettings';
import MemberViewModal from '../components/MemberViewModal';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Button, Checkbox, DatePicker, FileInput, Icon as UiIcon, ModalShell, Select, Spinner, Switch, TextField, useFeedback,
} from '../components/ui';

const IconSearch = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);
const IconFilter = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);
const IconTree = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v8M12 10L8 6M12 10l4-4M12 22V10M12 14l-5 3M12 17l5 3" />
  </svg>
);
const IconViewMode = ({ exit }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={exit
      ? 'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3'
      : 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3'} />
  </svg>
);
const IconChevronDown = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9"></polyline>
  </svg>
);
const IconExport = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const DRAWER_PAGE_SIZE = 40;

/* ─── Member Form Modal ─────────────────────────────────────── */
export function MemberFormModal({ open, onClose, onSave, members, editingMember, initialRelation = null }) {
  const [form, setForm] = useState({
    fullName: '', tabooName: '', courtesyName: '', otherNames: '', gender: 0,
    birthYear: '', birthMonth: '', birthDay: '', deathYear: '', deathMonth: '', deathDay: '',
    birthDateLunar: '', birthLunarYear: '', birthLunarMonth: '', birthLunarDay: '',
    deathDateLunar: '', deathLunarYear: '', deathLunarMonth: '', deathLunarDay: '',
    isAlive: true, isInLaw: false, birthOrder: '', biography: '', note: '', generationLevel: 1,
    phoneNumber: '', occupation: '', currentResidence: '', avatarUrl: '',
    fatherId: '', motherId: '', spouseId: ''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);

  useEffect(() => {
    if (open) {
      if (editingMember) {
        setForm({
          fullName: editingMember.full_name || '',
          tabooName: editingMember.taboo_name || '',
          courtesyName: editingMember.courtesy_name || '',
          otherNames: editingMember.other_names || '',
          gender: editingMember.gender === 'female' || editingMember.gender === 1
            ? 1
            : editingMember.gender === 'other' || editingMember.gender === 2 ? 2 : 0,
          birthYear: editingMember.birth_year || '',
          birthMonth: editingMember.birth_month || '',
          birthDay: editingMember.birth_day || '',
          deathYear: editingMember.death_year || '',
          deathMonth: editingMember.death_month || '',
          deathDay: editingMember.death_day || '',
          birthDateLunar: editingMember.birth_date_lunar || '',
          birthLunarYear: editingMember.birth_lunar_year || '',
          birthLunarMonth: editingMember.birth_lunar_month || '',
          birthLunarDay: editingMember.birth_lunar_day || '',
          deathDateLunar: editingMember.death_date_lunar || '',
          deathLunarYear: editingMember.death_lunar_year || '',
          deathLunarMonth: editingMember.death_lunar_month || '',
          deathLunarDay: editingMember.death_lunar_day || '',
          isAlive: editingMember.isAlive !== false,
          isInLaw: editingMember.is_in_law === true,
          birthOrder: editingMember.birth_order || '',
          biography: editingMember.biography || '',
          note: editingMember.note || '',
          phoneNumber: editingMember.phone_number || '',
          occupation: editingMember.occupation || '',
          currentResidence: editingMember.current_residence || '',
          avatarUrl: editingMember.avatar_url || '',
          generationLevel: editingMember.generation || 1,
          fatherId: '', motherId: '', spouseId: ''
        });
      } else {
        const newMemberForm = { fullName: '', tabooName: '', courtesyName: '', otherNames: '', gender: 0, birthYear: '', birthMonth: '', birthDay: '', deathYear: '', deathMonth: '', deathDay: '', birthDateLunar: '', birthLunarYear: '', birthLunarMonth: '', birthLunarDay: '', deathDateLunar: '', deathLunarYear: '', deathLunarMonth: '', deathLunarDay: '', isAlive: true, isInLaw: false, birthOrder: '', biography: '', note: '', generationLevel: 1, phoneNumber: '', occupation: '', currentResidence: '', avatarUrl: '', fatherId: '', motherId: '', spouseId: '' };
        const relationMember = members.find(member => String(member.id) === String(initialRelation?.memberId));
        if (relationMember && initialRelation.type === 'spouse') {
          newMemberForm.spouseId = relationMember.id;
          newMemberForm.gender = initialRelation.defaultGender ?? 0;
        } else if (relationMember && initialRelation.type === 'parent_child') {
          newMemberForm[initialRelation.parentField] = relationMember.id;
        }
        setForm(newMemberForm);
      }
      setError('');
      setAvatarFile(null);
    }
  }, [open, editingMember, initialRelation, members]);

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }));

  useEffect(() => {
    if (!open || editingMember) return;
    const parentIds = [form.fatherId, form.motherId].filter(Boolean);
    const parents = members.filter(member => parentIds.includes(String(member.id)));
    const spouse = members.find(member => String(member.id) === String(form.spouseId));
    const parentGeneration = parents.length > 0
      ? Math.max(...parents.map(member => Number(member.generation ?? member.generationLevel ?? 1))) + 1
      : null;
    const relatedGeneration = spouse
      ? Number(spouse.generation ?? spouse.generationLevel ?? 1)
      : null;
    const inferredGeneration = parentGeneration ?? relatedGeneration;
    if (inferredGeneration && inferredGeneration !== Number(form.generationLevel)) {
      setForm(current => ({ ...current, generationLevel: inferredGeneration }));
    }
  }, [open, editingMember, form.fatherId, form.motherId, form.spouseId, members]);

  const handleSave = async () => {
    const birthYear = form.birthYear === '' ? null : Number(form.birthYear);
    const deathYear = form.deathYear === '' ? null : Number(form.deathYear);
    const generationLevel = Number(form.generationLevel);

    if (!form.fullName.trim()) { setError('Tên thành viên không được để trống.'); return; }
    if (form.birthYear !== '' && (!Number.isInteger(birthYear) || birthYear < 1400 || birthYear > 2100)) {
      setError('Năm sinh phải nằm trong khoảng từ 1400 đến 2100.'); return;
    }
    if (form.deathYear !== '' && (!Number.isInteger(deathYear) || deathYear < 1400 || deathYear > 2100)) {
      setError('Năm mất phải nằm trong khoảng từ 1400 đến 2100.'); return;
    }
    if (form.isAlive && deathYear !== null) {
      setError('Thành viên còn sống không được có năm mất.'); return;
    }
    if (birthYear !== null && deathYear !== null && deathYear < birthYear) {
      setError('Năm mất không thể trước năm sinh.'); return;
    }
    if (!Number.isInteger(generationLevel) || generationLevel < 1 || generationLevel > 30) {
      setError('Đời thứ phải nằm trong khoảng từ 1 đến 30.'); return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        fullName: form.fullName.trim(),
        tabooName: form.tabooName || null,
        courtesyName: form.courtesyName || null,
        otherNames: form.otherNames || null,
        gender: Number(form.gender),
        birthYear,
        birthMonth: form.birthMonth === '' ? null : Number(form.birthMonth),
        birthDay: form.birthDay === '' ? null : Number(form.birthDay),
        deathYear,
        deathMonth: form.deathMonth === '' ? null : Number(form.deathMonth),
        deathDay: form.deathDay === '' ? null : Number(form.deathDay),
        birthDateLunar: form.birthDateLunar || null,
        birthLunarYear: form.birthLunarYear === '' ? null : Number(form.birthLunarYear),
        birthLunarMonth: form.birthLunarMonth === '' ? null : Number(form.birthLunarMonth),
        birthLunarDay: form.birthLunarDay === '' ? null : Number(form.birthLunarDay),
        deathDateLunar: form.deathDateLunar || null,
        deathLunarYear: form.deathLunarYear === '' ? null : Number(form.deathLunarYear),
        deathLunarMonth: form.deathLunarMonth === '' ? null : Number(form.deathLunarMonth),
        deathLunarDay: form.deathLunarDay === '' ? null : Number(form.deathLunarDay),
        isAlive: form.isAlive,
        isInLaw: form.isInLaw,
        birthOrder: form.birthOrder === '' ? null : Number(form.birthOrder),
        biography: form.biography || null,
        note: form.note || null,
        phoneNumber: form.phoneNumber || null,
        occupation: form.occupation || null,
        currentResidence: form.currentResidence || null,
        avatarUrl: form.avatarUrl || null,
        avatarFile,
        generationLevel,
        fatherId: form.fatherId || null,
        motherId: form.motherId || null,
        spouseId: form.spouseId || null,
      });
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      setSaving(false);
    }
  };

  const formatDateInput = (year, month, day) => year && month && day
    ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';
  const updateSolarDate = (field, value) => {
    const [year, month, day] = value ? value.split('-').map(Number) : ['', '', ''];
    update(field === 'birth' ? 'birthYear' : 'deathYear', year);
    update(field === 'birth' ? 'birthMonth' : 'deathMonth', month);
    update(field === 'birth' ? 'birthDay' : 'deathDay', day);
  };

  const nodeOptions = filter => members.filter(filter).map(m => ({
    value: m.id,
    label: m.full_name || m.fullName || 'Chưa đặt tên',
    description: [m.generation || m.generationLevel ? `Đời ${m.generation || m.generationLevel}` : null, m.birth_year || m.birthYear].filter(Boolean).join(' · '),
  }));
  const isFemaleNode = m => m.gender === 'female' || m.gender === 1 || m.gender === '1';
  const setRelation = field => value => update(field, value ? value : '');
  const lunarInputs = prefix => (
    <div className="ft-lunar-inputs">
      <TextField type="number" min={1} max={30} value={form[`${prefix}LunarDay`]} onChange={e => update(`${prefix}LunarDay`, e.target.value)} placeholder="Ngày" aria-label="Ngày âm" />
      <TextField type="number" min={1} max={12} value={form[`${prefix}LunarMonth`]} onChange={e => update(`${prefix}LunarMonth`, e.target.value)} placeholder="Tháng" aria-label="Tháng âm" />
      <TextField type="number" min={1} max={2100} value={form[`${prefix}LunarYear`]} onChange={e => update(`${prefix}LunarYear`, e.target.value)} placeholder="Năm" aria-label="Năm âm" />
    </div>
  );
  const toggleAlive = checked => {
    update('isAlive', checked);
    if (checked) {
      update('deathYear', ''); update('deathMonth', ''); update('deathDay', '');
      update('deathDateLunar', ''); update('deathLunarYear', ''); update('deathLunarMonth', ''); update('deathLunarDay', '');
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      as="form"
      onSubmit={event => { event.preventDefault(); handleSave(); }}
      size="lg"
      title={editingMember ? 'Chỉnh sửa thành viên' : 'Thêm thành viên mới'}
      subtitle={editingMember ? editingMember.full_name : 'Đời được tự suy ra khi chọn cha mẹ hoặc vợ chồng.'}
      icon={<UiIcon name={editingMember ? 'edit' : 'user-plus'} />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<UiIcon name={editingMember ? 'save' : 'plus'} />} loading={saving} disabled={!form.fullName.trim()}>{editingMember ? 'Cập nhật' : 'Thêm thành viên'}</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact onClose={() => setError('')}>{error}</Alert>}
        <div className="ui-form-grid">
          <TextField label="Họ và tên" required value={form.fullName} onChange={e => update('fullName', e.target.value)} placeholder="Ví dụ: Nguyễn Văn A..." data-autofocus />
          <TextField label="Tên húy (tên thờ)" value={form.tabooName} onChange={e => update('tabooName', e.target.value)} placeholder="Không bắt buộc..." />
          <TextField label="Tên tự" value={form.courtesyName} onChange={e => update('courtesyName', e.target.value)} placeholder="Không bắt buộc..." />
          <TextField label="Tên khác" value={form.otherNames} onChange={e => update('otherNames', e.target.value)} placeholder="Tên thường gọi, bí danh..." />
          <Select label="Giới tính" options={[{ value: 0, label: 'Nam' }, { value: 1, label: 'Nữ' }, { value: 2, label: 'Khác' }]} value={Number(form.gender)} onChange={value => update('gender', value)} />
          <TextField label="Đời thứ" type="number" value={form.generationLevel} onChange={e => update('generationLevel', e.target.value)} min={1} max={30} />
          <TextField label="Thứ tự sinh" type="number" value={form.birthOrder} onChange={e => update('birthOrder', e.target.value)} min={1} placeholder="Con thứ..." />
          <div className="ui-field" style={{ justifyContent: 'flex-end', gap: 10, paddingBottom: 8 }}>
            <Checkbox label="Còn sống" checked={form.isAlive} onChange={toggleAlive} />
            <Checkbox label="Thành viên dâu/rể" checked={form.isInLaw} onChange={checked => update('isInLaw', checked)} />
          </div>
        </div>

        <div className="ui-form-grid">
          <DatePicker label="Ngày sinh dương lịch" value={formatDateInput(form.birthYear, form.birthMonth, form.birthDay)} onChange={value => updateSolarDate('birth', value)} />
          <div className="ui-field"><span className="ui-field__label">Ngày sinh âm lịch</span>{lunarInputs('birth')}</div>
          {!form.isAlive && <>
            <DatePicker label="Ngày mất dương lịch" value={formatDateInput(form.deathYear, form.deathMonth, form.deathDay)} onChange={value => updateSolarDate('death', value)} />
            <div className="ui-field"><span className="ui-field__label">Ngày mất âm lịch</span>{lunarInputs('death')}</div>
          </>}
        </div>

        {!editingMember && (
          <div className="ui-form-grid">
            <Select label="Cha" searchable clearable placeholder="Chọn cha" options={nodeOptions(m => !isFemaleNode(m))} value={form.fatherId} onChange={setRelation('fatherId')} />
            <Select label="Mẹ" searchable clearable placeholder="Chọn mẹ" options={nodeOptions(isFemaleNode)} value={form.motherId} onChange={setRelation('motherId')} />
            <Select label="Vợ / chồng" searchable clearable placeholder="Chọn vợ / chồng" options={nodeOptions(() => true)} value={form.spouseId} onChange={setRelation('spouseId')} />
          </div>
        )}

        <TextField label="Tiểu sử" multiline rows={3} value={form.biography} onChange={e => update('biography', e.target.value)} placeholder="Ghi chú về thành viên..." />

        <div className="ui-form-grid">
          <div className="ui-stack" style={{ gap: 8 }}>
            <TextField label="Ảnh đại diện (đường dẫn)" type="url" icon={<UiIcon name="link" />} value={form.avatarUrl} onChange={e => update('avatarUrl', e.target.value)} placeholder="https://..." />
            <FileInput compact accept="image/jpeg,image/png,image/webp" value={avatarFile} onChange={setAvatarFile} hint="Hoặc tải ảnh lên (JPG, PNG, WEBP)" />
          </div>
          <TextField label="Ghi chú riêng" multiline rows={3} value={form.note} onChange={e => update('note', e.target.value)} placeholder="Thông tin bổ sung..." />
        </div>

        <fieldset className="ft-form-fieldset">
          <legend>Thông tin liên hệ và nghề nghiệp</legend>
          <div className="ui-form-grid">
            <TextField label="Số điện thoại" type="tel" icon={<UiIcon name="phone" />} value={form.phoneNumber} onChange={e => update('phoneNumber', e.target.value)} />
            <TextField label="Nghề nghiệp" value={form.occupation} onChange={e => update('occupation', e.target.value)} />
            <TextField fieldClassName="ui-span-all" label="Nơi ở hiện tại" icon={<UiIcon name="map-pin" />} value={form.currentResidence} onChange={e => update('currentResidence', e.target.value)} />
          </div>
        </fieldset>
      </div>
    </ModalShell>
  );
}

/* ─── Tree Node Card ────────────────────────────────────────── */

function PersonHalf({ person, x, y, width, height, colors, minimal }) {
  const cx = x + width / 2;
  const cardH = height || NODE_HEIGHT;
  const initials = person.full_name?.split(' ').slice(-2).map(w => w[0]).join('').toUpperCase() || '?';
  const years = [person.birth_year, person.death_year].filter(Boolean);
  const yearStr = years.length === 2 ? `${years[0]} – ${years[1]}` : years[0] ? `SN ${years[0]}` : '';

  if (minimal) {
    return (
      <>
        <foreignObject x={x + 4} y={y} width={Math.max(width - 8, 0)} height={cardH}>
          <div xmlns="http://www.w3.org/1999/xhtml" style={{
            height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, color: '#2B211B', textAlign: 'center', lineHeight: 1.25,
            overflow: 'hidden', whiteSpace: 'normal', wordBreak: 'break-word'
          }}>
            {person.full_name}
          </div>
        </foreignObject>
        {!person.isAlive && <text x={x + width - 12} y={y + 15} fontSize={11} fill="#756A61">†</text>}
      </>
    );
  }

  return (
    <>
      <defs><clipPath id={`avatar-${person.id}`}><circle cx={cx} cy={y + 46} r={AVATAR_RADIUS} /></clipPath></defs>
      <circle cx={cx} cy={y + 46} r={AVATAR_RADIUS} fill={colors.bg} stroke={colors.border} strokeWidth={2.5} />
      {person.avatar_url ? (
        <image
          href={person.avatar_url.startsWith('http') ? person.avatar_url : `${API_ORIGIN}${person.avatar_url}`}
          x={cx - AVATAR_RADIUS} y={y + 46 - AVATAR_RADIUS} width={AVATAR_RADIUS * 2} height={AVATAR_RADIUS * 2}
          preserveAspectRatio="xMidYMid slice" clipPath={`url(#avatar-${person.id})`} />
      ) : (
        <text x={cx} y={y + 52} textAnchor="middle" fontSize={16} fontWeight={700} fill={colors.text}>{initials}</text>
      )}
      <foreignObject x={x + 6} y={y + 46 + AVATAR_RADIUS + 6} width={Math.max(width - 12, 0)} height={38}>
        <div xmlns="http://www.w3.org/1999/xhtml" style={{
          fontSize: 13, fontWeight: 700, color: '#2B211B', textAlign: 'center',
          lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'
        }}>
          {person.full_name}
        </div>
      </foreignObject>
      {yearStr && (
        <text x={cx} y={y + cardH - 10} textAnchor="middle" fontSize={11} fill="#756A61">
          {yearStr}
        </text>
      )}
      {!person.isAlive && <text x={x + width - 14} y={y + 18} fontSize={14} fill="#756A61">†</text>}
    </>
  );
}

function NodeCard({ member, selectedId, onSelectId, minimal }) {
  if (member.mergedIntoPartner) return null;

  const colors = GENDER_COLORS[member.gender] || GENDER_COLORS.other;
  const isCouple = member.isCoupleLead && !!member.partnerData;
  const cardHeight = member.height || NODE_HEIGHT;
  const leftWidth = member.width || NODE_WIDTH;
  const coupleGap = 14;
  const rightWidth = isCouple ? (member.coupleWidth - leftWidth - RING_GAP + coupleGap) : 0;
  const width = isCouple ? member.coupleWidth : leftWidth;
  const partnerColors = isCouple ? (GENDER_COLORS[member.partnerData.gender] || GENDER_COLORS.other) : null;
  const isSelected = selectedId === member.id || (isCouple && selectedId === member.partnerData.id);
  const centerX = member.x + leftWidth;

  return (
    <g className="gp-card">
      {!isCouple ? (
        <g className="gp-card-half">
          <rect
            className="gp-card-rect"
            x={member.x} y={member.y}
            width={width} height={cardHeight}
            rx={16}
            fill="#FFFFFF"
            stroke={isSelected ? colors.border : (member.isAlive ? colors.border : '#E7DED4')}
            strokeWidth={isSelected ? 2.5 : 1.5}
            style={isSelected ? { filter: `drop-shadow(0 0 10px ${colors.border}90)` } : undefined}
            opacity={member.isAlive ? 1 : 0.75}
          />
          <g onClick={e => { e.stopPropagation(); onSelectId(member.id); }} style={{ cursor: 'pointer' }}>
            <PersonHalf person={member} x={member.x} y={member.y} width={width} height={cardHeight} colors={colors} minimal={minimal} />
          </g>
        </g>
      ) : (
        <>
          <rect
            x={member.x - 6} y={member.y - 6}
            width={width + 12} height={cardHeight + 12}
            rx={20}
            fill="#FFFFFF"
            stroke="#E7DED4"
            strokeWidth={1}
            opacity={0.6}
          />
          <g className="gp-card-half">
            <rect
              className="gp-card-rect gp-card-rect--half"
              x={member.x} y={member.y}
              width={leftWidth} height={cardHeight}
              rx={16}
              fill="#FFFFFF"
              stroke={colors.border}
              strokeWidth={selectedId === member.id ? 2.5 : 1.5}
              style={selectedId === member.id ? { filter: `drop-shadow(0 0 8px ${colors.border}90)` } : undefined}
              opacity={member.isAlive ? 1 : 0.75}
            />
            <g onClick={e => { e.stopPropagation(); onSelectId(member.id); }} style={{ cursor: 'pointer' }}>
              <PersonHalf person={member} x={member.x} y={member.y} width={leftWidth} height={cardHeight} colors={colors} minimal={minimal} />
            </g>
          </g>

          <g className="gp-card-half">
            <rect
              className="gp-card-rect gp-card-rect--half"
              x={centerX + coupleGap} y={member.y}
              width={rightWidth} height={cardHeight}
              rx={16}
              fill="#FFFFFF"
              stroke={partnerColors.border}
              strokeWidth={selectedId === member.partnerData.id ? 2.5 : 1.5}
              style={selectedId === member.partnerData.id ? { filter: `drop-shadow(0 0 8px ${partnerColors.border}90)` } : undefined}
              opacity={member.partnerData.isAlive ? 1 : 0.75}
            />
            <g onClick={e => { e.stopPropagation(); onSelectId(member.partnerData.id); }} style={{ cursor: 'pointer' }}>
              <PersonHalf person={member.partnerData} x={centerX + coupleGap} y={member.y} width={rightWidth} height={cardHeight} colors={partnerColors} minimal={minimal} />
            </g>
          </g>

          <g aria-label="Vợ chồng" fill="none" stroke="#b08a3e" strokeWidth={1.6}>
            <circle cx={centerX + coupleGap / 2 - 3.5} cy={member.y + cardHeight / 2} r={5.5} />
            <circle cx={centerX + coupleGap / 2 + 3.5} cy={member.y + cardHeight / 2} r={5.5} />
          </g>
        </>
      )}
    </g>
  );
}

/* ─── Cụm thu phóng: tự giữ tỉ lệ để khi cuộn chỉ cụm này vẽ lại ─── */
function ZoomControls({ viewRef, listenerRef, disabled }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    listenerRef.current = setScale;
    return () => { listenerRef.current = null; };
  }, [listenerRef]);
  const percent = Math.round(scale * 100);
  const options = [...new Set([25, 50, 75, 100, 125, 150, 200, percent])].sort((a, b) => a - b);
  const change = (value) => {
    if (value === 'fit') viewRef.current?.fit();
    else viewRef.current?.zoomTo(Number(value) / 100);
  };
  return (
    <div className="ft-toolbar-group ft-zoom-group" role="group" aria-label="Thu phóng phả đồ">
      <Button size="sm" variant="outline" color="neutral" iconOnly icon={<UiIcon name="minus" />} onClick={() => viewRef.current?.zoomBy(1 / 1.2)} title="Thu nhỏ" disabled={disabled} />
      <div className="ft-zoom-select">
        <Select size="sm" mobileSheet={false} value={String(percent)} onChange={value => change(String(value))} disabled={disabled}
          options={[...options.map(value => ({ value: String(value), label: `${value}%` })), { value: 'fit', label: 'Vừa khung' }]} />
      </div>
      <Button size="sm" variant="outline" color="neutral" iconOnly icon={<UiIcon name="plus" />} onClick={() => viewRef.current?.zoomBy(1.2)} title="Phóng to" disabled={disabled} />
      <Button size="sm" variant="outline" color="neutral" iconOnly icon={<UiIcon name="maximize" />} onClick={() => viewRef.current?.fit()} title="Vừa khung nhìn" disabled={disabled} />
    </div>
  );
}

/* ─── Main FamilyTree Page ──────────────────────────────────── */
export default function FamilyTree() {
  const { hasPermission, currentTreeId, currentTreeName } = useFamilyTree();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const exportRef = useRef(null);

  const [treeData, setTreeData] = useState({ members: [], relationships: [] });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedNode, setSelectedNode] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [relationForm, setRelationForm] = useState({ type: 'parent', targetId: '' });
  const [relationSaving, setRelationSaving] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const returnToDetailIdRef = useRef(null);
  const [kinship, setKinship] = useState(null);
  const [kinshipFrom, setKinshipFrom] = useState('');
  const [kinshipTo, setKinshipTo] = useState('');
  const [kinshipLoading, setKinshipLoading] = useState(false);
  const kinshipRequestRef = useRef(0);
  // Điều khiển thu phóng cây (RecursiveTree expose qua viewRef)
  const viewRef = useRef(null);
  // Tỉ lệ thu phóng chỉ chuyển cho cụm ZoomControls (không làm cả trang vẽ lại khi cuộn)
  const scaleListenerRef = useRef(null);
  const handleScaleChange = useCallback(scale => scaleListenerRef.current?.(scale), []);
  const [statsOpen, setStatsOpen] = useState(false);
  // Thành viên đang được chỉ trên cây (chọn từ ngăn danh sách, không mở popup chi tiết)
  const [highlightedId, setHighlightedId] = useState(null);

  const dragRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  // Chế độ xem: ẩn sidebar + header, phả đồ chiếm toàn màn hình
  const [viewMode, setViewMode] = useState(false);
  const filterAnchorRef = useRef(null);
  const exportAnchorRef = useRef(null);
  // Ngăn tìm kiếm chỉ vẽ dần từng đợt để danh sách dài không làm giật
  const [drawerLimit, setDrawerLimit] = useState(DRAWER_PAGE_SIZE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settings, setSettings] = useState(() => normalizeTreeDisplaySettings({
    ...DEFAULT_TREE_DISPLAY_SETTINGS,
    title: { ...DEFAULT_TREE_DISPLAY_SETTINGS.title, text: currentTreeName || '' },
  }));
  const [focusRequest, setFocusRequest] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Khổ giấy đang xem trước (đổi tại màn xem trước, không lưu vào cấu hình)
  const [previewPaper, setPreviewPaper] = useState(null);
  // Thông báo đang tạo file; html2canvas chiếm luồng chính nên hiện lớp phủ trước khi chụp
  const [exportBusy, setExportBusy] = useState(null);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    minimalView: false,
    minGeneration: null,
    maxGeneration: null,
    hideInLaw: false,
    hideMale: false,
    hideFemale: false,
    hideAdopted: false,
  });
  const filtersRef = useRef(filters);
  useEffect(() => { filtersRef.current = filters; }, [filters]);


  const exitViewMode = useCallback(() => {
    setViewMode(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { });
  }, []);
  const toggleViewMode = () => {
    if (viewMode) { exitViewMode(); return; }
    setViewMode(true);
    // Thêm toàn màn hình của trình duyệt khi hỗ trợ (không bắt buộc)
    document.documentElement.requestFullscreen?.().catch(() => { });
  };
  useEffect(() => {
    if (!viewMode) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') setViewMode(false); };
    // Thoát toàn màn hình bằng Esc của trình duyệt -> thoát luôn chế độ xem
    const onFullscreenChange = () => { if (!document.fullscreenElement) setViewMode(false); };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [viewMode]);
  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => { }); }, []);

  // Bấm ra ngoài (hoặc Esc) thì đóng popup lọc / xuất
  useEffect(() => {
    if (!filterOpen && !exportOpen) return undefined;
    const onPointerDown = (event) => {
      if (filterOpen && !filterAnchorRef.current?.contains(event.target)) setFilterOpen(false);
      if (exportOpen && !exportAnchorRef.current?.contains(event.target)) setExportOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { setFilterOpen(false); setExportOpen(false); }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [filterOpen, exportOpen]);

  const { toast, confirm } = useFeedback();
  const showToast = useCallback((msg, type = 'success') => {
    if (type === 'error') toast.error(msg);
    else if (type === 'info') toast.info(msg);
    else toast.success(msg);
  }, [toast]);

  useEffect(() => {
    if (!currentTreeId) return undefined;
    let active = true;
    familyTreeService.getTreeDisplaySettings()
      .then(saved => {
        if (!active) return;
        const defaults = normalizeTreeDisplaySettings(DEFAULT_TREE_DISPLAY_SETTINGS);
        const loaded = normalizeTreeDisplaySettings(saved || {
          ...defaults,
          title: { ...defaults.title, text: currentTreeName || '' },
        });
        setSettings(loaded);
      })
      .catch(error => {
        if (active) showToast(error.response?.data?.message || 'Không thể tải cấu hình phả đồ.', 'error');
      });
    return () => { active = false; };
  }, [currentTreeId, currentTreeName, showToast]);

  const saveDisplaySettings = async (draft) => {
    setSettingsSaving(true);
    try {
      const normalized = normalizeTreeDisplaySettings(draft);
      await familyTreeService.saveTreeDisplaySettings(normalized);
      setSettings(normalized);
      setSettingsOpen(false);
      showToast('Đã lưu cấu hình phả đồ.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Không thể lưu cấu hình phả đồ.', 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await memberService.getTreeData();
      const normalizedData = {
        members: Array.isArray(data?.members) ? data.members.filter(Boolean) : [],
        relationships: Array.isArray(data?.relationships) ? data.relationships.filter(Boolean) : [],
      };
      setTreeData(normalizedData);
      return normalizedData;
    } catch (e) {
      setError(e.response?.data?.message || 'Không thể tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);


  useEffect(() => {
    if (searchParams.get('action') === 'create' && !loading) {
      returnToDetailIdRef.current = null;
      setEditingMember(null);
      setModalOpen(true);
    }
  }, [loading, searchParams]);

  const handleSave = async (data) => {
    const { avatarFile, ...memberData } = data;
    let memberId;
    if (editingMember) {
      memberId = editingMember.id;
      await memberService.updateMember(memberId, memberData);
      showToast('Cập nhật thành viên thành công!');
    } else {
      const result = await memberService.createMember(memberData);
      memberId = result.id;
      showToast('Thêm thành viên thành công!');
    }
    if (avatarFile && memberId) {
      await memberService.uploadAvatar(memberId, avatarFile);
    }
    const computed = await loadData();
    if (returnToDetailIdRef.current != null) {
      const reopenId = returnToDetailIdRef.current;
      setSelectedNode(computed?.nodes.find(node => node.id === reopenId) || null);
      returnToDetailIdRef.current = null;
    }
  };

  const handleModalClose = () => {
    setModalOpen(false);
    if (returnToDetailIdRef.current != null) {
      const reopenId = returnToDetailIdRef.current;
      returnToDetailIdRef.current = null;
      setSelectedNode(nodeById.get(String(reopenId)) || nodeById.get(reopenId) || null);
    }
  };

  const handleDelete = async (memberId) => {
    const target = nodeById.get(String(memberId));
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa thành viên?',
      message: <>Xóa <b>{target?.full_name || 'thành viên này'}</b> khỏi gia phả. Hành động không thể khôi phục.</>,
      confirmText: 'Xóa',
    });
    if (!ok) return;
    try {
      await memberService.deleteMember(memberId);
      setSelectedNode(null);
      showToast('Đã xóa thành viên.', 'info');
      await loadData();
    } catch (e) {
      showToast(e.response?.data?.message || 'Không thể xóa thành viên.', 'error');
    }
  };

  const handleRelationSave = async () => {
    if (!selectedNode || !relationForm.targetId || !hasPermission('relationship.manage')) return;
    setRelationSaving(true);
    try {
      const type = relationForm.type === 'spouse' ? 'spouse' : relationForm.type === 'adopted_child' ? 'adopted_child' : 'parent_child';
      const personAId = relationForm.type === 'parent' || relationForm.type === 'adopted_child' ? relationForm.targetId : selectedNode.id;
      const personBId = relationForm.type === 'parent' || relationForm.type === 'adopted_child' ? selectedNode.id : relationForm.targetId;
      await relationshipService.createRelationship({ type, personAId, personBId, order: 1 });
      const computed = await loadData();
      setSelectedNode(computed?.nodes.find(node => node.id === selectedNode.id) || null);
      setRelationForm({ type: 'parent', targetId: '' });
    } catch (e) {
      showToast(e.response?.data?.message || 'Không thể thêm quan hệ.', 'error');
    } finally { setRelationSaving(false); }
  };

  const handleRelationDelete = async relation => {
    if (!hasPermission('relationship.manage') || !relation?.id) return;
    if (!(await confirm({ variant: 'danger', title: 'Xóa quan hệ?', message: 'Quan hệ này sẽ bị xóa khỏi cây gia phả.', confirmText: 'Xóa' }))) return;
    setRelationSaving(true);
    try {
      await relationshipService.deleteRelationship(relation.type === 'marriage' ? 'spouse' : 'parent', relation.id);
      const computed = await loadData();
      setSelectedNode(computed?.nodes.find(node => node.id === selectedNode.id) || null);
    } catch (e) { showToast(e.response?.data?.message || 'Không thể xóa quan hệ.', 'error'); }
    finally { setRelationSaving(false); }
  };

  const handleCheckKinship = async () => {
    if (!kinshipFrom || !kinshipTo) return;
    const requestId = ++kinshipRequestRef.current;
    const fromId = kinshipFrom;
    const toId = kinshipTo;
    setKinshipLoading(true);
    setKinship(null);
    try {
      const result = await memberService.getKinship(fromId, toId);
      if (requestId === kinshipRequestRef.current) setKinship(result);
    } catch (e) {
      showToast('Không thể tính danh xưng.', 'error');
    } finally {
      setKinshipLoading(false);
    }
  };

  useEffect(() => {
    if (kinshipFrom && kinshipTo && kinshipFrom !== kinshipTo) handleCheckKinship();
    else setKinship(null);
  }, [kinshipFrom, kinshipTo]);

  // Xuất ảnh: chờ font sẵn sàng rồi chụp tờ phả đồ ở kích thước thật
  const runExport = async (message, task, errorMessage) => {
    if (exportBusy || !exportRef.current) return;
    setExportBusy(message);
    try {
      await nextPaint();
      await task(exportRef.current);
    } catch (err) {
      console.error(err);
      showToast(errorMessage, 'error');
    } finally {
      setExportBusy(null);
    }
  };

  const exportTreePng = () => runExport('Đang tạo ảnh PNG…',
    root => exportPng(root, { backgroundColor: settings.canvas.backgroundColor }), 'Không thể xuất PNG.');

  const exportTreePdf = (paper = settings.paper) => runExport('Đang tạo file PDF…',
    root => exportPdf(root, { backgroundColor: settings.canvas.backgroundColor, paper }), 'Không thể xuất PDF.');

  const printTree = (paper = settings.paper) => {
    if (exportBusy || !exportRef.current) return;
    // Mở cửa sổ ngay trong lúc bấm để trình duyệt không chặn
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('Cho phép cửa sổ bật lên để in phả đồ.', 'error');
      return;
    }
    printWindow.document.write('<p style="font-family:sans-serif;padding:24px">Đang chuẩn bị bản in…</p>');
    runExport('Đang chuẩn bị bản in…', async root => {
      try {
        await printTreeImage(root, printWindow, { backgroundColor: settings.canvas.backgroundColor, paper });
      } catch (err) {
        printWindow.close();
        throw err;
      }
    }, 'Không thể chuẩn bị bản in.');
  };

  const openPreview = () => {
    setPreviewPaper(settings.paper);
    setPreviewOpen(true);
  };

  const searchNeedle = normalizeText(searchTerm);
  const filteredNodes = treeData.members.filter(n =>
    !searchNeedle || normalizeText(n.full_name || n.fullName).includes(searchNeedle)
  );
  const filteredIds = new Set(filteredNodes.map(n => n.id));
  const nodeById = new Map(treeData.members.map(node => [String(node.id), node]));
  const selectNodeById = (id) => setSelectedNode(nodeById.get(String(id)) || nodeById.get(id) || null);

  const selectedRelations = treeData.relationships.filter(relation => relation.person_a === selectedNode?.id || relation.person_b === selectedNode?.id);
  const selectedParents = selectedRelations.filter(relation => relation.type === 'biological_child' || relation.type === 'adopted_child').filter(relation => relation.person_b === selectedNode?.id);
  const selectedChildren = selectedRelations.filter(relation => relation.type === 'biological_child' || relation.type === 'adopted_child').filter(relation => relation.person_a === selectedNode?.id);
  const selectedSpouses = selectedRelations.filter(relation => relation.type === 'marriage');

  const computeDescendantStats = (node) => {
    if (!node) return null;
    const childIds = selectedChildren.map(relation => relation.person_b);
    const childNodes = childIds.map(id => nodeById.get(String(id))).filter(Boolean);
    const sonCount = childNodes.filter(child => child.gender === 'male').length;
    const daughterCount = childNodes.filter(child => child.gender === 'female').length;

    const inLawIds = new Set();
    let sonsInLaw = 0, daughtersInLaw = 0;
    for (const child of childNodes) {
      const spouseRelations = treeData.relationships.filter(relation => relation.type === 'marriage' && (relation.person_a === child.id || relation.person_b === child.id));
      for (const relation of spouseRelations) {
        const spouseId = relation.person_a === child.id ? relation.person_b : relation.person_a;
        if (inLawIds.has(spouseId)) continue;
        inLawIds.add(spouseId);
        if (child.gender === 'male') daughtersInLaw += 1;
        else if (child.gender === 'female') sonsInLaw += 1;
      }
    }

    let paternalGrandchildren = 0, maternalGrandchildren = 0;
    for (const child of childNodes) {
      const grandchildRelations = treeData.relationships.filter(relation => (relation.type === 'biological_child' || relation.type === 'adopted_child') && relation.person_a === child.id);
      const count = grandchildRelations.length;
      if (child.gender === 'male') paternalGrandchildren += count;
      else if (child.gender === 'female') maternalGrandchildren += count;
    }

    return {
      sonCount, daughterCount,
      totalChildren: childNodes.length,
      sonsInLaw, daughtersInLaw,
      paternalGrandchildren, maternalGrandchildren,
    };
  };
  const descendantStats = computeDescendantStats(selectedNode);

  const edgeColor = (type) => type === 'marriage' ? '#f59e0b' : 'var(--color-border)';

  const maxGenAvailable = Math.max(1, ...treeData.members.map(m => Number(m.generation ?? m.generationLevel ?? 1)), 1);
  const maleCount = treeData.members.filter(member => member.gender === 'male' || member.gender === 0).length;
  const femaleCount = treeData.members.filter(member => member.gender === 'female' || member.gender === 1).length;
  const activeFilterCount = (filters.minimalView ? 1 : 0) + (filters.hideInLaw ? 1 : 0) + (filters.hideMale ? 1 : 0)
    + (filters.hideFemale ? 1 : 0) + (filters.hideAdopted ? 1 : 0)
    + (filters.minGeneration != null && filters.minGeneration > 1 ? 1 : 0)
    + (filters.maxGeneration != null && filters.maxGeneration < maxGenAvailable ? 1 : 0);
  const resetFilters = () => setFilters({ minimalView: false, minGeneration: null, maxGeneration: null, hideInLaw: false, hideMale: false, hideFemale: false, hideAdopted: false });

  // ─── Thống kê nhanh (thẻ dưới góc trái phả đồ) ───
  const totalMembers = treeData.members.length;
  const aliveCount = treeData.members.filter(member => member.isAlive !== false).length;
  const inLawCount = treeData.members.filter(member => member.is_in_law || member.isInLaw).length;
  const percentOf = (count) => (totalMembers ? Math.round(count * 100 / totalMembers) : 0);
  const generationCounts = Array.from({ length: maxGenAvailable }, (_, index) => ({
    level: index + 1,
    count: treeData.members.filter(member => Number(member.generation ?? member.generationLevel ?? 1) === index + 1).length,
  }));
  const maxGenerationCount = Math.max(1, ...generationCounts.map(item => item.count));

  // ─── Chọn đời trên thanh thao tác: "Tất cả" hoặc chỉ 1 đời ───
  const generationValue = !filters.minGeneration && !filters.maxGeneration
    ? 'all'
    : filters.maxGeneration && (filters.minGeneration || 1) === filters.maxGeneration ? String(filters.maxGeneration) : 'custom';
  const changeGenerationView = (value) => {
    if (value === 'all') setFilters(current => ({ ...current, minGeneration: null, maxGeneration: null }));
    else if (value !== 'custom') {
      const generation = Number(value);
      setFilters(current => ({ ...current, minGeneration: generation === 1 ? null : generation, maxGeneration: generation }));
    }
  };

  // ─── Chỉ thành viên trên cây từ ngăn danh sách ───
  const focusMemberOnTree = (member) => {
    if (!member) return;
    resetFilters();
    setHighlightedId(member.id);
    setFocusRequest({ id: member.id, nonce: Date.now() });
    // Trên điện thoại ngăn danh sách che phả đồ -> đóng lại để thấy vị trí thành viên
    if (window.innerWidth < 768) setLeftPanelOpen(false);
  };
  const highlightedMember = highlightedId != null ? nodeById.get(String(highlightedId)) || null : null;

  return (
    <div className={`page family-tree-page${viewMode ? ' is-view-mode' : ''}`} style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', height: '100vh', boxSizing: 'border-box', background: 'var(--color-bg)', color: 'var(--color-text-primary)', fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}>

      <Navbar />

      {settingsOpen && hasPermission('family_info.edit') && createPortal(
        <TreeDisplaySettingsPanel
          settings={settings}
          treeName={currentTreeName}
          onSave={saveDisplaySettings}
          onClose={() => setSettingsOpen(false)}
          saving={settingsSaving}
        />,
        document.body
      )}

      {previewOpen && previewPaper && createPortal(
        <TreePrintPreview
          members={treeData.members}
          relationships={treeData.relationships}
          filters={filters}
          settings={settings}
          paper={previewPaper}
          onPaperChange={setPreviewPaper}
          onDownloadPdf={() => exportTreePdf(previewPaper)}
          onPrint={() => printTree(previewPaper)}
          onClose={() => setPreviewOpen(false)}
          busy={!!exportBusy}
        />,
        document.body
      )}

      {exportBusy && createPortal(
        <div className="ft-export-busy" role="status" aria-live="polite">
          <div className="ft-export-busy-card">
            <span className="ft-export-spinner" aria-hidden="true" />
            <div>
              <strong>{exportBusy}</strong>
              <small>Cây lớn có thể mất vài giây, vui lòng không đóng trang.</small>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Styles Lạc Việt UI */}
      <style>{`
        /* Button Styles */
        .ft-btn-icon {
          width: 42px;
          height: 42px;
          min-width: 42px;
          min-height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: 12px;
          color: var(--color-text-primary);
          cursor: pointer;
          transition: all 0.2s ease;
          padding: 0;
        }
        .ft-btn-icon:hover {
          background: var(--color-bg);
          border-color: var(--color-primary);
          color: var(--color-primary);
        }
        /* Biến thể icon + nhãn chữ: bỏ width cố định 42px để chữ không tràn ra ngoài */
        .ft-btn-icon-label {
          width: auto;
          min-width: auto;
          padding: 0 14px;
          gap: 6px;
          flex-shrink: 0;
          white-space: nowrap;
        }
        .ft-btn-secondary {
          height: 42px;
          min-height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 16px;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: 12px;
          color: var(--color-text-primary);
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .ft-btn-secondary:hover {
          background: var(--color-bg);
          border-color: var(--color-primary);
          color: var(--color-primary);
        }
        .ft-btn-primary {
          height: 42px;
          min-height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 16px;
          background: var(--color-primary);
          border: 1px solid var(--color-primary);
          border-radius: 12px;
          color: var(--color-surface);
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 2px 6px rgba(var(--color-primary-rgb), 0.25);
        }
        .ft-btn-primary:hover {
          background: var(--color-primary-dark);
          border-color: var(--color-primary-dark);
        }

        /* ─── Thanh thao tác gọn ─── */
        .family-tree-page { min-width: 0; overflow: hidden; position: relative; }
        .family-tree-page.is-view-mode { padding-left: 0 !important; }
        .family-tree-page.is-view-mode > .navbar,
        .family-tree-page.is-view-mode > .sidebar,
        .family-tree-page.is-view-mode > .mobile-backdrop { display: none !important; }
        /* Thanh thao tác nổi ở đáy: các nút nối liền thành một thẻ, không viền */
        .ft-toolbar-wrapper { position: absolute; left: 0; right: 0; bottom: 12px; padding: 0 8px; display: flex; justify-content: center; z-index: 30; pointer-events: none; }
        .ft-toolbar-card {
          pointer-events: auto;
          max-width: 100%;
          background: var(--color-surface);
          border: 1px solid var(--color-border-strong);
          border-radius: 14px;
          padding: 0 2px;
          box-shadow: 0 6px 24px rgba(var(--shadow-rgb), 0.18);
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          gap: 0;
          position: relative;
        }
        .ft-toolbar-group { display: flex; align-items: center; gap: 0; }
        /* Vạch ngắn ngăn cách giữa các nút */
        .ft-toolbar-card > * + *,
        .ft-toolbar-group > * + * { position: relative; margin-left: 2px; }
        .ft-toolbar-card > * + *::before,
        .ft-toolbar-group > * + *::before { content: ''; position: absolute; left: -2px; top: 0; bottom: 0; width: 1px; background: var(--color-border); pointer-events: none; }
        .ft-zoom-group { padding: 0; border: 0; border-radius: 0; background: transparent; gap: 0; }
        .ft-toolbar-card .ft-btn-icon,
        .ft-toolbar-card .ft-btn-primary,
        .ft-toolbar-card .ft-btn-secondary { height: 38px; min-height: 38px; border: 0; background: transparent; box-shadow: none; border-radius: 10px; font-size: 0.85rem; }
        .ft-toolbar-card .ft-btn-icon:hover:not(:disabled) { background: var(--color-bg); }
        .ft-toolbar-card .ui-btn { --btn-h: 38px; }
        .ft-toolbar-card .ui-control { --control-h: 38px; }
        .ft-toolbar-card .ui-control { border-radius: 10px; }
        .ft-toolbar-card .ui-btn { border: 0; box-shadow: none; background: transparent; color: var(--color-text-primary); }
        .ft-toolbar-card .ui-btn:hover:not(:disabled) { background: var(--color-bg); color: var(--color-primary); }
        .ft-toolbar-card .ui-control { border: 0; background: transparent; box-shadow: none; }
        .ft-toolbar-card .ui-control:hover:not(.is-disabled) { background: var(--color-bg); }
        .ft-toolbar-card .ft-btn-icon { width: 38px; min-width: 38px; }
        .ft-toolbar-card .ft-btn-icon-label { width: auto; min-width: auto; padding: 0 10px; gap: 6px; font-weight: 600; white-space: nowrap; }
        .ft-toolbar-card .ft-btn-primary { padding: 0 12px; gap: 6px; }
        .ft-btn-icon.is-active { background: var(--color-primary-bg); border-color: var(--color-primary); color: var(--color-primary); }
        .ft-btn-icon:disabled { opacity: .5; cursor: not-allowed; }
        .ft-count-badge { background: var(--color-primary); color: #fff; border-radius: 8px; font-size: 11px; padding: 1px 6px; font-weight: 700; }
        .ft-select-wrap { display: inline-flex; align-items: center; gap: 4px; height: 34px; padding: 0 2px 0 9px; border: 1px solid var(--color-border); border-radius: 9px; background: var(--color-surface); color: var(--color-text-secondary); }
        .ft-select-wrap svg { width: 16px; height: 16px; flex-shrink: 0; }
        .ft-select { height: 32px; border: 0; background: transparent; color: var(--color-text-primary); font: 600 0.85rem system-ui, sans-serif; padding: 0 6px; cursor: pointer; outline: none; max-width: 180px; }
        .ft-zoom-select { width: 92px; }
        .ft-select:disabled { opacity: .5; cursor: not-allowed; }
        .ft-dropdown-anchor { position: relative; }
        .ft-menu-item { width: 100%; height: 36px !important; border: none !important; justify-content: flex-start !important; }

        /* ─── Bộ lọc / Xuất ─── */
        .ft-filter-panel {
          position: absolute; bottom: calc(100% + 10px); left: 0; z-index: 40; width: 280px; padding: 16px;
          background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 14px; box-shadow: 0 12px 32px rgba(var(--shadow-rgb), 0.12);
        }
        .ft-filter-heading { font-size: 0.78rem; font-weight: 700; color: var(--color-text-secondary); margin-bottom: 8px; }
        .ft-filter-check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; margin-bottom: 6px; cursor: pointer; color: var(--color-text-primary); }
        .ft-filter-input { width: 100%; box-sizing: border-box; margin-top: 4px; height: 34px; border: 1px solid var(--color-border); border-radius: 8px; padding: 0 8px; background: var(--color-surface); color: var(--color-text-primary); font-size: 0.83rem; }
        .ft-export-panel {
          position: absolute; bottom: calc(100% + 10px); left: 0; z-index: 40; min-width: 160px; padding: 6px;
          background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 12px; box-shadow: 0 12px 32px rgba(var(--shadow-rgb), 0.12);
        }
        .ft-export-panel--right { left: auto; right: 0; }

        /* ─── Vùng nội dung: ngăn danh sách + phả đồ ─── */
        .family-tree-main-content { display: flex; flex: 1; min-height: 0; overflow: hidden; position: relative; }
        .family-tree-canvas-region { flex: 1; min-width: 0; position: relative; overflow: hidden; background: var(--color-surface); }
        /* Ngăn tìm kiếm nổi đè lên phả đồ full màn hình */
        .ft-drawer {
          position: absolute; left: 10px; top: 10px; bottom: 64px; z-index: 35;
          width: 0; overflow: hidden; display: flex; flex-direction: column;
          background: var(--color-surface); border: 1px solid transparent; border-radius: 16px;
          transition: width .25s ease, border-color .25s ease;
        }
        .ft-drawer:not(.is-open) { border: 0; visibility: hidden; pointer-events: none; }
        .ft-drawer.is-open { width: min(340px, calc(100% - 20px)); border-color: var(--color-border); box-shadow: 0 12px 32px rgba(var(--shadow-rgb), 0.2); }
        .ft-drawer-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border-bottom: 1px solid var(--color-border); color: var(--color-text-primary); font-size: 0.95rem; min-width: 300px; }
        .ft-drawer-close { border: 0; background: none; cursor: pointer; color: var(--color-text-secondary); font-size: 1.1rem; }
        .ft-drawer-search { position: relative; padding: 10px 12px; border-bottom: 1px solid var(--color-border); }
        .ft-drawer-search-icon { position: absolute; left: 22px; top: 50%; transform: translateY(-50%); color: var(--color-text-secondary); display: flex; }
        .ft-drawer-search input { width: 100%; height: 38px; padding: 0 10px 0 36px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; font-size: 0.875rem; color: var(--color-text-primary); outline: none; box-sizing: border-box; }
        .ft-drawer-search input:focus { border-color: var(--color-primary); }
        .ft-drawer-list { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 8px; }
        .ft-drawer-item { display: flex; align-items: center; gap: 4px; border-radius: 10px; border: 1px solid transparent; margin-bottom: 2px; }
        .ft-drawer-item:hover { background: var(--color-bg); }
        .ft-drawer-item.is-active { background: var(--color-primary-bg); border-color: var(--color-primary); }
        .ft-drawer-item-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 8px; border: 0; background: none; cursor: pointer; text-align: left; font: inherit; }
        .ft-drawer-avatar { width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex-shrink: 0; }
        .ft-drawer-item-text { min-width: 0; display: flex; flex-direction: column; }
        .ft-drawer-item-name { font-size: 0.88rem; font-weight: 600; color: var(--color-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ft-drawer-item-sub { font-size: 0.74rem; color: var(--color-text-secondary); }
        .ft-drawer-detail { width: 30px; height: 30px; margin-right: 4px; border: 0; border-radius: 8px; background: transparent; color: var(--color-text-secondary); cursor: pointer; font-size: 1rem; flex-shrink: 0; }
        .ft-drawer-detail:hover { background: var(--color-surface); color: var(--color-primary); }
        .ft-drawer-empty { text-align: center; color: #9CA3AF; padding: 32px 16px; font-size: 0.875rem; }
        .ft-drawer-kinship { padding: 12px 14px; border-top: 1px solid var(--color-border); background: var(--color-bg); }
        .ft-kinship-result { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 10px; padding: 10px 12px; font-size: 0.82rem; }

        /* ─── Thẻ thống kê góc dưới ─── */
        .ft-stats-card { position: absolute; right: 12px; top: 12px; z-index: 20; display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 8px; max-width: calc(100% - 24px); }
        .ft-stats-toggle {
          display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px;
          border: 1px solid var(--color-border); border-radius: 999px; background: var(--color-surface); color: var(--color-text-secondary);
          font: 600 0.85rem system-ui, sans-serif; cursor: pointer; box-shadow: 0 4px 14px rgba(var(--shadow-rgb),0.10);
        }
        .ft-stats-toggle strong { color: var(--color-primary); font-size: 0.95rem; }
        .ft-stats-toggle:hover { border-color: var(--color-primary); }
        .ft-stats-chevron { display: flex; transform: rotate(180deg); transition: transform .2s ease; }
        .ft-stats-chevron.is-open { transform: rotate(0deg); }
        .ft-stats-panel { width: 300px; max-width: 100%; padding: 12px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 14px; box-shadow: 0 12px 32px rgba(var(--shadow-rgb),0.14); }
        .ft-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .ft-stats-grid > div { display: flex; flex-direction: column; padding: 8px; border-radius: 10px; background: var(--color-bg); border: 1px solid var(--color-surface-alt); }
        .ft-stats-grid span { font-size: 0.7rem; color: var(--color-text-secondary); }
        .ft-stats-grid b { font-size: 1.05rem; color: var(--color-text-primary); }
        .ft-stats-grid small { font-size: 0.7rem; color: var(--color-primary); font-weight: 700; }
        .ft-stats-gens { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 2px; }
        .ft-stats-gen { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 30px; padding: 4px 2px; border: 1px solid transparent; border-radius: 8px; background: none; cursor: pointer; }
        .ft-stats-gen:hover { background: var(--color-bg); }
        .ft-stats-gen.is-active { border-color: var(--color-primary); background: var(--color-primary-bg); }
        .ft-stats-gen-bar { width: 12px; height: 44px; display: flex; align-items: flex-end; background: var(--color-surface-alt); border-radius: 4px; overflow: hidden; }
        .ft-stats-gen-bar i { display: block; width: 100%; background: var(--color-primary); border-radius: 4px; }
        .ft-stats-gen b { font-size: 0.72rem; color: var(--color-text-primary); }
        .ft-stats-gen small { font-size: 0.65rem; color: var(--color-text-secondary); }

        /* ─── Xem trước bản in ─── */
        .ft-print-preview { position: fixed; inset: 0; z-index: 1050; display: flex; flex-direction: column; background: rgba(var(--shadow-rgb),0.62); }
        .ft-print-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 10px 18px; background: var(--color-surface); border-bottom: 1px solid var(--color-border); color: var(--color-text-primary); }
        .ft-print-toolbar label { display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; color: var(--color-text-secondary); font-weight: 600; }
        .ft-print-toolbar select { height: 34px; border: 1px solid var(--color-border); border-radius: 8px; padding: 0 8px; background: var(--color-surface); color: var(--color-text-primary); font-weight: 600; }
        .ft-print-toolbar .ft-btn-primary, .ft-print-toolbar .ft-btn-secondary { height: 36px; min-height: 36px; }
        .ft-print-scale { font-size: 0.8rem; color: var(--color-text-secondary); background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 999px; padding: 3px 10px; }
        .ft-print-scale.is-small { color: #9A3412; background: var(--color-primary-bg); border-color: #FDBA74; }
        .ft-print-area { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .ft-print-sheet { position: relative; background: var(--color-surface); box-shadow: 0 12px 40px rgba(0,0,0,0.35); overflow: hidden; }

        /* ─── Đang tạo file ─── */
        .ft-export-busy { position: fixed; inset: 0; z-index: 3000; display: flex; align-items: center; justify-content: center; background: rgba(var(--shadow-rgb),0.35); cursor: progress; }
        .ft-export-busy-card { display: flex; align-items: center; gap: 14px; padding: 18px 22px; background: var(--color-surface); border-radius: 14px; box-shadow: 0 12px 32px rgba(0,0,0,0.2); }
        .ft-export-busy-card strong { display: block; color: var(--color-text-primary); }
        .ft-export-busy-card small { color: var(--color-text-secondary); }
        .ft-export-spinner { width: 28px; height: 28px; border: 3px solid var(--color-primary-bg); border-top-color: var(--color-primary); border-radius: 50%; animation: ft-spin 0.8s linear infinite; flex-shrink: 0; }
        @keyframes ft-spin { to { transform: rotate(360deg); } }

        /* ─── Màn hình nhỏ ─── */
        @media (max-width: 900px) {
          .ft-btn-label { display: none; }
          .ft-toolbar-card .ft-btn-icon-label { width: 34px; min-width: 34px; padding: 0; }
          .ft-toolbar-card .ft-btn-primary { width: 34px; padding: 0; }
          .ft-select { max-width: 120px; }
        }
        @media (max-width: 767px) {
          .ft-toolbar-wrapper { bottom: 8px; }
          .ft-drawer { left: 8px; top: 8px; bottom: 56px; }
          .ft-drawer-head { min-width: 0; }
          .ft-zoom-select { width: 76px; }
          .ft-generation-select { width: 112px; }
          .ft-dropdown-anchor { position: static; }
          .ft-toolbar-card { overflow: visible; }
          .ft-toolbar-card .ft-filter-panel,
          .ft-toolbar-card .ft-export-panel,
          .ft-toolbar-card .ft-export-panel--right { position: fixed; bottom: 60px; left: 8px; right: 8px; width: auto; min-width: 0; }
        }
      `}</style>

      {/* ─── THANH THAO TÁC (gọn 1 hàng) ─── */}
      <div className="ft-toolbar-wrapper">
        <div className="ft-toolbar-card">
          <div className="ft-toolbar-group">
            <button className={`ft-btn-icon ft-btn-icon-label${leftPanelOpen ? ' is-active' : ''}`} onClick={() => { setDrawerLimit(DRAWER_PAGE_SIZE); setLeftPanelOpen(v => !v); }}
              title="Tìm kiếm thành viên & tra danh xưng" aria-expanded={leftPanelOpen} aria-controls="ft-member-drawer">
              <IconSearch />
              <span className="ft-btn-label">Tìm kiếm</span>
            </button>

            <div className="ft-dropdown-anchor" ref={filterAnchorRef}>
              <button className={`ft-btn-icon ft-btn-icon-label${activeFilterCount > 0 ? ' is-active' : ''}`} onClick={() => setFilterOpen(v => !v)} title="Bộ lọc" aria-expanded={filterOpen}>
                <IconFilter />
                <span className="ft-btn-label">Lọc</span>
                {activeFilterCount > 0 && <span className="ft-count-badge">{activeFilterCount}</span>}
              </button>

              {filterOpen && (
                <div className="ft-filter-panel">
                  <div style={{ marginBottom: 14 }}>
                    <Switch label="Chế độ tối giản" description="Chỉ hiện tên trên thẻ" checked={filters.minimalView} onChange={checked => setFilters(f => ({ ...f, minimalView: checked }))} />
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <div className="ft-filter-heading">
                      Hiển thị từ đời {filters.minGeneration || 1} đến {filters.maxGeneration || maxGenAvailable}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <TextField size="sm" label="Từ đời" type="number" min={1} max={maxGenAvailable} value={filters.minGeneration || 1}
                          onChange={event => {
                            const value = Math.max(1, Math.min(maxGenAvailable, Number(event.target.value) || 1));
                            setFilters(current => ({ ...current, minGeneration: value === 1 ? null : value, maxGeneration: current.maxGeneration && current.maxGeneration < value ? null : current.maxGeneration }));
                          }} />
                      <TextField size="sm" label="Đến đời" type="number" min={filters.minGeneration || 1} max={maxGenAvailable} value={filters.maxGeneration || maxGenAvailable}
                          onChange={event => {
                            const value = Math.max(filters.minGeneration || 1, Math.min(maxGenAvailable, Number(event.target.value) || maxGenAvailable));
                            setFilters(current => ({ ...current, maxGeneration: value === maxGenAvailable ? null : value }));
                          }} />
                    </div>
                  </div>

                  <div className="ft-filter-heading">Tùy chọn ẩn</div>
                  <div className="ft-filter-checks">
                    <Checkbox size="sm" label="Ẩn dâu/rể" checked={filters.hideInLaw} onChange={checked => setFilters(f => ({ ...f, hideInLaw: checked }))} />
                    <Checkbox size="sm" label="Ẩn Nam" checked={filters.hideMale} onChange={checked => setFilters(f => ({ ...f, hideMale: checked }))} />
                    <Checkbox size="sm" label="Ẩn Nữ" checked={filters.hideFemale} onChange={checked => setFilters(f => ({ ...f, hideFemale: checked }))} />
                    <Checkbox size="sm" label="Ẩn con nuôi" checked={filters.hideAdopted} onChange={checked => setFilters(f => ({ ...f, hideAdopted: checked }))} />
                  </div>

                  <Button size="sm" variant="outline" color="neutral" fullWidth icon={<UiIcon name="refresh" />} onClick={resetFilters} disabled={activeFilterCount === 0}>
                    Đặt lại bộ lọc
                  </Button>
                </div>
              )}
            </div>

            <div className="ft-generation-select" title="Xem theo đời">
              <Select
                size="sm"
                mobileSheet={false}
                value={generationValue}
                onChange={value => changeGenerationView(String(value))}
                options={[
                  { value: 'all', label: 'Tất cả các đời', icon: <IconTree /> },
                  ...(generationValue === 'custom' ? [{ value: 'custom', label: `Đời ${filters.minGeneration || 1} – ${filters.maxGeneration || maxGenAvailable}`, icon: <IconTree /> }] : []),
                  ...generationCounts.map(item => ({ value: String(item.level), label: `Đời ${item.level}`, description: `${item.count} người`, icon: <IconTree /> })),
                ]}
              />
            </div>
          </div>

          <ZoomControls viewRef={viewRef} listenerRef={scaleListenerRef} disabled={loading || totalMembers === 0} />

          <div className="ft-toolbar-group ft-toolbar-group-end">
            {hasPermission('member_list.create') && (
              <Button size="sm" icon={<UiIcon name="plus" />} onClick={() => { returnToDetailIdRef.current = null; setEditingMember(null); setModalOpen(true); }} title="Thêm thành viên">
                <span className="ft-btn-label">Thêm</span>
              </Button>
            )}

            <Button size="sm" variant="outline" color="neutral" icon={<UiIcon name="settings" />} disabled={!hasPermission('family_info.edit')} onClick={() => setSettingsOpen(true)} title={hasPermission('family_info.edit') ? 'Tùy chỉnh giao diện phả đồ' : 'Cần quyền sửa thông tin gia phả để tùy chỉnh'}>
              <span className="ft-btn-label">Giao diện</span>
            </Button>

            <Button size="sm" variant="outline" color="neutral" icon={<IconViewMode exit={viewMode} />} onClick={toggleViewMode} title={viewMode ? 'Thoát chế độ xem (Esc)' : 'Chế độ xem toàn màn hình'}>
              <span className="ft-btn-label">{viewMode ? 'Thoát' : 'Chế độ xem'}</span>
            </Button>

            <div className="ft-dropdown-anchor" ref={exportAnchorRef}>
              <button className="ft-btn-icon ft-btn-icon-label" disabled={!hasPermission('tree_view.export') || !!exportBusy} onClick={() => setExportOpen(v => !v)} title="Xuất / in cây gia phả" aria-expanded={exportOpen}>
                <IconExport />
                <span className="ft-btn-label">Xuất</span>
              </button>
              {exportOpen && (
                <div className="ft-export-panel ft-export-panel--right">
                  <Button variant="text" color="neutral" fullWidth icon={<UiIcon name="image" />} className="ft-menu-item" onClick={() => { setExportOpen(false); exportTreePng(); }}>Tải ảnh PNG</Button>
                  <Button variant="text" color="neutral" fullWidth icon={<UiIcon name="file" />} className="ft-menu-item" onClick={() => { setExportOpen(false); exportTreePdf(); }}>Xuất PDF</Button>
                  <Button variant="text" color="neutral" fullWidth icon={<UiIcon name="printer" />} className="ft-menu-item" onClick={() => { setExportOpen(false); openPreview(); }}>Xem trước / in</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="family-tree-main-content">

        {/* ─── NGĂN DANH SÁCH (đẩy phả đồ thu hẹp lại để vẫn thấy vị trí thành viên) ─── */}
        <aside id="ft-member-drawer" className={`ft-drawer${leftPanelOpen ? ' is-open' : ''}`} aria-label="Danh sách thành viên" aria-hidden={!leftPanelOpen}>
          {leftPanelOpen && <>
            <div className="ft-drawer-head">
              <strong>Thành viên ({filteredNodes.length})</strong>
              <button className="ft-drawer-close" onClick={() => setLeftPanelOpen(false)} aria-label="Đóng danh sách">✕</button>
            </div>

            <div className="ft-drawer-search-field">
              <TextField
                size="sm"
                icon={<IconSearch />}
                placeholder="Tìm tên (không dấu cũng được)..."
                value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setDrawerLimit(DRAWER_PAGE_SIZE); }}
                onKeyDown={event => { if (event.key === 'Enter' && filteredNodes.length > 0) focusMemberOnTree(filteredNodes[0]); }}
                aria-label="Tìm thành viên"
                autoFocus
              />
            </div>

            <div className="ft-drawer-list" onScroll={event => {
              const list = event.currentTarget;
              if (drawerLimit < filteredNodes.length && list.scrollTop + list.clientHeight >= list.scrollHeight - 200) {
                setDrawerLimit(limit => limit + DRAWER_PAGE_SIZE);
              }
            }}>
              {filteredNodes.slice(0, drawerLimit).map(n => {
                const colors = GENDER_COLORS[n.gender] || GENDER_COLORS.other;
                const active = String(highlightedId) === String(n.id);
                return (
                  <div key={n.id} className={`ft-drawer-item${active ? ' is-active' : ''}`}>
                    <button className="ft-drawer-item-main" onClick={() => focusMemberOnTree(n)} title="Xem vị trí trên phả đồ">
                      <span className="ft-drawer-avatar" style={{ background: colors.bg, borderColor: colors.border, color: colors.text }}>
                        {n.full_name?.split(' ').slice(-1)[0]?.[0]?.toUpperCase()}
                      </span>
                      <span className="ft-drawer-item-text">
                        <span className="ft-drawer-item-name">{n.full_name}</span>
                        <span className="ft-drawer-item-sub">Đời {n.generation || 1} · {n.gender === 'male' ? 'Nam' : n.gender === 'female' ? 'Nữ' : 'Khác'}{n.isAlive === false ? ' · Đã mất' : ''}</span>
                      </span>
                    </button>
                    <button className="ft-drawer-detail" onClick={() => { focusMemberOnTree(n); setSelectedNode(n); }} title="Xem chi tiết" aria-label={`Xem chi tiết ${n.full_name}`}>ⓘ</button>
                  </div>
                );
              })}
              {filteredNodes.length > drawerLimit && <div className="ft-drawer-empty">Cuộn xuống để xem thêm ({filteredNodes.length - drawerLimit} người)…</div>}
              {filteredNodes.length === 0 && <div className="ft-drawer-empty">Không tìm thấy thành viên.</div>}
            </div>

            <div className="ft-drawer-kinship">
              <div className="ft-filter-heading" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tra danh xưng nhanh</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                <Select size="sm" searchable clearable mobileSheet={false} placeholder="Người A" options={treeData.members.map(m => ({ value: m.id, label: m.full_name, description: `Đời ${m.generation || 1}` }))} value={kinshipFrom} onChange={value => setKinshipFrom(value || '')} />
                <Select size="sm" searchable clearable mobileSheet={false} placeholder="Người B" options={treeData.members.map(m => ({ value: m.id, label: m.full_name, description: `Đời ${m.generation || 1}`, disabled: String(m.id) === String(kinshipFrom) }))} value={kinshipTo} onChange={value => setKinshipTo(value || '')} />
              </div>
              {kinshipLoading && <div style={{ fontSize: '0.8rem', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: 6 }}><Spinner size="sm" /> Đang tính...</div>}
              {kinship && (
                <div className="ft-kinship-result">
                  <div style={{ fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: 4 }}>{kinship.description}</div>
                  <div style={{ color: 'var(--color-text-secondary)' }}>A gọi B: <strong style={{ color: 'var(--color-primary)' }}>{kinship.aCallsB}</strong></div>
                  <div style={{ color: 'var(--color-text-secondary)' }}>B gọi A: <strong style={{ color: 'var(--color-primary)' }}>{kinship.bCallsA}</strong></div>
                </div>
              )}
            </div>
          </>}
        </aside>

        {/* Canvas Cây Gia Phả */}
        <div className="family-tree-canvas-region">
          {loading && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg)', flexDirection: 'column', gap: 12 }}>
              <span style={{ color: 'var(--color-primary)' }}><Spinner size="lg" /></span>
              <div style={{ color: 'var(--color-text-secondary)', fontWeight: 500 }}>Đang tải cây gia phả...</div>
            </div>
          )}

          {/* EMPTY STATE */}
          {!loading && treeData.members.length === 0 && (
            <div style={{
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', textAlign: 'center', padding: '24px 16px', background: 'var(--color-bg)'
            }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 8px 0' }}>Chưa có thành viên nào</h2>
              <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary)', margin: '0 0 24px 0', maxWidth: 320, lineHeight: 1.5 }}>
                Hãy thêm thành viên đầu tiên để xây dựng cây gia phả.
              </p>
              {hasPermission('member_list.create') && <Button size="lg" icon={<UiIcon name="plus" />} onClick={() => { returnToDetailIdRef.current = null; setEditingMember(null); setModalOpen(true); }}>Thêm thành viên đầu tiên</Button>}
            </div>
          )}

          {!loading && treeData.members.length > 0 && (
            <RecursiveTree
              members={treeData.members}
              relationships={treeData.relationships}
              filters={filters}
              searchTerm={searchTerm}
              selectedMember={selectedNode || highlightedMember}
              onMemberSelect={setSelectedNode}
              exportRef={exportRef}
              settings={settings}
              focusRequest={focusRequest}
              viewRef={viewRef}
              onScaleChange={handleScaleChange}
            />
          )}

          {/* ─── Thẻ thống kê: bấm để mở thêm số liệu ─── */}
          {!loading && totalMembers > 0 && (
            <div className="ft-stats-card">
              {statsOpen && (
                <div className="ft-stats-panel" id="ft-stats-panel">
                  <div className="ft-stats-grid">
                    <div><span>Số đời</span><b>{maxGenAvailable}</b></div>
                    <div><span>Nam</span><b>{maleCount}</b><small>{percentOf(maleCount)}%</small></div>
                    <div><span>Nữ</span><b>{femaleCount}</b><small>{percentOf(femaleCount)}%</small></div>
                    <div><span>Còn sống</span><b>{aliveCount}</b><small>{percentOf(aliveCount)}%</small></div>
                    <div><span>Đã mất</span><b>{totalMembers - aliveCount}</b><small>{percentOf(totalMembers - aliveCount)}%</small></div>
                    <div><span>Dâu / rể</span><b>{inLawCount}</b></div>
                  </div>
                  <div className="ft-filter-heading" style={{ marginTop: 10 }}>Số người theo đời</div>
                  <div className="ft-stats-gens">
                    {generationCounts.map(item => (
                      <button key={item.level} type="button" className={`ft-stats-gen${generationValue === String(item.level) ? ' is-active' : ''}`}
                        onClick={() => changeGenerationView(generationValue === String(item.level) ? 'all' : String(item.level))}
                        title={`Đời ${item.level}: ${item.count} người — bấm để chỉ xem đời này`}>
                        <span className="ft-stats-gen-bar"><i style={{ height: `${Math.max(8, item.count * 100 / maxGenerationCount)}%` }} /></span>
                        <b>{item.count}</b>
                        <small>Đ{item.level}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button type="button" className="ft-stats-toggle" onClick={() => setStatsOpen(v => !v)} aria-expanded={statsOpen} aria-controls="ft-stats-panel">
                                <strong>{totalMembers}</strong> thành viên
                <span className={`ft-stats-chevron${statsOpen ? ' is-open' : ''}`}><IconChevronDown /></span>
              </button>
            </div>
          )}
        </div>

        {/* Popup chi tiết thành viên */}
        <MemberViewModal
          open={Boolean(selectedNode)}
          member={selectedNode}
          onClose={() => setSelectedNode(null)}
          descendantStats={descendantStats}
          parents={selectedParents}
          spouses={selectedSpouses}
          nodeById={nodeById}
          onNodeClick={node => setSelectedNode(node)}
          hasManagePermission={hasPermission('relationship.manage') && !relationSaving}
          onRelationDelete={handleRelationDelete}
          onOpenProfile={node => openMemberProfile(navigate, location, node.id)}
          onDelete={hasPermission('member_list.delete') ? node => handleDelete(node.id) : undefined}
        />
      </div>{/* end family-tree-main-content */}

      <MemberFormModal
        open={modalOpen}
        onClose={handleModalClose}
        onSave={handleSave}
        members={treeData.members}
        editingMember={editingMember}
      />
    </div>
  );
}