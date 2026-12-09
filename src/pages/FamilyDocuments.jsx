import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import familyDocumentService from '../services/familyDocumentService';
import { normalizeText } from '../components/ui/internal/utils';
import {
  Alert, Badge, Button, DataTable, FileInput, Icon, ModalShell, PageHeader, Spinner, Switch, Tabs, TextField, useFeedback,
} from '../components/ui';
import '../styles/familyDocuments.css';

const MAX_SIZE = 50 * 1024 * 1024;
const DESCRIPTION_MAX = 300; // giới hạn độ dài mô tả (khớp kiểm tra ở máy chủ)
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.rtf,.odt,.ods,.csv,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.mp3,.wav,.m4a,.mp4,.webm,.mov,.zip,.rar,.7z';
const errorMessage = (exception, fallback) => exception.response?.data?.message || fallback;
const formatDate = value => (value ? new Date(value).toLocaleDateString('vi-VN') : '—');
const formatSize = bytes => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// Loại file xem trực tiếp được trong hệ thống; loại khác giữ cách cũ (mở tab mới / tải về).
const VIEWABLE = [
  { kind: 'pdf', test: (type, name) => type === 'application/pdf' || /\.pdf$/i.test(name) },
  { kind: 'image', test: (type, name) => type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(name) },
  { kind: 'video', test: (type, name) => type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(name) },
  { kind: 'audio', test: (type, name) => type.startsWith('audio/') || /\.(mp3|wav|m4a)$/i.test(name) },
  { kind: 'text', test: (type, name) => type.startsWith('text/') || /\.(txt|csv)$/i.test(name) },
];
const viewKindOf = item => VIEWABLE.find(entry => entry.test(item.contentType || '', item.fileName || ''))?.kind || null;

