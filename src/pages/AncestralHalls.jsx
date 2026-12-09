import { useCallback, useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import ancestralHallService from '../services/ancestralHallService';
import { API_ORIGIN } from '../services/api';
import { useMasterOptions, optionName } from '../utils/masterOptions';
import { toMemberOptions } from '../utils/memberOptions';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, EmptyState, FileInput, Icon, ModalShell, PageHeader, Select, Switch, Tabs, TextField, YearPicker, useFeedback,
} from '../components/ui';
import '../styles/ancestralHalls.css';

const emptyHall = {
  name: '',
  isPublic: false,
  description: '',
  address: '',
  mapUrl: '',
  managerName: '',
  managerMemberId: '',
  distinction: '',
  notes: '',
};

const errorMessage = (error, fallback) => error.response?.data?.message || fallback;
const asset = path => (path?.startsWith('http') ? path : `${API_ORIGIN}${path}`);
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const byYear = histories => [...(histories || [])].sort((a, b) => a.year - b.year);

function HallImages({ hall, canManage, onUpload, onDelete }) {
  const [busy, setBusy] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(-1);
  const images = hall.images || [];
  const preview = images[previewIndex] || null;
  const upload = async files => {
    if (!files.length) return;
    setBusy(true);
    await onUpload(files);
    setBusy(false);
  };
  const step = delta => setPreviewIndex(index => (index + delta + images.length) % images.length);

  return (
    <section className="hall-images">
      <h3>Hình ảnh nhà thờ <small>({images.length} ảnh · tự đồng bộ vào Thư viện dòng họ)</small></h3>
      {canManage && (
        <div style={{ marginBottom: 12 }}>
          <FileInput
            compact
            multiple
            preview={false}
            accept={IMAGE_ACCEPT}
            value={[]}
            onChange={upload}
            disabled={busy}
            hint={busy ? 'Đang tải ảnh lên...' : 'Ảnh được tải lên ngay khi chọn'}
          />
        </div>
      )}
      {!images.length ? <EmptyState compact icon={<Icon name="images" size={22} />} title="Chưa có ảnh" /> : (
        <div className="hall-images-grid">
          {images.map((image, index) => (
            <figure key={image.id} className="hall-image">
              <button type="button" className="hall-image-open" onClick={() => setPreviewIndex(index)} aria-label="Xem ảnh lớn"><img src={asset(image.fileUrl)} alt={image.caption || image.fileName} loading="lazy" /></button>
              {canManage && <button type="button" className="hall-image-delete" aria-label="Xóa ảnh" title="Xóa ảnh" onClick={() => onDelete(image)}><Icon name="close" size={14} /></button>}
            </figure>
          ))}
        </div>
      )}
      <ModalShell
        open={Boolean(preview)}
        onClose={() => setPreviewIndex(-1)}
        size="lg"
        title={preview?.caption || preview?.fileName}
        footer={images.length > 1 && <>
          <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronLeft" />} title="Ảnh trước" onClick={() => step(-1)} />
          <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronRight" />} title="Ảnh sau" onClick={() => step(1)} />
        </>}
      >
        {preview && <img src={asset(preview.fileUrl)} alt={preview.caption || preview.fileName} style={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', margin: '0 auto', objectFit: 'contain', borderRadius: 'var(--radius-md)' }} />}
      </ModalShell>
    </section>
  );
}

function HallForm({ hall, members, saving, error, onClose, onSave, onHistory }) {
  const [form, setForm] = useState(() => hall ? {
    ...emptyHall,
    ...hall,
    managerName: hall.managerName || hall.managerMemberName || '',
    managerMemberId: hall.managerMemberId || '',
  } : emptyHall);
  const [files, setFiles] = useState([]);

  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const handleSubmit = event => {
    event.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      name: form.name,
      isPublic: form.isPublic,
      description: form.description || null,
      address: form.address || null,
      managerMemberId: form.managerMemberId || null,
      managerName: form.managerName || null,
      distinction: form.distinction || null,
      notes: form.notes || null,
      mapUrl: (form.mapUrl || '').trim() || null,
    }, files);
  };

  const chooseManager = memberId => {
    const selected = members.find(member => String(member.id) === String(memberId));
    setForm(current => ({ ...current, managerMemberId: memberId || '', managerName: selected?.fullName || current.managerName }));
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={handleSubmit}
      size="lg"
      title={hall ? 'Chỉnh sửa nhà thờ' : 'Thêm nhà thờ'}
      icon={<Icon name="building" />}
      busy={saving}
      mobileSheet
      footer={<>
        {hall && <Button variant="text" color="neutral" icon={<Icon name="history" />} onClick={() => onHistory(hall.id)} style={{ marginRight: 'auto' }}>Lịch sử xây dựng & sửa chữa</Button>}
        <Button variant="outline" color="neutral" disabled={saving} onClick={onClose}>Hủy</Button>
        <Button type="submit" loading={saving} disabled={!form.name.trim()}>{saving && files.length ? 'Đang lưu & tải ảnh...' : hall ? 'Cập nhật' : 'Lưu nhà thờ'}</Button>
      </>}
    >
      <div className="ui-form-grid">
        {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
        <TextField fieldClassName="ui-span-all" label="Tên nhà thờ họ" required maxLength={255} value={form.name} onChange={event => update('name', event.target.value)} data-autofocus />
        <Switch className="ui-span-all" label="Công khai" description="Thành viên gia phả đều xem được, kể cả khi không có quyền xem nhà thờ riêng tư." checked={form.isPublic} onChange={checked => update('isPublic', checked)} />
        <TextField fieldClassName="ui-span-all" label="Giới thiệu chung / Mô tả kiến trúc" multiline rows={4} value={form.description || ''} onChange={event => update('description', event.target.value)} />
        <TextField fieldClassName="ui-span-all" label="Địa chỉ nhà thờ" maxLength={500} icon={<Icon name="map-pin" />} value={form.address || ''} onChange={event => update('address', event.target.value)} />
        <TextField
          fieldClassName="ui-span-all"
          label="Liên kết Google Maps"
          type="url"
          placeholder="https://maps.google.com/..."
          maxLength={2048}
          icon={<Icon name="link" />}
          value={form.mapUrl || ''}
          onChange={event => update('mapUrl', event.target.value)}
          helperText={<>Dán liên kết HTTPS của Google Maps; không dán mã iframe. <a href="https://support.google.com/maps/answer/144361" target="_blank" rel="noreferrer">Hướng dẫn lấy liên kết</a></>}
        />
        <Select label="Người quản lý trong gia phả" searchable clearable placeholder="Không liên kết thành viên" options={toMemberOptions(members)} value={form.managerMemberId || ''} onChange={chooseManager} />
        <TextField label="Tên người quản lý" maxLength={255} value={form.managerName || ''} onChange={event => update('managerName', event.target.value)} helperText="Tự điền khi chọn thành viên; sửa được." />
        <TextField fieldClassName="ui-span-all" label="Xếp hạng / Danh hiệu / Quy mô" maxLength={500} value={form.distinction || ''} onChange={event => update('distinction', event.target.value)} />
        <FileInput
          className="ui-span-all"
          label="Tải ảnh nhà thờ lên"
          multiple
          compact
          accept={IMAGE_ACCEPT}
          value={files}
          onChange={setFiles}
          hint={`${hall?.images?.length ? `Nhà thờ đang có ${hall.images.length} ảnh. ` : ''}Ảnh tải lên sẽ tự đồng bộ thành album của nhà thờ trong Thư viện dòng họ.`}
        />
        <TextField fieldClassName="ui-span-all" label="Ghi chú nội bộ" multiline rows={3} value={form.notes || ''} onChange={event => update('notes', event.target.value)} />
      </div>
    </ModalShell>
  );
}

function HallDetail({ hall, canManage, onClose, onEdit, onHistory, onUploadImages, onDeleteImage }) {
  const histories = byYear(hall.histories);
  return (
    <ModalShell
      open
      onClose={onClose}
      size="lg"
      title={hall.name}
      icon={<Icon name="building" />}
      footer={<>
        {canManage && <Button variant="text" color="neutral" icon={<Icon name="history" />} onClick={() => onHistory(hall.id)} style={{ marginRight: 'auto' }}>Quản lý lịch sử tu bổ</Button>}
        {canManage && <Button variant="outline" icon={<Icon name="edit" />} onClick={() => onEdit(hall)}>Sửa thông tin</Button>}
        <Button onClick={onClose}>Đóng</Button>
      </>}
    >
      <div style={{ marginBottom: 14 }}><Badge dot color={hall.isPublic ? 'success' : 'neutral'}>{hall.isPublic ? 'Công khai' : 'Riêng tư'}</Badge></div>
      <dl className="hall-detail-grid">
        <div><dt>Địa chỉ</dt><dd>{hall.address || 'Chưa cập nhật'}</dd></div>
        <div><dt>Người quản lý</dt><dd>{hall.managerMemberName || hall.managerName || 'Chưa cập nhật'}</dd></div>
        <div className="hall-detail-wide"><dt>Giới thiệu / Kiến trúc</dt><dd>{hall.description || 'Chưa cập nhật'}</dd></div>
        <div className="hall-detail-wide"><dt>Xếp hạng / Danh hiệu / Quy mô</dt><dd>{hall.distinction || 'Chưa cập nhật'}</dd></div>
        {hall.notes && <div className="hall-detail-wide"><dt>Ghi chú</dt><dd>{hall.notes}</dd></div>}
        {hall.mapUrl && <div className="hall-detail-wide"><dt>Bản đồ</dt><dd><Button as="a" size="sm" variant="soft" icon={<Icon name="map-pin" />} href={hall.mapUrl} target="_blank" rel="noreferrer">Mở vị trí trên Google Maps</Button></dd></div>}
      </dl>
      <HallImages hall={hall} canManage={canManage} onUpload={onUploadImages} onDelete={onDeleteImage} />
      <section className="hall-history-preview">
        <h3>Lịch sử xây dựng và sửa chữa</h3>
        {!histories.length ? <p className="ui-muted">Chưa có mốc lịch sử.</p> : histories.map(item => (
          <article className="hall-history-entry" key={item.id}>
            <strong><Badge size="sm" color="accent" shape="rounded">{item.year}</Badge> {item.workDescription}</strong>
            <span>{[item.fundingSource, item.responsiblePerson].filter(Boolean).join(' · ') || 'Chưa có thông tin kinh phí / người phụ trách'}</span>
          </article>
        ))}
      </section>
    </ModalShell>
  );
}

const emptyHistory = () => ({ year: String(new Date().getFullYear()), workDescription: '', fundingSource: '', responsiblePerson: '' });

function HistoryModal({ hall, onClose, onSave, onDelete, busy, error }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyHistory);
  const histories = byYear(hall.histories);
  const startEditing = item => {
    setEditing(item);
    setForm({
      year: String(item.year),
      workDescription: item.workDescription,
      fundingSource: item.fundingSource || '',
      responsiblePerson: item.responsiblePerson || '',
    });
  };
  const reset = () => {
    setEditing(null);
    setForm(emptyHistory());
  };
  const submit = async event => {
    event.preventDefault();
    if (!form.year || !form.workDescription.trim()) return;
    const saved = await onSave(editing?.id, { ...form, year: Number(form.year) });
    if (saved) reset();
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      size="lg"
      title="Lịch sử xây dựng và sửa chữa"
      icon={<Icon name="history" />}
      busy={busy}
      mobileSheet
      footer={<Button onClick={onClose}>Đóng</Button>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <form className="ui-form-grid hall-history-form-box" onSubmit={submit}>
          <p className="ui-span-all" style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{editing ? `Sửa mốc năm ${editing.year}` : 'Thêm mốc lịch sử'}</p>
          <YearPicker label="Năm thực hiện" required min="1000" max="9999" value={form.year} onChange={year => setForm(current => ({ ...current, year }))} />
          <TextField label="Kinh phí / Nguồn vốn" maxLength={500} value={form.fundingSource} onChange={event => setForm(current => ({ ...current, fundingSource: event.target.value }))} />
          <TextField fieldClassName="ui-span-all" label="Hạng mục xây dựng / sửa chữa" required multiline rows={2} maxLength={2000} value={form.workDescription} onChange={event => setForm(current => ({ ...current, workDescription: event.target.value }))} />
          <TextField label="Người chịu trách nhiệm" maxLength={255} value={form.responsiblePerson} onChange={event => setForm(current => ({ ...current, responsiblePerson: event.target.value }))} />
          <div className="ui-field" style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end', gap: 8 }}>
            {editing && <Button variant="outline" color="neutral" onClick={reset}>Bỏ sửa</Button>}
            <Button type="submit" icon={<Icon name={editing ? 'save' : 'plus'} />} loading={busy} disabled={!form.year || !form.workDescription.trim()}>{editing ? 'Cập nhật mốc' : 'Thêm mốc'}</Button>
          </div>
        </form>
        <div className="hall-history-list">
          {!histories.length ? <EmptyState compact icon={<Icon name="history" size={22} />} title="Chưa có mốc lịch sử" /> : histories.map(item => (
            <article className={`hall-history-entry${editing?.id === item.id ? ' is-editing' : ''}`} key={item.id}>
              <div><strong><Badge size="sm" color="accent" shape="rounded">{item.year}</Badge> {item.workDescription}</strong><span>{[item.fundingSource, item.responsiblePerson].filter(Boolean).join(' · ') || 'Chưa có thông tin bổ sung'}</span></div>
              <div className="ui-actions-cell">
                <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => startEditing(item)} />
                <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => onDelete(item)} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

export default function AncestralHalls() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canManage = hasPermission('ancestral_hall.manage');
  const canViewPrivate = hasPermission('ancestral_hall.view') || canManage;
  const visibilityOptions = useMasterOptions('VISIBILITY');
  const [halls, setHalls] = useState([]);
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [formHall, setFormHall] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [detailHall, setDetailHall] = useState(null);
  const [historyHall, setHistoryHall] = useState(null);

  const loadHalls = useCallback(async () => {
    const rows = await ancestralHallService.getHalls();
    setHalls(rows);
  }, []);

  useEffect(() => {
    let active = true;
    ancestralHallService.getHalls()
      .then(rows => { if (active) setHalls(rows); })
      .catch(exception => { if (active) setLoadError(errorMessage(exception, 'Không thể tải danh sách nhà thờ.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!canManage) return undefined;
    let active = true;
    ancestralHallService.getMembers()
      .then(rows => { if (active) setMembers(rows); })
      .catch(exception => { if (active) setLoadError(errorMessage(exception, 'Không thể tải danh sách thành viên để chọn người quản lý.')); });
    return () => { active = false; };
  }, [canManage]);

  const filteredHalls = useMemo(() => {
    const needle = normalizeText(search);
    return halls.filter(hall => {
      const matchesText = !needle || normalizeText(`${hall.name} ${hall.address || ''} ${hall.managerMemberName || hall.managerName || ''}`).includes(needle);
      return matchesText && (visibility === 'all' || (visibility === 'public' ? hall.isPublic : !hall.isPublic));
    });
  }, [halls, search, visibility]);

  const openNew = () => {
    setError('');
    setFormHall(null);
    setShowForm(true);
  };

  const openEdit = async hall => {
    setError('');
    try {
      const full = await ancestralHallService.getHall(hall.id);
      setFormHall(full);
      setDetailHall(null);
      setShowForm(true);
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thể tải thông tin nhà thờ.'));
    }
  };

  const openDetail = async hall => {
    try {
      setDetailHall(await ancestralHallService.getHall(hall.id));
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thể tải chi tiết nhà thờ.'));
    }
  };

  const uploadFiles = async (hallId, files) => {
    for (const file of files) await ancestralHallService.uploadImage(hallId, file);
  };

  const saveHall = async (request, files = []) => {
    setSaving(true);
    setError('');
    try {
      let hallId = formHall?.id;
      if (formHall) {
        await ancestralHallService.updateHall(formHall.id, request);
      } else {
        hallId = (await ancestralHallService.createHall(request)).id;
      }
      if (files.length) {
        try {
          await uploadFiles(hallId, files);
        } catch (exception) {
          setShowForm(false);
          setFormHall(null);
          await loadHalls();
          toast.warning(errorMessage(exception, 'Đã lưu nhà thờ nhưng chưa tải được hết ảnh.'));
          return false;
        }
      }
      toast.success(`${formHall ? 'Đã cập nhật thông tin nhà thờ' : 'Đã thêm nhà thờ'}${files.length ? ` và ${files.length} ảnh (đã đồng bộ vào Thư viện dòng họ)` : ''}.`);
      setShowForm(false);
      setFormHall(null);
      await loadHalls();
      return true;
    } catch (exception) {
      setError(errorMessage(exception, 'Không thể lưu thông tin nhà thờ.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const deleteHall = async hall => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa nhà thờ?',
      message: <>Xóa <b>{hall.name}</b> cùng toàn bộ lịch sử xây dựng và sửa chữa.</>,
      confirmText: 'Xóa',
      onConfirm: () => ancestralHallService.deleteHall(hall.id),
    });
    if (!ok) return;
    toast.success('Đã xóa nhà thờ và lịch sử liên quan.');
    await loadHalls();
  };

  const uploadDetailImages = async files => {
    try {
      await uploadFiles(detailHall.id, files);
      setDetailHall(await ancestralHallService.getHall(detailHall.id));
      toast.success(`Đã tải ${files.length} ảnh và đồng bộ vào Thư viện dòng họ.`);
      await loadHalls();
      return true;
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thể tải ảnh nhà thờ.'));
      setDetailHall(await ancestralHallService.getHall(detailHall.id).catch(() => detailHall));
      return false;
    }
  };

  const deleteDetailImage = async image => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa ảnh?',
      message: 'Ảnh cũng bị xóa khỏi Thư viện dòng họ.',
      confirmText: 'Xóa',
      onConfirm: () => ancestralHallService.deleteImage(detailHall.id, image.id),
    });
    if (!ok) return;
    setDetailHall(await ancestralHallService.getHall(detailHall.id));
    toast.success('Đã xóa ảnh.');
    await loadHalls();
  };

  const openHistory = async hallId => {
    setError('');
    try {
      setHistoryHall(await ancestralHallService.getHall(hallId));
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thể tải lịch sử nhà thờ.'));
    }
  };

  const refreshHistoryHall = async () => {
    const updatedHall = await ancestralHallService.getHall(historyHall.id);
    setHistoryHall(updatedHall);
    if (detailHall?.id === updatedHall.id) setDetailHall(updatedHall);
    await loadHalls();
  };

  const saveHistory = async (historyId, request) => {
    setSaving(true);
    setError('');
    try {
      if (historyId) await ancestralHallService.updateHistory(historyHall.id, historyId, request);
      else await ancestralHallService.createHistory(historyHall.id, request);
      await refreshHistoryHall();
      toast.success(historyId ? 'Đã cập nhật mốc lịch sử.' : 'Đã thêm mốc lịch sử.');
      return true;
    } catch (exception) {
      setError(errorMessage(exception, 'Không thể lưu mốc lịch sử.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const deleteHistory = async history => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa mốc lịch sử?',
      message: <>Xóa mốc năm <b>{history.year}</b>: {history.workDescription}</>,
      confirmText: 'Xóa',
      onConfirm: () => ancestralHallService.deleteHistory(historyHall.id, history.id),
    });
    if (!ok) return;
    toast.success('Đã xóa mốc lịch sử.');
    await refreshHistoryHall();
  };

  const publicCount = halls.filter(hall => hall.isPublic).length;
  const filtering = Boolean(search) || visibility !== 'all';

  const columns = [
    {
      key: 'name', title: 'Tên nhà thờ họ', sortable: true, mobilePrimary: true,
      render: hall => (
        <div className="hall-name-cell">
          {hall.coverImageUrl ? <img className="hall-thumb" src={asset(hall.coverImageUrl)} alt="" loading="lazy" /> : <span className="hall-thumb hall-thumb--empty" aria-hidden="true"><Icon name="building" size={18} /></span>}
          <div><strong>{hall.name}</strong>{hall.distinction && <span className="hall-secondary">{hall.distinction}</span>}<span className="hall-secondary">{hall.imageCount || 0} ảnh</span></div>
        </div>
      ),
    },
    { key: 'isPublic', title: 'Trạng thái', sortable: true, sortValue: hall => (hall.isPublic ? 0 : 1), render: hall => <Badge size="sm" dot color={hall.isPublic ? 'success' : 'neutral'}>{optionName(visibilityOptions, hall.isPublic ? 'public' : 'private')}</Badge> },
    {
      key: 'address', title: 'Địa chỉ', sortable: true,
      render: hall => <div>{hall.address || '—'}{hall.mapUrl && <a className="hall-map-link" href={hall.mapUrl} target="_blank" rel="noreferrer"><Icon name="map-pin" size={13} /> Mở bản đồ</a>}</div>,
    },
    { key: 'manager', title: 'Người quản lý', sortable: true, sortValue: hall => hall.managerMemberName || hall.managerName, render: hall => hall.managerMemberName || hall.managerName || '—' },
    { key: 'historyCount', title: 'Lịch sử', sortable: true, align: 'center', render: hall => `${hall.historyCount || 0} mốc` },
    {
      key: 'actions', title: '', align: 'right',
      render: hall => <div className="ui-actions-cell">
        <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="eye" />} title="Xem" onClick={() => openDetail(hall)} />
        {canManage && <>
          <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => openEdit(hall)} />
          <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => deleteHall(hall)} />
        </>}
      </div>,
    },
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content hall-page">
        <PageHeader
          title="Nhà thờ họ"
          actions={canManage && <Button icon={<Icon name="plus" />} onClick={openNew}>Thêm nhà thờ</Button>}
        />

        {loadError && <Alert variant="error" style={{ marginBottom: 16 }}>{loadError}</Alert>}
        <DataTable
          className="hall-list-card"
          columns={columns}
          data={filteredHalls}
          loading={loading}
          pageSize={20}
          onRowClick={openDetail}
          emptyTitle={filtering ? 'Không có nhà thờ phù hợp' : 'Chưa có nhà thờ'}
          emptyDescription={filtering ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Thêm nhà thờ họ hoặc nhà thờ chi phái của dòng họ.'}
          emptyAction={canManage && !filtering && <Button size="sm" icon={<Icon name="plus" />} onClick={openNew}>Thêm nhà thờ</Button>}
          toolbar={<>
            <div style={{ flex: '1 1 240px', maxWidth: 340 }}>
              <TextField size="sm" icon={<Icon name="search" />} aria-label="Tìm nhà thờ" placeholder="Tìm tên nhà thờ, địa chỉ, người quản lý..." value={search} onChange={event => setSearch(event.target.value)} />
            </div>
            {canViewPrivate && (
              <Tabs
                variant="pill"
                size="sm"
                value={visibility}
                onChange={setVisibility}
                aria-label="Lọc trạng thái hiển thị"
                items={[
                  { value: 'all', label: 'Tất cả', count: halls.length },
                  ...visibilityOptions.map(option => ({ value: option.dataValue, label: option.name, count: option.dataValue === 'public' ? publicCount : halls.length - publicCount })),
                ]}
              />
            )}
            <span className="hall-count">{filteredHalls.length} nhà thờ</span>
          </>}
        />
      </main>

      {showForm && <HallForm hall={formHall} members={members} saving={saving} error={error} onClose={() => setShowForm(false)} onSave={saveHall} onHistory={openHistory} />}
      {detailHall && <HallDetail hall={detailHall} canManage={canManage} onClose={() => setDetailHall(null)} onEdit={openEdit} onHistory={openHistory} onUploadImages={uploadDetailImages} onDeleteImage={deleteDetailImage} />}
      {historyHall && <HistoryModal hall={historyHall} busy={saving} error={error} onClose={() => setHistoryHall(null)} onSave={saveHistory} onDelete={deleteHistory} />}
    </div>
  );
}
