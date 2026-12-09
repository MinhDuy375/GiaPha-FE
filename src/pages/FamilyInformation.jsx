import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import familyInformationService from '../services/familyInformationService';
import masterDataService from '../services/masterDataService';
import { lunarToSolar, solarToLunar } from '../utils/lunarCalendar';
import { useRasterImage } from '../utils/rasterImage';
import '../styles/familyInformation.css';
import {
  Alert, Badge, Button, Icon, Select, Spinner, TextField, useFeedback,
} from '../components/ui';

const fields = [
  { name: 'name', label: 'Tên dòng họ', required: true, maxLength: 255 },
  { name: 'deathAnniversary', label: 'Ngày giỗ (Âm lịch)', maxLength: 100 },
  { name: 'origin', label: 'Nguyên quán', maxLength: 255 },
  { name: 'address', label: 'Địa chỉ', maxLength: 255 },
  { name: 'ethnicity', label: 'Dân tộc', maxLength: 100 },
  { name: 'genealogyFounder', label: 'Người lập gia phả', maxLength: 255 },
];

const emptyInformation = Object.fromEntries(fields.map(field => [field.name, '']));

// Ngày giỗ chung lưu dạng chữ "Âm lịch: 15/7" (ngày/tháng âm lịch, lặp lại hằng năm).
// Vẫn đọc được dữ liệu cũ: "Âm lịch: 15/7/2026 · Dương lịch: 27/8/2026", "Ngày 15 tháng 7 (Âm lịch)" hoặc "15/7 dương lịch".
const CURRENT_YEAR = new Date().getFullYear();
const NO_DATE = { day: '', month: '' };

function parseAnniversary(text) {
  const value = (text || '').trim();
  if (!value) return NO_DATE;
  const lunar = value.match(/Âm lịch:\s*(\d{1,2})\/(\d{1,2})/i);
  if (lunar) return { day: String(Number(lunar[1])), month: String(Number(lunar[2])) };
  const old = value.match(/(\d{1,2})\D+(\d{1,2})/);
  if (!old) return NO_DATE;
  if (/dương|duong/i.test(value)) {
    const date = new Date(CURRENT_YEAR, Number(old[2]) - 1, Number(old[1]));
    const converted = date.getMonth() === Number(old[2]) - 1 ? solarToLunar(date) : null;
    return converted ? { day: String(converted.day), month: String(converted.month) } : NO_DATE;
  }
  return { day: String(Number(old[1])), month: String(Number(old[2])) };
}

const formatAnniversary = ({ day, month }) => (day && month ? `Âm lịch: ${day}/${month}` : '');

const LUNAR_DAY_OPTIONS = Array.from({ length: 30 }, (_, index) => ({ value: String(index + 1), label: `Ngày ${index + 1}` }));
const LUNAR_MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: `Tháng ${index + 1}` }));

// Hai ô chọn ngày và tháng âm lịch của ngày giỗ
function AnniversarySelects({ value, disabled, onChange }) {
  const state = parseAnniversary(value);
  const set = (key, next) => onChange(formatAnniversary({ ...state, [key]: next ? String(next) : '' }));
  return (
    <div className="ui-field fi-span-4">
      <span className="ui-field__label">Ngày giỗ (Âm lịch)</span>
      <div className="fi-lunar-pick">
        <Select size="md" placeholder="Ngày" clearable options={LUNAR_DAY_OPTIONS} value={state.day} disabled={disabled} onChange={next => set('day', next)} />
        <Select size="md" placeholder="Tháng" clearable options={LUNAR_MONTH_OPTIONS} value={state.month} disabled={disabled} onChange={next => set('month', next)} />
      </div>
    </div>
  );
}

// Ba ô ngày - tháng - năm
function DateBoxes({ label, parts }) {
  const cells = [['Ngày', parts?.day], ['Tháng', parts?.month], ['Năm', parts?.year]];
  return (
    <div className="fi-date-row">
      <span className="fi-date-label">{label}</span>
      <div className="fi-date-boxes">
        {cells.map(([name, cell]) => <span key={name} className="fi-date-box"><small>{name}</small><strong>{cell ?? '—'}</strong></span>)}
      </div>
    </div>
  );
}

// Ngày giỗ năm nay và năm sau, tính từ ngày giỗ âm lịch đã nhập (một dòng âm, một dòng dương)
function AnniversaryYear({ title, year, day, month }) {
  const solar = lunarToSolar(Number(day), Number(month), year, false);
  return (
    <div className="fi-year-card">
      <h3>{title} <span>({year})</span></h3>
      <DateBoxes label="Âm lịch" parts={{ day, month, year }} />
      <DateBoxes label="Dương lịch" parts={solar ? { day: solar.getDate(), month: solar.getMonth() + 1, year: solar.getFullYear() } : null} />
    </div>
  );
}

function AnniversaryInfo({ value }) {
  const { day, month } = parseAnniversary(value);
  if (!day || !month) return <p className="fi-note">Chọn ngày và tháng âm lịch ở trên để xem ngày giỗ sắp tới.</p>;
  return (
    <div className="fi-year-grid">
      <AnniversaryYear title="Ngày giỗ năm nay" year={CURRENT_YEAR} day={day} month={month} />
      <AnniversaryYear title="Ngày giỗ dự kiến năm sau" year={CURRENT_YEAR + 1} day={day} month={month} />
    </div>
  );
}