// Link Google Drive / Docs -> trang /preview nhúng được; link PDF/ảnh trực tiếp cũng xem được.
function embedUrlOf(url) {
  if (!url) return null;
  const drive = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (drive) return { kind: 'frame', src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  const docs = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([^/?#]+)/);
  if (docs) return { kind: 'frame', src: `https://docs.google.com/${docs[1]}/d/${docs[2]}/preview` };
  if (/\.pdf([?#]|$)/i.test(url)) return { kind: 'frame', src: url };
  if (/\.(jpe?g|png|webp|gif)([?#]|$)/i.test(url)) return { kind: 'image', src: url };
  return null;
}

function DocumentViewer({ viewer, onClose, onDownload }) {
  const { item, kind, src, text } = viewer;
  return (
    <ModalShell
      open
      onClose={onClose}
      size="xl"
      title={item.title}
      icon={<Icon name="file" />}
      bodyClassName={`document-viewer-body document-viewer-body--${kind}`}
      footer={<>
        {item.description && <span className="document-viewer-desc" title={item.description}>{item.description}</span>}
        {item.externalUrl && <Button as="a" variant="outline" color="neutral" icon={<Icon name="external" />} href={item.externalUrl} target="_blank" rel="noreferrer">Mở liên kết gốc</Button>}
        {item.hasFile && <Button variant="outline" color="neutral" icon={<Icon name="download" />} onClick={() => onDownload(item)}>Tải về</Button>}
        <Button onClick={onClose}>Đóng</Button>
      </>}
    >
      {(kind === 'pdf' || kind === 'frame') && <iframe title={item.title} src={src} allow="autoplay" />}
      {kind === 'image' && <img src={src} alt={item.title} />}
      {kind === 'video' && <video src={src} controls autoPlay />}
      {kind === 'audio' && <audio src={src} controls autoPlay />}
      {kind === 'text' && <pre>{text}</pre>}
    </ModalShell>
  );
}

function DocumentForm({ document, saving, progress, error, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    title: document?.title || '',
    description: document?.description || '',
    externalUrl: document?.externalUrl || '',
    isPublic: document?.isPublic ?? true,
    removeFile: false,
    file: null,
  }));
  const [localError, setLocalError] = useState('');
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const hasExistingFile = document?.hasFile && !form.removeFile;

  const submit = event => {
    event.preventDefault();
    if (form.file && form.file.size > MAX_SIZE) { setLocalError('File không được vượt quá 50MB.'); return; }
    if (!form.file && !hasExistingFile && !form.externalUrl.trim()) { setLocalError('Vui lòng chọn file hoặc nhập đường dẫn file trực tuyến.'); return; }
    setLocalError('');
    onSave(form);
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={submit}
      title={document ? 'Sửa tư liệu' : 'Đăng tải tư liệu'}
      icon={<Icon name="file" />}
      size="lg"
      busy={saving}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" icon={<Icon name={document ? 'save' : 'upload'} />} loading={saving}>{saving && progress > 0 ? `Đang tải ${progress}%` : document ? 'Cập nhật' : 'Đăng tải'}</Button>
      </>}
    >
      <div className="ui-stack">
        {(localError || error) && <Alert variant="error" compact>{localError || error}</Alert>}
        <TextField label="Tên tư liệu" required maxLength={255} value={form.title} onChange={event => update('title', event.target.value)} data-autofocus />
        <TextField label="Mô tả tư liệu" multiline rows={4} maxLength={DESCRIPTION_MAX} helperText={`${form.description.length}/${DESCRIPTION_MAX} ký tự`} value={form.description} onChange={event => update('description', event.target.value)} />
        {hasExistingFile && !form.file && (
          <Alert variant="info" compact icon={<Icon name="file" size={18} />} action={<Button size="sm" variant="text" color="danger" onClick={() => update('removeFile', true)}>Gỡ file</Button>}>
            File hiện tại: <strong>{document.fileName}</strong> {formatSize(document.fileSize)}. Chọn file mới bên dưới để thay thế.
          </Alert>
        )}
        {document?.hasFile && form.removeFile && !form.file && (
          <Alert variant="warning" compact action={<Button size="sm" variant="text" onClick={() => update('removeFile', false)}>Hoàn tác</Button>}>
            File <strong>{document.fileName}</strong> sẽ bị gỡ khi lưu.
          </Alert>
        )}
        <FileInput
          label="Chọn file"
          accept={ACCEPT}
          maxSize={MAX_SIZE}
          value={form.file}
          onChange={file => update('file', file)}
          disabled={saving}
          hint="Tối đa 50MB · PDF, Word, Excel, PowerPoint, ảnh, âm thanh, video, file nén"
        />
        <TextField label="Đường dẫn file trực tuyến" type="url" maxLength={2048} placeholder="https://drive.google.com/..." icon={<Icon name="link" />} value={form.externalUrl} onChange={event => update('externalUrl', event.target.value)} helperText="Link Google Drive / Docs sẽ xem trực tiếp được trong hệ thống." />
        <Switch
          label="Công khai"
          description="Mọi thành viên có quyền xem tư liệu đều thấy. Tắt để chỉ người quản lý tư liệu xem được."
          checked={form.isPublic}
          onChange={checked => update('isPublic', checked)}
        />
        {saving && progress > 0 && <div className="document-progress" aria-label="Tiến độ tải lên"><div style={{ width: `${progress}%` }} /><span>{progress}%</span></div>}
      </div>
    </ModalShell>
  );
}

export default function FamilyDocuments() {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const canManage = hasPermission('family_document.manage');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [viewer, setViewer] = useState(null);

  const closeViewer = () => {
    if (viewer?.objectUrl) URL.revokeObjectURL(viewer.objectUrl);
    setViewer(null);
  };

  const load = () => familyDocumentService.getDocuments()
    .then(data => { setDocuments(data); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không thể tải danh sách tư liệu.')))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const keyword = normalizeText(search);
    return documents.filter(item =>
      (!keyword || normalizeText(`${item.title} ${item.description || ''} ${item.fileName || ''}`).includes(keyword)) &&
      (visibility === 'all' || (visibility === 'public' ? item.isPublic : !item.isPublic)));
  }, [documents, search, visibility]);

  const save = async form => {
    setSaving(true); setProgress(0); setFormError('');
    const onProgress = event => { if (event.total) setProgress(Math.round(event.loaded / event.total * 100)); };
    try {
      if (editing) await familyDocumentService.update(editing.id, form, onProgress);
      else await familyDocumentService.create(form, onProgress);
      toast.success(editing ? 'Đã cập nhật tư liệu.' : 'Đã đăng tải tư liệu.');
      setFormOpen(false); setEditing(null);
      await load();
    } catch (exception) {
      setFormError(errorMessage(exception, 'Không thể lưu tư liệu.'));
    } finally { setSaving(false); setProgress(0); }
  };

  const remove = async item => {
    const ok = await confirm({
      variant: 'danger',
      title: 'Xóa tư liệu?',
      message: <>Xóa <b>{item.title}</b>. File đã tải lên cũng sẽ bị xóa.</>,
      confirmText: 'Xóa',
      onConfirm: () => familyDocumentService.remove(item.id),
    });
    if (!ok) return;
    toast.success('Đã xóa tư liệu.');
    await load();
  };

  const view = async item => {
    if (!item.hasFile) {
      const embed = embedUrlOf(item.externalUrl);
      if (embed) setViewer({ item, ...embed });
      else window.open(item.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const kind = viewKindOf(item);
    if (kind) {
      // Xem ngay trong hệ thống: nạp file qua API (có token) rồi hiển thị trong popup.
      setBusyId(item.id);
      try {
        const blob = await familyDocumentService.getFile(item.id, true);
        const typed = new Blob([blob], { type: item.contentType || blob.type });
        if (kind === 'text') setViewer({ item, kind, text: await typed.text() });
        else {
          const objectUrl = URL.createObjectURL(typed);
          setViewer({ item, kind, src: objectUrl, objectUrl });
        }
      } catch (exception) {
        toast.error(errorMessage(exception, 'Không thể mở tư liệu.'));
      } finally { setBusyId(null); }
      return;
    }
    // Định dạng không xem trực tiếp được (Word, Excel, file nén...): mở tab mới như trước.
    const tab = window.open('', '_blank');
    setBusyId(item.id);
    try {
      const blob = await familyDocumentService.getFile(item.id, true);
      const url = URL.createObjectURL(new Blob([blob], { type: item.contentType || blob.type }));
      if (tab) tab.location.replace(url); else window.open(url, '_blank');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (exception) {
      tab?.close();
      toast.error(errorMessage(exception, 'Không thể mở tư liệu.'));
    } finally { setBusyId(null); }
  };

  const download = async item => {
    if (!item.hasFile) { window.open(item.externalUrl, '_blank', 'noopener,noreferrer'); return; }
    setBusyId(item.id);
    try {
      const blob = await familyDocumentService.getFile(item.id, false);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.fileName || item.title;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thể tải tư liệu.'));
    } finally { setBusyId(null); }
  };

  const openForm = item => { setEditing(item); setFormError(''); setFormOpen(true); };
  const publicCount = documents.filter(item => item.isPublic).length;
  const filtering = Boolean(search) || visibility !== 'all';

  const columns = [
    {
      key: 'title', title: 'Tên tư liệu', sortable: true, mobilePrimary: true,
      render: item => <strong className="documents-name" title={item.title}>{item.title}</strong>,
    },
    {
      key: 'description', title: 'Mô tả', sortable: true, sortValue: item => item.description || '',
      render: item => (item.description ? <span className="documents-description" title={item.description}>{item.description}</span> : <span className="documents-secondary">—</span>),
    },
    {
      key: 'fileName', title: 'File / Đường dẫn', sortable: true, sortValue: item => item.fileName || item.externalUrl,
      render: item => <div>
        {item.hasFile && <span className="documents-file"><Icon name="file" size={14} /> {item.fileName}<small> {formatSize(item.fileSize)}</small></span>}
        {item.externalUrl && <a className="documents-link" href={item.externalUrl} target="_blank" rel="noreferrer" title={item.externalUrl}><Icon name="link" size={14} /> Đường dẫn trực tuyến</a>}
      </div>,
    },
    { key: 'isPublic', title: 'Trạng thái', sortable: true, sortValue: item => (item.isPublic ? 0 : 1), render: item => <Badge size="sm" dot color={item.isPublic ? 'success' : 'neutral'}>{item.isPublic ? 'Công khai' : 'Không công khai'}</Badge> },
    { key: 'createdAt', title: 'Người đăng', sortable: true, sortValue: item => new Date(item.createdAt).getTime(), render: item => <span className="documents-poster">{item.createdByName || '—'}<span className="documents-poster-date"> · {formatDate(item.createdAt)}</span></span> },
    {
      key: 'actions', title: '', align: 'right',
      render: item => busyId === item.id
        ? <span style={{ color: 'var(--color-primary)', paddingRight: 12 }}><Spinner size="sm" label="Đang xử lý" /></span>
        : <div className="ui-actions-cell">
          <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="eye" />} title="Xem" onClick={() => view(item)} disabled={Boolean(busyId)} />
          <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="download" />} title="Tải về" onClick={() => download(item)} disabled={Boolean(busyId)} />
          {canManage && <>
            <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Sửa" onClick={() => openForm(item)} />
            <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => remove(item)} />
          </>}
        </div>,
    },
  ];

  return (
    <div className="page">
      <Navbar />
      <main className="page-content documents-page">
        <PageHeader
          title="Tư liệu dòng họ"
          actions={canManage && <Button icon={<Icon name="upload" />} onClick={() => openForm(null)}>Đăng tải tư liệu</Button>}
        />
        {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          pageSize={20}
          onRowClick={item => { if (!busyId) view(item); }}
          emptyTitle={filtering ? 'Không có tư liệu phù hợp' : 'Chưa có tư liệu'}
          emptyDescription={filtering ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Lưu trữ sắc phong, văn bản, ảnh tư liệu, bản gia phả cổ...'}
          emptyAction={canManage && !filtering && <Button size="sm" icon={<Icon name="upload" />} onClick={() => openForm(null)}>Đăng tải tư liệu</Button>}
          toolbar={<>
            <div style={{ flex: '1 1 260px', maxWidth: 360 }}>
              <TextField size="sm" icon={<Icon name="search" />} aria-label="Tìm tư liệu" placeholder="Tìm tên, mô tả, tên file..." value={search} onChange={event => setSearch(event.target.value)} />
            </div>
            {canManage && (
              <Tabs
                variant="pill"
                size="sm"
                value={visibility}
                onChange={setVisibility}
                aria-label="Lọc trạng thái"
                items={[
                  { value: 'all', label: 'Tất cả', count: documents.length },
                  { value: 'public', label: 'Công khai', count: publicCount },
                  { value: 'private', label: 'Không công khai', count: documents.length - publicCount },
                ]}
              />
            )}
            <span className="documents-count">{filtered.length} tư liệu</span>
          </>}
        />
      </main>
      {viewer && <DocumentViewer viewer={viewer} onClose={closeViewer} onDownload={download} />}
      {formOpen && <DocumentForm document={editing} saving={saving} progress={progress} error={formError} onClose={() => { setFormOpen(false); setEditing(null); }} onSave={save} />}
    </div>
  );
}
