import { useEffect, useMemo, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import familyHistoryService from '../services/familyHistoryService';
import { API_ORIGIN } from '../services/api';
import {
  Alert, Button, DatePicker, EmptyState, Icon, ModalShell, PageHeader, Spinner, TextField, useFeedback,
} from '../components/ui';
import '../styles/familyHistory.css';

const MAX_IMAGES = 4;
const emptyForm = { title: '', startDate: '', endDate: '', content: '', location: '' };
const errorMessage = (exception, fallback) => exception.response?.data?.message || fallback;
const toDateInput = value => (value ? String(value).slice(0, 10) : '');
const formatDate = value => {
  if (!value) return '';
  const [year, month, day] = String(value).slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};
const pad = value => String(value).padStart(2, '0');
// Máy chủ trả thời điểm UTC không kèm múi giờ -> đọc là UTC rồi hiển thị theo giờ máy.
const formatStamp = value => {
  if (!value) return '';
  const text = String(value);
  const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(text) ? text : `${text}Z`);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const imageUrl = url => (url?.startsWith('http') ? url : `${API_ORIGIN}${url}`);
const periodText = entry => `${formatDate(entry.startDate)}${entry.endDate && entry.endDate.slice(0, 10) !== entry.startDate.slice(0, 10) ? ` – ${formatDate(entry.endDate)}` : ''}`;
// "Cập nhật lần cuối": lấy người cập nhật cuối, chưa có thì lấy người tạo
const lastUpdate = entry => ({ by: entry.updatedByName || entry.createdByName || '', at: formatStamp(entry.updatedAt || entry.createdAt) });

function HistoryForm({ entry, saving, error, onClose, onSave }) {
  const [form, setForm] = useState(() => entry
    ? { title: entry.title || '', startDate: toDateInput(entry.startDate), endDate: toDateInput(entry.endDate), content: entry.content, location: entry.location || '' }
    : emptyForm);
  const [keptImages, setKeptImages] = useState(() => entry?.images || []);
  const [removedIds, setRemovedIds] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // [{ file, preview }]
  const [imageError, setImageError] = useState('');
  const fileRef = useRef(null);
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));

  useEffect(() => () => newFiles.forEach(item => URL.revokeObjectURL(item.preview)), [newFiles]);

  const total = keptImages.length + newFiles.length;
  const addFiles = event => {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    setImageError('');
    const room = MAX_IMAGES - total;
    const valid = picked.filter(file => ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) && file.size <= 10 * 1024 * 1024);
    if (valid.length < picked.length) setImageError('Chỉ nhận ảnh JPG, PNG, WEBP, GIF tối đa 10MB.');
    if (valid.length > room) setImageError(`Mỗi sự kiện chỉ có tối đa ${MAX_IMAGES} ảnh.`);
    setNewFiles(current => [...current, ...valid.slice(0, room).map(file => ({ file, preview: URL.createObjectURL(file) }))]);
  };
  const removeKept = image => { setKeptImages(current => current.filter(item => item.id !== image.id)); setRemovedIds(current => [...current, image.id]); setImageError(''); };
  const removeNew = index => { setNewFiles(current => current.filter((_, i) => i !== index)); setImageError(''); };

  const submit = event => {
    event.preventDefault();
    if (!form.startDate || !form.content.trim()) return;
    onSave(
      { title: form.title.trim() || null, startDate: form.startDate, endDate: form.endDate || null, content: form.content, location: form.location.trim() || null },
      { files: newFiles.map(item => item.file), removedIds },
    );
  };
  const endBeforeStart = form.endDate && form.startDate && form.endDate < form.startDate;

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={submit}
      title={entry ? 'Sửa sự kiện lịch sử' : 'Thêm sự kiện lịch sử'}
      icon={<Icon name="history" />}
      busy={saving}
      size="lg"
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!form.startDate || !form.content.trim() || endBeforeStart}>{entry ? 'Cập nhật' : 'Thêm sự kiện'}</Button>
      </>}
    >
      <div className="ui-form-grid">
        {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
        <TextField fieldClassName="ui-span-all" label="Tiêu đề" maxLength={255} placeholder="VD: Cụ tổ di cư về làng Đông" value={form.title} onChange={event => update('title', event.target.value)} data-autofocus />
        <DatePicker label="Ngày bắt đầu" showLunar={false} required value={form.startDate} onChange={value => update('startDate', value)} />
        <DatePicker label="Ngày kết thúc" showLunar={false} value={form.endDate} min={form.startDate || undefined} onChange={value => update('endDate', value)} error={endBeforeStart ? 'Ngày kết thúc phải sau ngày bắt đầu.' : undefined} />
        <TextField fieldClassName="ui-span-all" label="Địa điểm" maxLength={500} icon={<Icon name="map-pin" />} placeholder="VD: Làng Đông, huyện Gia Lâm, Hà Nội" value={form.location} onChange={event => update('location', event.target.value)} />
        <TextField fieldClassName="ui-span-all" label="Nội dung" required multiline rows={6} value={form.content} onChange={event => update('content', event.target.value)} />
        <div className="ui-span-all history-images-edit">
          <div className="history-images-head">
            <span className="ui-field__label">Hình ảnh <small>({total}/{MAX_IMAGES})</small></span>
            <Button type="button" size="sm" variant="outline" color="neutral" icon={<Icon name="image" />} disabled={total >= MAX_IMAGES || saving} onClick={() => fileRef.current?.click()}>Thêm ảnh</Button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={addFiles} />
          </div>
          {imageError && <Alert variant="warning" compact>{imageError}</Alert>}
          {total > 0 && (
            <div className="history-thumbs">
              {keptImages.map(image => (
                <div className="history-thumb" key={image.id}>
                  <img src={imageUrl(image.fileUrl)} alt={image.fileName} />
                  <button type="button" aria-label="Xóa ảnh" title="Xóa ảnh" onClick={() => removeKept(image)}><Icon name="close" size={14} /></button>
                </div>
              ))}
              {newFiles.map((item, index) => (
                <div className="history-thumb is-new" key={item.preview}>
                  <img src={item.preview} alt={item.file.name} />
                  <button type="button" aria-label="Bỏ ảnh" title="Bỏ ảnh" onClick={() => removeNew(index)}><Icon name="close" size={14} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

// Thẻ chi tiết bên phải: dữ liệu đầy đủ được tải khi mở (detail), trong lúc chờ hiện vòng quay
function HistoryDrawer({ entry, detail, loading, canManage, onClose, onEdit, onDelete }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const data = detail || entry;
  const update = lastUpdate(data);
  return (
    <aside className="history-drawer" role="dialog" aria-label="Chi tiết sự kiện">
      <header className="history-drawer-head">
        <span className="history-date">{periodText(entry)}</span>
        <div className="history-drawer-actions">
          {canManage && <>
            <Button size="sm" variant="soft" icon={<Icon name="edit" />} disabled={!detail} onClick={() => onEdit(detail)}>Sửa</Button>
            <Button size="sm" variant="outline" color="danger" icon={<Icon name="trash" />} onClick={() => onDelete(entry)}>Xóa</Button>
          </>}
          <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="close" />} title="Đóng" onClick={onClose} />
        </div>
      </header>
      <div className="history-drawer-body">
        <h2 className="history-drawer-title">{entry.title || 'Sự kiện lịch sử'}</h2>
        {!detail ? (
          <div className="history-drawer-loading">{loading ? <Spinner size="md" label="Đang tải chi tiết" /> : <Alert variant="error" compact>Không thể tải chi tiết sự kiện.</Alert>}</div>
        ) : <>
          <p className="history-drawer-content">{detail.content}</p>
          {detail.images?.length > 0 && (
            <div className="history-gallery">
              {detail.images.map(image => (
                <a key={image.id} href={imageUrl(image.fileUrl)} target="_blank" rel="noreferrer" title="Xem ảnh lớn"><img src={imageUrl(image.fileUrl)} alt={image.fileName} /></a>
              ))}
            </div>
          )}
          {detail.location && <p className="history-drawer-location"><Icon name="map-pin" size={16} /><span><small>Địa điểm</small>{detail.location}</span></p>}
          <dl className="history-drawer-meta">
            <div><dt>Ngày tạo</dt><dd>{formatStamp(detail.createdAt)}{detail.createdByName ? ` · ${detail.createdByName}` : ''}</dd></div>
            <div><dt>Cập nhật lần cuối</dt><dd>{update.at}{update.by ? ` · ${update.by}` : ''}</dd></div>
          </dl>
        </>}
      </div>
    </aside>
  );
}

const SORTS = [
  { value: 'custom', label: 'Thứ tự gốc' },
  { value: 'asc', label: 'Cũ → mới' },
  { value: 'desc', label: 'Mới → cũ' },
];

export default function FamilyHistory() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canManage = hasPermission('family_history.manage');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('custom');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Tìm theo từ khóa chạy trên máy chủ (chờ 300ms sau lần gõ cuối); danh sách chỉ gồm phần tóm tắt
  const requestRef = useRef(0);
  const load = (term = search.trim()) => {
    const ticket = ++requestRef.current;
    return familyHistoryService.getEntries(term)
      .then(data => { if (ticket === requestRef.current) { setEntries(data); setError(''); } })
      .catch(exception => { if (ticket === requestRef.current) setError(errorMessage(exception, 'Không thể tải lịch sử dòng họ.')); })
      .finally(() => { if (ticket === requestRef.current) setLoading(false); });
  };
  useEffect(() => {
    const timer = setTimeout(() => load(search.trim()), search ? 300 : 0);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Bấm vào một sự kiện mới gọi dữ liệu đầy đủ của sự kiện đó
  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return null;
      setDetail(null);
      setDetailLoading(true);
      return familyHistoryService.getEntry(selectedId);
    })
      .then(data => { if (active && data) setDetail(data); })
      .catch(() => {})
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedId]);

  const openForm = entry => { setEditing(entry); setFormError(''); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); };

  const save = async (request, { files, removedIds }) => {
    setSaving(true); setFormError('');
    try {
      let id = editing?.id;
      if (editing) await familyHistoryService.update(editing.id, request);
      else id = (await familyHistoryService.create(request)).id;
      for (const imageId of removedIds) await familyHistoryService.removeImage(id, imageId);
      for (const file of files) await familyHistoryService.uploadImage(id, file);
      toast.success(editing ? 'Đã cập nhật sự kiện.' : 'Đã thêm sự kiện vào lịch sử.');
      closeForm();
      await load();
    } catch (exception) {
      setFormError(errorMessage(exception, 'Không thể lưu sự kiện.'));
      await load();
    } finally { setSaving(false); }
  };

  const remove = async entry => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa sự kiện lịch sử?',
      message: <>Xóa <b>{entry.title || formatDate(entry.startDate)}</b> khỏi lịch sử dòng họ.</>,
      confirmText: 'Xóa',
      onConfirm: () => familyHistoryService.remove(entry.id),
    });
    if (!ok) return;
    toast.success('Đã xóa sự kiện.');
    setSelectedId(null);
    await load();
  };

  const filtersActive = Boolean(search.trim() || from || to);
  const visible = useMemo(() => {
    const list = entries.filter(entry => {
      // Lọc theo giai đoạn: sự kiện giao với khoảng [Từ ngày, Đến ngày]
      const start = toDateInput(entry.startDate);
      const end = toDateInput(entry.endDate) || start;
      if (from && end < from) return false;
      if (to && start > to) return false;
      return true;
    });
    if (sort === 'custom') return list;
    const byDate = (a, b) => String(a.startDate).localeCompare(String(b.startDate));
    return [...list].sort((a, b) => (sort === 'asc' ? byDate(a, b) : byDate(b, a)));
  }, [entries, from, to, sort]);

  const cycleSort = () => setSort(current => SORTS[(SORTS.findIndex(item => item.value === current) + 1) % SORTS.length].value);
  const clearFilters = () => { setSearch(''); setFrom(''); setTo(''); setSort('custom'); };
  const selected = entries.find(entry => entry.id === selectedId) || null;
  const sortLabel = SORTS.find(item => item.value === sort).label;

  return (
    <div className="page">
      <Navbar />
      <main className={`page-content history-page${selected ? ' is-split' : ''}`}>
        <PageHeader
          title="Lịch sử dòng họ"
          actions={canManage && <Button icon={<Icon name="plus" />} onClick={() => openForm(null)}>Thêm sự kiện</Button>}
        />
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}

        <div className="history-split">
        <div className="history-main">
        {entries.length > 0 && (
          <div className="history-filters">
            <div className="history-search"><TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm nhanh theo tiêu đề, nội dung, địa điểm" aria-label="Tìm sự kiện" value={search} onChange={event => setSearch(event.target.value)} /></div>
            <div className="history-period">
              <DatePicker size="sm" showLunar={false} aria-label="Từ ngày" placeholder="Từ ngày" value={from} max={to || undefined} onChange={setFrom} />
              <span aria-hidden="true">→</span>
              <DatePicker size="sm" showLunar={false} aria-label="Đến ngày" placeholder="Đến ngày" value={to} min={from || undefined} onChange={setTo} />
            </div>
            <Button size="sm" variant={sort === 'custom' ? 'outline' : 'soft'} color={sort === 'custom' ? 'neutral' : 'primary'} icon={<Icon name="sort" />} onClick={cycleSort} title="Đổi cách sắp xếp: thứ tự gốc, cũ → mới, mới → cũ">{sortLabel}</Button>
            {(filtersActive || sort !== 'custom') && <Button size="sm" variant="text" color="neutral" icon={<Icon name="close" />} onClick={clearFilters}>Xóa lọc</Button>}
          </div>
        )}

        {loading ? <div className="history-empty" style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải lịch sử" /></div>
          : entries.length === 0 ? <div className="card"><EmptyState icon={<Icon name="history" size={28} />} title="Chưa có sự kiện nào" description="Ghi lại các mốc quan trọng: di cư, dựng từ đường, khoa bảng..." action={canManage && <Button size="sm" icon={<Icon name="plus" />} onClick={() => openForm(null)}>Thêm sự kiện</Button>} /></div>
            : visible.length === 0 ? <div className="card"><EmptyState icon={<Icon name="search" size={28} />} title="Không có sự kiện phù hợp" description="Thử đổi từ khóa hoặc khoảng thời gian." action={<Button size="sm" variant="outline" color="neutral" onClick={clearFilters}>Xóa lọc</Button>} /></div>
              : (
                <div className="history-scroll"><ol className="history-timeline">
                  {visible.map(entry => {
                    const update = lastUpdate(entry);
                    return (
                      <li key={entry.id} className="history-item">
                        <span className="history-date history-date-side">{periodText(entry)}</span>
                        <span className="history-dot" aria-hidden="true" />
                        <article className="history-card is-click" role="button" tabIndex={0} onClick={() => setSelectedId(entry.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedId(entry.id); } }}>
                          <header className="history-card-header">
                            <span className="history-date">{periodText(entry)}</span>
                          </header>
                          {entry.title && <h2 className="history-title">{entry.title}</h2>}
                          <p className="history-content">{entry.snippet}</p>
                          {update.at && <p className="history-updated">Cập nhật lần cuối{update.by ? `: ${update.by}` : ''} · {update.at}</p>}
                        </article>
                      </li>
                    );
                  })}
                </ol></div>
              )}
        </div>
        {selected && (
            <HistoryDrawer
              entry={selected}
              detail={detail}
              loading={detailLoading}
              canManage={canManage}
              onClose={() => setSelectedId(null)}
              onEdit={entry => { setSelectedId(null); openForm(entry); }}
              onDelete={remove}
            />
          )}
        </div>
      </main>
      {formOpen && <HistoryForm entry={editing} saving={saving} error={formError} onClose={closeForm} onSave={save} />}
    </div>
  );
}
