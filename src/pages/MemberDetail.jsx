import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import {
  Alert, Button, DatePicker, Icon as UiIcon, ModalShell, Select, Spinner, Tabs, TextField, useFeedback,
} from '../components/ui';
import MemberInfoForm from '../components/MemberInfoForm';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import memberService from '../services/memberService';
import memberProfileService from '../services/memberProfileService';
import { API_ORIGIN } from '../services/api';
import { solarToLunar } from '../utils/lunarCalendar';
import { useMasterOptions, optionName } from '../utils/masterOptions';
import { goBackFromProfile, openMemberProfile } from '../utils/memberProfileNav';
import '../styles/memberDetail.css';

const TABS = [
  { key: 'info', label: 'Thông tin thành viên', icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
  { key: 'names', label: 'Tên gọi', icon: 'M3 5h18v14H3zM7 9h4M7 13h6M15 9h2v4h-2z' },
  { key: 'contact', label: 'Liên lạc - Mạng xã hội', icon: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z' },
  { key: 'career', label: 'Sự nghiệp', icon: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18' },
  { key: 'notes', label: 'Ghi chú', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5' },
];

const pad = value => String(value).padStart(2, '0');
const errorMessage = (exception, fallback) => exception.response?.data?.message || fallback;
const avatarOf = member => (member?.avatarUrl ? (member.avatarUrl.startsWith('http') ? member.avatarUrl : `${API_ORIGIN}${member.avatarUrl}`) : member?.gender === 1 ? '/women.jpg' : '/man.jpg');
const toInput = value => (value ? String(value).slice(0, 10) : '');
const formatDate = value => { if (!value) return ''; const [y, m, d] = String(value).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };

function solarText(year, month, day) {
  if (!year && !month && !day) return '';
  return `${day ? pad(day) : '--'}/${month ? pad(month) : '--'}/${year || '----'}`;
}

function lunarText(dateText, day, month, year, solar) {
  if (dateText) return dateText;
  if (day && month) return `${day}/${month}${year ? `/${year}` : ''}`;
  if (solar?.year && solar?.month && solar?.day) {
    const lunar = solarToLunar(new Date(solar.year, solar.month - 1, solar.day));
    if (lunar) return `${lunar.day}/${lunar.month}/${lunar.year}`;
  }
  return '';
}

function dateLine(solar, lunar) {
  if (!solar && !lunar) return 'Không rõ';
  return [solar && `${solar} (DL)`, lunar && `${lunar} (ÂL)`].filter(Boolean).join(' · ');
}

function Icon({ path, size = 18 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

function EmptyState({ text = 'Không có dữ liệu để hiển thị', action }) {
  return (
    <div className="md-empty">
      <img src="/chimlactrans.png" alt="" />
      <p>{text}</p>
      {action}
    </div>
  );
}

function RelationPeople({ label, people, onOpen, single = false }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md-relation-item">
      <span className="md-relation-label">{label}</span>
      {people.length === 0 ? <span className="md-muted">: Không rõ</span>
        : single && people.length === 1 ? (
          <button type="button" className="md-link" onClick={() => onOpen(people[0].id)}>: {people[0].fullName}</button>
        ) : (
          <span className="md-relation-more">
            <button type="button" className="md-link" onClick={() => setOpen(current => !current)} aria-expanded={open}>: {people.length} người</button>
            {open && (
              <span className="md-relation-pop" role="menu">
                {people.map(person => (
                  <button type="button" key={person.id} role="menuitem" onClick={() => onOpen(person.id)}>
                    <img src={avatarOf(person)} alt="" className={person.isAlive === false ? 'is-deceased' : ''} />
                    <span>{person.fullName}<small>Đời {person.generationLevel || '?'}{person.birthYear ? ` · ${person.birthYear}` : ''}</small></span>
                  </button>
                ))}
              </span>
            )}
          </span>
        )}
    </div>
  );
}

function SectionHeader({ title }) {
  return (
    <div className="md-section-header">
      <h2>{title}</h2>
    </div>
  );
}

function FieldList({ rows }) {
  return (
    <dl className="md-fields">
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || <span className="md-muted">Chưa cập nhật</span>}</dd></div>)}
    </dl>
  );
}

function NamesTab({ member, canEdit, onSave }) {
  const editing = canEdit; // luôn mở sẵn form khi có quyền sửa
  const [form, setForm] = useState({ nickname: member.nickname || '', tabooName: member.tabooName || '', courtesyName: member.courtesyName || '', otherNames: member.otherNames || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try { await onSave(() => memberProfileService.updateNames(member.id, form)); }
    catch (exception) { setError(errorMessage(exception, 'Không thể lưu tên gọi.')); }
    finally { setSaving(false); }
  };
  const fields = [['nickname', 'Tên thường gọi'], ['tabooName', 'Tên húy'], ['courtesyName', 'Tên tự'], ['otherNames', 'Tên gọi khác']];
  return (
    <section>
      <SectionHeader title="Tên gọi" />
      {editing ? (
        <form className="md-form" onSubmit={submit}>
          {error && <Alert variant="error" compact style={{ marginBottom: 12 }}>{error}</Alert>}
          <div className="ui-form-grid">
            {fields.map(([key, label]) => <TextField key={key} label={label} maxLength={255} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} />)}
          </div>
          <div className="md-form-actions"><Button type="submit" icon={<UiIcon name="save" />} loading={saving}>Lưu</Button></div>
        </form>
      ) : <FieldList rows={[['Họ và tên', member.fullName], ...fields.map(([key, label]) => [label, member[key]])]} />}
    </section>
  );
}

const SOCIAL_STYLE = {
  facebook: ['f', '#1877f2'], zalo: ['Z', '#0068ff'], tiktok: ['♪', '#111'], youtube: ['▶', '#e62117'],
  instagram: ['◎', '#c13584'], linkedin: ['in', '#0a66c2'], website: ['⌂', '#4b5563'], other: ['•', '#6b7280'],
};

function ContactTab({ member, socialLinks, canEdit, onSave }) {
  const socialOptions = useMasterOptions('SOCIAL');
  const editing = canEdit; // luôn mở sẵn form khi có quyền sửa
  const [form, setForm] = useState(() => ({
    phoneNumber: member.phoneNumber || '', email: member.email || '', hometown: member.hometown || '', currentResidence: member.currentResidence || '',
    socialLinks: socialLinks.length ? socialLinks.map(link => ({ platform: link.platform, url: link.url })) : [{ platform: 'facebook', url: '' }],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const updateLink = (index, patch) => setForm(current => ({ ...current, socialLinks: current.socialLinks.map((link, i) => (i === index ? { ...link, ...patch } : link)) }));
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try { await onSave(() => memberProfileService.updateContact(member.id, { ...form, socialLinks: form.socialLinks.filter(link => link.url.trim()) })); }
    catch (exception) { setError(errorMessage(exception, 'Không thể lưu thông tin liên lạc.')); }
    finally { setSaving(false); }
  };
  const linkHref = url => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

  return (
    <section>
      <SectionHeader title="Liên lạc - Mạng xã hội" />
      {editing ? (
        <form className="md-form" onSubmit={submit}>
          {error && <Alert variant="error" compact style={{ marginBottom: 12 }}>{error}</Alert>}
          <div className="ui-form-grid">
            <TextField label="Số điện thoại" type="tel" icon={<UiIcon name="phone" />} maxLength={50} value={form.phoneNumber} onChange={event => update('phoneNumber', event.target.value)} />
            <TextField label="Email" type="email" icon={<UiIcon name="mail" />} maxLength={255} value={form.email} onChange={event => update('email', event.target.value)} />
            <TextField label="Quê quán" maxLength={500} value={form.hometown} onChange={event => update('hometown', event.target.value)} />
            <TextField label="Nơi ở hiện tại" icon={<UiIcon name="map-pin" />} value={form.currentResidence} onChange={event => update('currentResidence', event.target.value)} />
          </div>
          <h3 className="md-subheading">Mạng xã hội</h3>
          <div className="md-social-edit">
            {form.socialLinks.map((link, index) => (
              <div key={index} className="md-social-edit-row">
                <Select options={socialOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={link.platform} onChange={value => updateLink(index, { platform: value })} />
                <TextField placeholder="Đường dẫn hoặc tên tài khoản" icon={<UiIcon name="link" />} maxLength={1000} value={link.url} onChange={event => updateLink(index, { url: event.target.value })} aria-label="Đường dẫn" />
                <Button variant="text" color="danger" iconOnly icon={<UiIcon name="trash" />} title="Xóa dòng" onClick={() => update('socialLinks', form.socialLinks.filter((_, i) => i !== index))} />
              </div>
            ))}
            <Button size="sm" variant="soft" icon={<UiIcon name="plus" />} onClick={() => update('socialLinks', [...form.socialLinks, { platform: socialOptions[0]?.dataValue || 'facebook', url: '' }])} style={{ alignSelf: 'flex-start' }}>Thêm tài khoản</Button>
          </div>
          <div className="md-form-actions"><Button type="submit" icon={<UiIcon name="save" />} loading={saving}>Lưu</Button></div>
        </form>
      ) : (
        <>
          <FieldList rows={[
            ['Số điện thoại', member.phoneNumber && <a href={`tel:${member.phoneNumber}`}>{member.phoneNumber}</a>],
            ['Email', member.email && <a href={`mailto:${member.email}`}>{member.email}</a>],
            ['Quê quán', member.hometown],
            ['Nơi ở hiện tại', member.currentResidence],
          ]} />
          <h3 className="md-subheading">Mạng xã hội</h3>
          {socialLinks.length === 0 ? <p className="md-muted">Chưa có tài khoản mạng xã hội.</p> : (
            <div className="md-social-list">
              {socialLinks.map(link => {
                const [glyph, color] = SOCIAL_STYLE[link.platform] || SOCIAL_STYLE.other;
                return (
                  <a key={link.id} className="md-social" href={linkHref(link.url)} target="_blank" rel="noreferrer">
                    <span className="md-social-icon" style={{ background: color }}>{glyph}</span>
                    <span><strong>{optionName(socialOptions, link.platform, link.platform)}</strong><small>{link.url}</small></span>
                  </a>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

const CAREER_HINTS = {
  event: { title: 'Tên sự kiện', organization: 'Nơi diễn ra' },
  education: { title: 'Bậc học / chuyên ngành', organization: 'Trường / cơ sở đào tạo' },
  work: { title: 'Chức danh / công việc', organization: 'Đơn vị / nơi làm việc' },
};

function CareerForm({ career, typeOptions, saving, error, onClose, onSave }) {
  const [form, setForm] = useState(() => ({ type: career?.type || 'work', title: career?.title || '', organization: career?.organization || '', startDate: toInput(career?.startDate), endDate: toInput(career?.endDate), description: career?.description || '' }));
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const hints = CAREER_HINTS[form.type] || CAREER_HINTS.work;
  const endBeforeStart = form.startDate && form.endDate && form.endDate < form.startDate;
  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={event => { event.preventDefault(); if (!form.title.trim() || endBeforeStart) return; onSave({ ...form, startDate: form.startDate || null, endDate: form.endDate || null }); }}
      title={career ? 'Sửa mốc sự nghiệp' : 'Thêm mốc sự nghiệp'}
      icon={<UiIcon name="flag" />}
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!form.title.trim() || endBeforeStart}>{career ? 'Cập nhật' : 'Thêm mốc'}</Button>
      </>}
    >
      <div className="ui-form-grid">
        {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
        <div className="ui-field ui-span-all">
          <span className="ui-field__label">Loại mốc</span>
          <Tabs variant="pill" value={form.type} onChange={value => update('type', value)} aria-label="Loại mốc" items={typeOptions.map(option => ({ value: option.dataValue, label: option.name }))} />
        </div>
        <TextField label={hints.title} required maxLength={255} value={form.title} onChange={event => update('title', event.target.value)} data-autofocus />
        <TextField label={hints.organization} maxLength={255} value={form.organization} onChange={event => update('organization', event.target.value)} />
        <DatePicker label="Từ ngày" value={form.startDate} onChange={value => update('startDate', value)} />
        <DatePicker label="Đến ngày" value={form.endDate} min={form.startDate || undefined} onChange={value => update('endDate', value)} helperText="Để trống nếu vẫn đang diễn ra." error={endBeforeStart ? 'Ngày kết thúc phải sau ngày bắt đầu.' : undefined} />
        <TextField fieldClassName="ui-span-all" label="Mô tả" multiline rows={4} value={form.description} onChange={event => update('description', event.target.value)} />
      </div>
    </ModalShell>
  );
}

function CareerTab({ member, careers, canEdit, onSave }) {
  const typeOptions = useMasterOptions('CAREER');
  const { confirm } = useFeedback();
  const [editing, setEditing] = useState(undefined); // undefined: đóng · null: thêm mới · object: sửa
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async data => {
    setSaving(true); setError('');
    try {
      await onSave(() => (editing ? memberProfileService.updateCareer(member.id, editing.id, data) : memberProfileService.createCareer(member.id, data)));
      setEditing(undefined);
    } catch (exception) { setError(errorMessage(exception, 'Không thể lưu mốc sự nghiệp.')); }
    finally { setSaving(false); }
  };
  const remove = async career => {
    const ok = await confirm({ variant: 'danger', title: 'Xóa mốc sự nghiệp?', message: <>Xóa mốc <b>{career.title}</b>.</>, confirmText: 'Xóa' });
    if (!ok) return;
    await onSave(() => memberProfileService.deleteCareer(member.id, career.id));
  };
  const openForm = career => { setError(''); setEditing(career); };
  return (
    <section>
      <div className="md-section-header"><h2>Sự nghiệp</h2>{canEdit && careers.length > 0 && <Button size="sm" icon={<UiIcon name="plus" />} onClick={() => openForm(null)}>Thêm mốc</Button>}</div>
      {careers.length === 0 ? (
        <EmptyState action={canEdit && <Button size="sm" icon={<UiIcon name="plus" />} onClick={() => openForm(null)}>Thêm dữ liệu</Button>} />
      ) : (
        <ol className="md-timeline">
          {careers.map(career => (
            <li key={career.id}>
              <span className={`md-timeline-dot md-dot--${career.type || 'work'}`} aria-hidden="true" />
              <div className="md-timeline-card">
                <div className="md-timeline-when">
                  <span>{career.startDate ? formatDate(career.startDate) : 'Chưa rõ'}</span>
                  <small>đến {career.endDate ? formatDate(career.endDate) : career.startDate ? 'nay' : 'chưa rõ'}</small>
                </div>
                <div className="md-timeline-main">
                  <span className={`md-type-chip md-type--${career.type || 'work'} is-active`}>{optionName(typeOptions, career.type || 'work', 'Nghề nghiệp')}</span>
                  <strong>{career.title}</strong>
                  {career.organization && <span className="md-timeline-org">{career.organization}</span>}
                </div>
                <p className="md-timeline-desc">{career.description || <span className="md-muted">—</span>}</p>
                {canEdit && <span className="md-timeline-actions ui-actions-cell"><Button size="sm" variant="text" color="neutral" iconOnly icon={<UiIcon name="edit" />} title="Sửa" onClick={() => openForm(career)} /><Button size="sm" variant="text" color="danger" iconOnly icon={<UiIcon name="trash" />} title="Xóa" onClick={() => remove(career)} /></span>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {editing !== undefined && <CareerForm career={editing} typeOptions={typeOptions} saving={saving} error={error} onClose={() => setEditing(undefined)} onSave={save} />}
    </section>
  );
}

function NotesTab({ member, canEdit, onSave }) {
  const editing = canEdit; // luôn mở sẵn form khi có quyền sửa
  const [form, setForm] = useState({ biography: member.biography || '', note: member.note || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try { await onSave(() => memberProfileService.updateNotes(member.id, form)); }
    catch (exception) { setError(errorMessage(exception, 'Không thể lưu ghi chú.')); }
    finally { setSaving(false); }
  };
  return (
    <section>
      <SectionHeader title="Ghi chú" />
      {editing ? (
        <form className="md-form" onSubmit={submit}>
          {error && <Alert variant="error" compact style={{ marginBottom: 12 }}>{error}</Alert>}
          <TextField label="Tiểu sử" multiline rows={7} value={form.biography} onChange={event => setForm(current => ({ ...current, biography: event.target.value }))} />
          <div style={{ marginTop: 12 }}><TextField label="Ghi chú" multiline rows={5} value={form.note} onChange={event => setForm(current => ({ ...current, note: event.target.value }))} /></div>
          <div className="md-form-actions"><Button type="submit" icon={<UiIcon name="save" />} loading={saving}>Lưu</Button></div>
        </form>
      ) : !member.biography && !member.note ? (
        <EmptyState />
      ) : (
        <div className="md-notes">
          {member.biography && <article><h3>Tiểu sử</h3><p>{member.biography}</p></article>}
          {member.note && <article><h3>Ghi chú</h3><p>{member.note}</p></article>}
        </div>
      )}
    </section>
  );
}

export default function MemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { hasPermission } = useFamilyTree();
  const canEdit = hasPermission('member_list.edit');
  const genderOptions = useMasterOptions('GENDER');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isNew = id === 'new';
  const canCreate = hasPermission('member_list.create');
  const [tab, setTab] = useState('info');
  const [allMembers, setAllMembers] = useState([]);

  const load = useCallback(() => {
    if (isNew) return Promise.resolve();
    return memberProfileService.getProfile(id)
      .then(data => { setProfile(data); setError(''); })
      .catch(exception => setError(errorMessage(exception, 'Không thể tải hồ sơ thành viên.')))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  useEffect(() => { load(); }, [load]);

  // Danh sách thành viên để chọn cha/mẹ/vợ chồng khi thêm mới.
  useEffect(() => {
    if (!isNew) return undefined;
    let active = true;
    memberService.getMembers().then(rows => { if (active) setAllMembers(rows); }).catch(() => {});
    return () => { active = false; };
  }, [isNew]);

  const goBack = () => goBackFromProfile(navigate);
  const openOther = memberId => openMemberProfile(navigate, location, memberId);
  const saveAndReload = async action => { await action(); await load(); };

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const changeAvatar = async file => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Ảnh đại diện tối đa 5MB.'); return; }
    setAvatarUploading(true); setError('');
    try { await memberService.uploadAvatar(id, file); setAvatarVersion(Date.now()); await load(); }
    catch (exception) { setError(errorMessage(exception, 'Không thể tải ảnh đại diện.')); }
    finally { setAvatarUploading(false); }
  };

  const saveInfo = async (payload, avatarFile) => {
    if (isNew) {
      const result = await memberService.createMember(payload);
      if (avatarFile && result.id) await memberService.uploadAvatar(result.id, avatarFile);
      // Thay địa chỉ /members/new bằng hồ sơ vừa tạo (không thêm bước vào lịch sử).
      navigate(`/members/${result.id}`, { replace: true });
      return;
    }
    await memberService.updateMember(id, payload);
    if (avatarFile) await memberService.uploadAvatar(id, avatarFile);
    await load();
  };

  if (isNew) {
    return (
      <div className="page">
        <Navbar />
        <main className="page-content md-page">
          <header className="md-header md-header--new card">
            <div className="md-identity"><h1>Thêm thành viên mới</h1><span className="md-generation">Nhập thông tin chung; các mục tên gọi, liên lạc, sự nghiệp, ghi chú bổ sung sau khi lưu.</span></div>
            <div className="md-header-actions"><Button variant="outline" color="neutral" icon={<UiIcon name="chevronLeft" />} onClick={goBack}>Quay lại</Button></div>
          </header>
          <div className="md-content card">
            {canCreate
              ? <MemberInfoForm isNew members={allMembers} onCancel={goBack} onSubmit={saveInfo} />
              : <Alert variant="error">Bạn không có quyền thêm thành viên.</Alert>}
          </div>
        </main>
      </div>
    );
  }

  if (loading || (!profile && !error)) return <div className="page"><Navbar /><main className="page-content md-page"><div className="md-loading" style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải hồ sơ" /></div></main></div>;
  if (!profile) return <div className="page"><Navbar /><main className="page-content md-page"><Alert variant="error" title="Không mở được hồ sơ" action={<Button size="sm" variant="outline" icon={<UiIcon name="chevronLeft" />} onClick={goBack}>Quay lại</Button>}>{error || 'Không tìm thấy thành viên.'}</Alert></main></div>;

  const { member, parents, spouses, children, siblings, careers, socialLinks } = profile;
  const father = parents.filter(item => item.person.gender === 0).map(item => item.person);
  const mother = parents.filter(item => item.person.gender !== 0).map(item => item.person);
  const birthSolar = solarText(member.birthYear, member.birthMonth, member.birthDay);
  const deathSolar = solarText(member.deathYear, member.deathMonth, member.deathDay);
  const birthLunar = lunarText(member.birthDateLunar, member.birthLunarDay, member.birthLunarMonth, member.birthLunarYear, { year: member.birthYear, month: member.birthMonth, day: member.birthDay });
  const deathLunar = member.isAlive ? '' : lunarText(member.deathDateLunar, member.deathLunarDay, member.deathLunarMonth, member.deathLunarYear, { year: member.deathYear, month: member.deathMonth, day: member.deathDay });
  const endYear = member.isAlive ? new Date().getFullYear() : member.deathYear || member.deathLunarYear;
  const startYear = member.birthYear || member.birthLunarYear;
  const age = startYear && endYear && endYear >= startYear ? endYear - startYear : null;
  const ageLabel = member.isAlive ? 'Tuổi' : age !== null && age >= 60 ? 'Hưởng thọ' : 'Hưởng dương';

  return (
    <div className="page">
      <Navbar />
      <main className="page-content md-page">
        {error && <Alert variant="error" compact style={{ marginBottom: 12 }}>{error}</Alert>}
        <header className="md-header card">
          <label className={`md-avatar${member.isAlive === false ? ' is-deceased' : ''}${canEdit ? ' is-editable' : ''}${avatarUploading ? ' is-uploading' : ''}`} title={canEdit ? 'Bấm để đổi ảnh đại diện' : undefined}>
            <img src={avatarVersion && member.avatarUrl ? `${avatarOf(member)}?v=${avatarVersion}` : avatarOf(member)} alt="" onError={event => { event.currentTarget.src = member.gender === 1 ? '/women.jpg' : '/man.jpg'; }} />
            {member.isAlive === false && <span className="md-mourning" aria-hidden="true" />}
            {canEdit && <>
              <span className="md-avatar-edit">{avatarUploading ? 'Đang tải...' : 'Đổi ảnh'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={avatarUploading} onChange={event => { changeAvatar(event.target.files?.[0]); event.target.value = ''; }} />
            </>}
          </label>
          <div className="md-identity">
            <h1>{member.fullName}</h1>
            <span className="md-generation">Đời {member.generationLevel || '?'}{member.isInLaw ? ` · ${member.gender === 1 ? 'Dâu' : 'Rể'}` : ''}</span>
            <dl>
              <div><dt>Ngày sinh</dt><dd>{dateLine(birthSolar, birthLunar)}</dd></div>
              {!member.isAlive && <div><dt>Ngày mất</dt><dd>{dateLine(deathSolar, deathLunar)}</dd></div>}
            </dl>
          </div>
          <div className="md-relations">
            <h2>Quan hệ gia đình</h2>
            <div className="md-relation-grid">
              <RelationPeople label="Bố" people={father} onOpen={openOther} single />
              <RelationPeople label="Vợ/Chồng" people={spouses.map(item => item.person)} onOpen={openOther} />
              <RelationPeople label="Mẹ" people={mother} onOpen={openOther} single />
              <RelationPeople label="Con" people={children.map(item => item.person)} onOpen={openOther} />
              <RelationPeople label="Anh/Chị/Em" people={siblings} onOpen={openOther} />
            </div>
          </div>
          <div className="md-header-actions">
            <Button variant="outline" color="neutral" icon={<UiIcon name="printer" />} onClick={() => window.print()}>In hồ sơ</Button>
            <Button variant="outline" color="neutral" icon={<UiIcon name="chevronLeft" />} onClick={goBack}>Quay lại</Button>
          </div>
        </header>

        <div className="md-body">
          <nav className="md-tabs card" aria-label="Mục hồ sơ">
            <h2>Giới thiệu</h2>
            {TABS.map(item => (
              <button key={item.key} type="button" className={tab === item.key ? 'is-active' : ''} onClick={() => setTab(item.key)} aria-current={tab === item.key ? 'page' : undefined}>
                <Icon path={item.icon} /> {item.label}
              </button>
            ))}
          </nav>
          <div className="md-content card">
            {tab === 'info' && (
              <section>
                <div className="md-section-header"><h2>Thông tin thành viên</h2></div>
                {canEdit ? <MemberInfoForm key={member.id} member={member} onSubmit={saveInfo} /> : <FieldList rows={[
                  ['Họ và tên', member.fullName],
                  ['Giới tính', optionName(genderOptions, member.gender, 'Khác')],
                  ['Đời thứ', member.generationLevel],
                  ['Thứ tự sinh', member.birthOrder ? `Con thứ ${member.birthOrder}` : ''],
                  ['Quan hệ với dòng họ', member.isInLaw ? (member.gender === 1 ? 'Con dâu' : 'Con rể') : 'Con cháu trong họ'],
                  ['Ngày sinh (dương lịch)', birthSolar],
                  ['Ngày sinh (âm lịch)', birthLunar],
                  ['Trạng thái', member.isAlive ? 'Còn sống' : 'Đã mất'],
                  ...(!member.isAlive ? [['Ngày mất (dương lịch)', deathSolar], ['Ngày mất (âm lịch)', deathLunar]] : []),
                  [ageLabel, age !== null ? `${age} tuổi` : ''],
                  ['Nghề nghiệp', member.occupation],
                ]} />}
              </section>
            )}
            {tab === 'names' && <NamesTab member={member} canEdit={canEdit} onSave={saveAndReload} />}
            {tab === 'contact' && <ContactTab member={member} socialLinks={socialLinks} canEdit={canEdit} onSave={saveAndReload} />}
            {tab === 'career' && <CareerTab member={member} careers={careers} canEdit={canEdit} onSave={saveAndReload} />}
            {tab === 'notes' && <NotesTab member={member} canEdit={canEdit} onSave={saveAndReload} />}
          </div>
        </div>
      </main>
    </div>
  );
}