// Bốn góc hoa văn của khung (corner.png là góc trên-phải, lật gương cho các góc còn lại)
const CORNER = 80;
function FrameCorners() {
  const src = useRasterImage('/border/corner.png', 256);
  if (!src) return null;
  const corner = (right, bottom) => (
    <span key={`${right}-${bottom}`} aria-hidden="true" className="fi-corner" style={{
      width: CORNER, height: CORNER,
      [right ? 'right' : 'left']: -CORNER * 0.32, [bottom ? 'bottom' : 'top']: -CORNER * 0.32,
      backgroundImage: `url("${src}")`,
      transform: `scale(${right ? 1 : -1}, ${bottom ? -1 : 1})`,
    }} />
  );
  return <>{corner(true, false)}{corner(false, false)}{corner(true, true)}{corner(false, true)}</>;
}

const pick = data => Object.fromEntries(fields.map(field => [field.name, data[field.name] || '']));

export default function FamilyInformation() {
  const { hasPermission, updateCurrentTreeName } = useFamilyTree();
  const { toast } = useFeedback();
  const canEdit = hasPermission('family_info.edit');
  const [information, setInformation] = useState(emptyInformation);
  const [saved, setSaved] = useState(emptyInformation);
  const [ethnicityOptions, setEthnicityOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([familyInformationService.get(), masterDataService.getOptions('ETHNICITY')])
      .then(([data, options]) => {
        if (!active) return;
        setInformation(pick(data));
        setSaved(pick(data));
        setEthnicityOptions(options);
      })
      .catch(exception => {
        if (active) {
          setLoadFailed(true);
          setError(exception.response?.data?.message || 'Không thể tải thông tin dòng họ.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updateField = (name, value) => {
    setInformation(current => ({ ...current, [name]: value }));
  };

  const editable = canEdit && !loadFailed;
  const dirty = fields.some(field => (information[field.name] || '') !== (saved[field.name] || ''));
  const undo = () => setInformation(saved);

  const save = async event => {
    event.preventDefault();
    if (!editable || !information.name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const updated = await familyInformationService.update(information);
      setInformation(pick(updated));
      setSaved(pick(updated));
      updateCurrentTreeName(updated.name);
      toast.success('Đã cập nhật thông tin dòng họ.');
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể lưu thông tin dòng họ.');
    } finally {
      setSaving(false);
    }
  };

  const ethnicitySelectOptions = [
    ...(information.ethnicity && !ethnicityOptions.some(option => option.dataValue === information.ethnicity)
      ? [{ value: information.ethnicity, label: `Giá trị hiện tại: ${information.ethnicity}` }] : []),
    ...ethnicityOptions.map(option => ({ value: option.dataValue, label: option.name })),
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content fi-page">
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}

        <form className="card fi-card" onSubmit={save}>
          <FrameCorners />
          <h1 className="fi-title">Thông tin dòng họ</h1>
          {loading ? (
            <div style={{ padding: 30, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải thông tin" /></div>
          ) : (
            <div className="ui-stack" style={{ gap: 20 }}>
              <div className="fi-grid">
                {['name', 'origin', 'genealogyFounder', 'address', 'ethnicity'].map(name => fields.find(field => field.name === name)).map(field => (field.name === 'ethnicity' ? (
                  <Select
                    key={field.name}
                    fieldClassName="fi-span-2"
                    label={field.label}
                    searchable
                    clearable
                    placeholder="Chọn dân tộc"
                    disabled={!editable}
                    options={ethnicitySelectOptions}
                    value={information.ethnicity}
                    onChange={value => updateField('ethnicity', value || '')}
                  />
                ) : (
                  <TextField
                    key={field.name}
                    fieldClassName={field.name === 'name' ? 'fi-span-6' : field.name === 'address' ? 'fi-span-6' : 'fi-span-3'}
                    label={field.label}
                    required={field.required}
                    maxLength={field.maxLength}
                    readOnly={!editable}
                    value={information[field.name]}
                    onChange={event => updateField(field.name, event.target.value)}
                    error={field.required && editable && !information[field.name].trim() ? `${field.label} không được để trống.` : undefined}
                  />
                )))}
                <AnniversarySelects value={information.deathAnniversary} disabled={!editable} onChange={value => updateField('deathAnniversary', value)} />
              </div>
              <AnniversaryInfo value={information.deathAnniversary} />
              {editable && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
                  {dirty && <Badge color="warning" dot size="sm" style={{ marginRight: 'auto' }}>Có thay đổi chưa lưu</Badge>}
                  {dirty && <Button variant="text" color="neutral" onClick={undo} disabled={saving}>Hoàn tác</Button>}
                  <Button type="submit" icon={<Icon name="save" />} loading={saving} disabled={!dirty || !information.name.trim()}>Lưu thông tin</Button>
                </div>
              )}
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
