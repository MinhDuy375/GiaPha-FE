import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import galleryService from '../services/galleryService';
import memberService from '../services/memberService';
import { API_ORIGIN } from '../services/api';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import EventAlbumModal from '../components/EventAlbumModal';
import GalleryAlbumFormModal from '../components/GalleryAlbumFormModal';
import GalleryMoveModal from '../components/GalleryMoveModal';
import useGalleryQuota from '../hooks/useGalleryQuota';
import useInfiniteList from '../hooks/useInfiniteList';
import { toMemberOptions } from '../utils/memberOptions';
import { normalizeText } from '../components/ui/internal/utils';
import {
    Alert, Badge, Button, EmptyState, FileInput, Icon, LazyImage, ModalShell, PageHeader, Select, Skeleton, Spinner, Tabs, TextField, useFeedback,
} from '../components/ui';

const PAGE_SIZE = 6;
const asset = path => path?.startsWith('http') ? path : `${API_ORIGIN}${path}`;
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const EMPTY_FORM = { caption: '', notes: '', memberId: '' };

/** Hàng thẻ skeleton ở cuối lưới; thẻ đầu là mốc để infinite scroll tải đợt tiếp theo. */
function GallerySkeletonTiles({ count, sentinelRef }) {
    return Array.from({ length: count }, (_, index) => (
        <div key={`skeleton-${index}`} ref={index === 0 ? sentinelRef : undefined} className="gallery-tile is-skeleton" aria-hidden="true">
            <Skeleton className="gallery-tile__media" />
            <span className="gallery-tile__body">
                <Skeleton style={{ width: '70%' }} />
                <Skeleton style={{ width: '40%' }} />
            </span>
        </div>
    ));
}

export default function Gallery() {
    const { hasPermission } = useFamilyTree();
    const { toast, confirm } = useFeedback();
    const canManage = hasPermission('gallery.manage');
    const [images, setImages] = useState([]);
    const [members, setMembers] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [customAlbums, setCustomAlbums] = useState([]);
    const [openAlbumKey, setOpenAlbumKey] = useState(null); // 'event:<id>' | 'hall:<id>' | 'album:<id>'
    const [albumForm, setAlbumForm] = useState(null); // { album: null | album } khi đang mở form bộ ảnh
    const [selecting, setSelecting] = useState(false); // chế độ chọn nhiều ảnh lẻ
    const [picked, setPicked] = useState([]);
    const [moveIds, setMoveIds] = useState(null); // ảnh đang chờ chọn bộ ảnh đích
    const [file, setFile] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [loading, setLoading] = useState(true);
    const [formOpen, setFormOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [view, setView] = useState('all');
    const [search, setSearch] = useState('');
    const quota = useGalleryQuota();

    const load = async () => {
        setLoading(true);
        try {
            const [imageData, memberData, albumData] = await Promise.all([galleryService.getImages(), memberService.getMembers(), galleryService.getAlbums()]);
            setImages(imageData); setMembers(memberData); setCustomAlbums(albumData); setError('');
            quota.reload();
        } catch (exception) { setError(exception.response?.data?.message || 'Không thể tải thư viện.'); }
        finally { setLoading(false); }
    };
    // Tải trong microtask để không setState đồng bộ trong effect.
    useEffect(() => { Promise.resolve().then(load); }, []);

    const openForm = () => { setFile(null); setForm(EMPTY_FORM); setFormError(''); setFormOpen(true); };

    const upload = async event => {
        event.preventDefault();
        if (!file || !canManage) return;
        setFormError(''); setSaving(true);
        const data = new FormData();
        data.append('file', file); data.append('caption', form.caption); data.append('notes', form.notes);
        if (form.memberId) data.append('memberId', form.memberId);
        try {
            await galleryService.upload(data);
            setFormOpen(false);
            toast.success('Đã thêm ảnh vào thư viện.');
            await load();
        } catch (exception) { setFormError(exception.response?.data?.message || 'Không thể tải ảnh lên.'); }
        finally { setSaving(false); }
    };

    const remove = async image => {
        if (!canManage) return;
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa ảnh?',
            message: image.caption || image.fileName,
            confirmText: 'Xóa',
            onConfirm: () => galleryService.delete(image.id),
        });
        if (!ok) return;
        setSelectedId(null);
        toast.success('Đã xóa ảnh.');
        await load();
    };

    // Tải lại ảnh + bộ ảnh mà không hiện spinner toàn trang (dùng sau khi thêm / chuyển / xóa).
    const refresh = async () => {
        const [imageData, albumData] = await Promise.all([galleryService.getImages(), galleryService.getAlbums()]);
        setImages(imageData); setCustomAlbums(albumData);
        quota.reload();
    };

    const albumSaved = async saved => {
        const isNew = !albumForm?.album;
        setAlbumForm(null);
        toast.success(isNew ? `Đã tạo bộ ảnh "${saved.name}".` : 'Đã lưu bộ ảnh.');
        await refresh();
        if (isNew) setOpenAlbumKey(`album:${saved.id}`);
    };

    const deleteAlbum = async album => {
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa bộ ảnh?',
            message: <>Xóa bộ <b>{album.title}</b>.{album.images.length ? ` ${album.images.length} ảnh bên trong được giữ lại thành ảnh lẻ.` : ''}</>,
            confirmText: 'Xóa bộ ảnh',
            onConfirm: () => galleryService.deleteAlbum(album.id),
        });
        if (!ok) return;
        setOpenAlbumKey(null);
        toast.success('Đã xóa bộ ảnh.');
        await refresh();
    };

    const togglePick = id => setPicked(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    const stopSelecting = () => { setSelecting(false); setPicked([]); };

    const moved = async ({ albumName, count }) => {
        setMoveIds(null);
        stopSelecting();
        setSelectedId(null);
        toast.success(albumName ? `Đã chuyển ${count} ảnh vào "${albumName}".` : `Đã đưa ${count} ảnh ra ảnh lẻ.`);
        await refresh();
    };

    // Bộ ảnh tự tạo (kể cả bộ chưa có ảnh).
    const userAlbums = useMemo(() => customAlbums.map(album => ({
        id: album.id,
        kind: 'album',
        title: album.name,
        description: album.description,
        images: images.filter(image => image.albumId === album.id),
    })), [customAlbums, images]);

    // Album: ảnh gắn sự kiện, và ảnh nhà thờ họ (tải lên từ màn Nhà thờ họ được đồng bộ về đây).
    const eventAlbums = useMemo(() => Object.values(images.filter(image => image.eventId || image.ancestralHallId).reduce((groups, image) => {
        const kind = image.eventId ? 'event' : 'hall';
        const id = image.eventId || image.ancestralHallId;
        const key = `${kind}:${id}`;
        if (!groups[key]) groups[key] = { id, kind, title: kind === 'hall' ? `Nhà thờ: ${image.ancestralHallName || 'Nhà thờ họ'}` : image.eventName || 'Album sự kiện', images: [] };
        groups[key].images.push(image);
        return groups;
    }, {})), [images]);
    const looseImages = useMemo(() => images.filter(image => !image.eventId && !image.ancestralHallId && !image.albumId), [images]);
    const allAlbums = useMemo(() => [...userAlbums, ...eventAlbums], [userAlbums, eventAlbums]);
    const openAlbum = allAlbums.find(album => `${album.kind}:${album.id}` === openAlbumKey) || null;
    // Ảnh chuyển được vào bộ đang mở: ảnh lẻ và ảnh ở bộ khác (không gồm ảnh sự kiện / nhà thờ họ).
    const movableImages = openAlbum?.kind === 'album'
        ? images.filter(image => !image.eventId && !image.ancestralHallId && image.albumId !== openAlbum.id)
        : [];

    const needle = normalizeText(search);
    const visibleAlbums = view === 'photos' ? [] : allAlbums.filter(album => !needle || normalizeText(album.title).includes(needle));
    const visibleImages = view === 'albums' ? [] : looseImages.filter(image => !needle || normalizeText(`${image.caption} ${image.fileName} ${image.memberName} ${image.notes}`).includes(needle));

    // Hiện dần 6 thẻ (album + ảnh lẻ) mỗi lần, cuộn xuống thì tải tiếp.
    const entries = [
        ...visibleAlbums.map(album => ({ type: 'album', key: `${album.kind}:${album.id}`, album })),
        ...visibleImages.map(image => ({ type: 'image', key: image.id, image })),
    ];
    const feed = useInfiniteList(entries, { pageSize: PAGE_SIZE, resetKey: `${view}|${needle}` });

    const selectedIndex = visibleImages.findIndex(image => image.id === selectedId);
    const selected = selectedIndex >= 0 ? visibleImages[selectedIndex] : null;
    const step = delta => {
        if (selectedIndex < 0 || visibleImages.length < 2) return;
        setSelectedId(visibleImages[(selectedIndex + delta + visibleImages.length) % visibleImages.length].id);
    };

    return <div className="page"><Navbar /><main className="page-content gallery-page">
        <PageHeader
            title="Thư viện dòng họ"
            actions={canManage && <>
                <Badge color="neutral" title="Số ảnh của dòng họ (gồm ảnh sự kiện, nhà thờ họ, mộ phần)">
                    <Icon name="image" size={14} /> {quota.used ?? '…'} ảnh
                </Badge>
                <Button variant="outline" color="neutral" icon={<Icon name="folder" />} onClick={() => setAlbumForm({ album: null })}>Tạo bộ ảnh</Button>
                <Button icon={<Icon name="plus" />} onClick={openForm}>Thêm ảnh</Button>
            </>}
        />
        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{error}</Alert>}

        {!loading && (images.length > 0 || customAlbums.length > 0) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 16 }}>
                <Tabs
                    variant="pill"
                    size="sm"
                    value={view}
                    onChange={setView}
                    aria-label="Lọc thư viện"
                    items={[
                        { value: 'all', label: 'Tất cả', count: allAlbums.length + looseImages.length },
                        { value: 'albums', label: 'Album', count: allAlbums.length },
                        { value: 'photos', label: 'Ảnh lẻ', count: looseImages.length },
                    ]}
                />
                <span style={{ flex: 1 }} />
                {canManage && view !== 'albums' && looseImages.length > 0 && (selecting
                    ? <Button size="sm" variant="text" color="neutral" onClick={stopSelecting}>Thôi chọn</Button>
                    : <Button size="sm" variant="outline" color="neutral" icon={<Icon name="check" />} onClick={() => setSelecting(true)}>Chọn ảnh</Button>)}
                <div style={{ width: 260, maxWidth: '100%' }}>
                    <TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm chú thích, thành viên..." value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm ảnh" />
                </div>
            </div>
        )}

        {loading ? <div style={{ padding: 50, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải thư viện" /></div>
            : images.length === 0 && customAlbums.length === 0 ? <div className="card"><EmptyState icon={<Icon name="images" size={28} />} title="Chưa có ảnh trong thư viện" description="Lưu lại những khoảnh khắc của dòng họ." action={canManage && <Button size="sm" icon={<Icon name="plus" />} onClick={openForm}>Thêm ảnh</Button>} /></div>
                : visibleAlbums.length + visibleImages.length === 0 ? <div className="card"><EmptyState compact title="Không có ảnh phù hợp" description="Thử từ khóa khác." /></div>
                    : <div className="gallery-grid">
                        {feed.visible.map(({ type, key, album, image }) => type === 'album' ? (
                            <button key={key} type="button" className="gallery-tile is-album" onClick={() => setOpenAlbumKey(key)}>
                                <span className="gallery-tile__media">
                                    {album.images.length
                                        ? <LazyImage src={asset(album.images[0].fileUrl)} alt={album.title} />
                                        : <span className="gallery-tile__placeholder"><Icon name="folder" size={36} /></span>}
                                    <Badge className="gallery-tile__count" size="sm" variant="solid" color="primary" icon={<Icon name="images" />}>{album.images.length}</Badge>
                                </span>
                                <span className="gallery-tile__body">
                                    <strong>{album.title}</strong>
                                    <span>{album.kind === 'album' ? 'Bộ ảnh' : album.kind === 'hall' ? 'Album nhà thờ họ' : 'Album sự kiện'}</span>
                                </span>
                            </button>
                        ) : (
                            <button
                                key={key}
                                type="button"
                                className={`gallery-tile${selecting ? ' is-selectable' : ''}${picked.includes(image.id) ? ' is-selected' : ''}`}
                                onClick={() => (selecting ? togglePick(image.id) : setSelectedId(image.id))}
                                aria-pressed={selecting ? picked.includes(image.id) : undefined}
                            >
                                <span className="gallery-tile__media">
                                    <LazyImage src={asset(image.fileUrl)} alt={image.caption || image.fileName} />
                                    {selecting && <span className="gallery-tile__check" aria-hidden="true">{picked.includes(image.id) && <Icon name="check" size={14} strokeWidth={3} />}</span>}
                                </span>
                                <span className="gallery-tile__body">
                                    <strong>{image.caption || image.fileName}</strong>
                                    <span>{image.memberName || 'Dòng họ'}</span>
                                </span>
                            </button>
                        ))}
                        {feed.hasMore && <GallerySkeletonTiles count={Math.min(PAGE_SIZE, feed.remaining)} sentinelRef={feed.sentinelRef} />}
                    </div>}

        {selecting && (
            <div className="gallery-selection-bar" role="region" aria-label="Thao tác với ảnh đã chọn">
                <span>Đã chọn <b>{picked.length}</b> ảnh</span>
                <Button size="sm" variant="text" color="neutral" onClick={() => setPicked(picked.length === visibleImages.length ? [] : visibleImages.map(image => image.id))}>
                    {picked.length === visibleImages.length && picked.length > 0 ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </Button>
                <span style={{ flex: 1 }} />
                <Button size="sm" variant="outline" color="neutral" onClick={stopSelecting}>Hủy</Button>
                <Button size="sm" icon={<Icon name="folder" />} disabled={!picked.length} onClick={() => setMoveIds(picked)}>Chuyển vào bộ ảnh</Button>
            </div>
        )}

        <ModalShell
            open={canManage && formOpen}
            onClose={() => setFormOpen(false)}
            as="form"
            onSubmit={upload}
            title="Thêm ảnh vào thư viện"
            icon={<Icon name="image" />}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={() => setFormOpen(false)} disabled={saving}>Hủy</Button>
                <Button type="submit" icon={<Icon name="upload" />} loading={saving} disabled={!file}>Lưu ảnh</Button>
            </>}
        >
            <div className="ui-form-grid">
                {formError && <Alert variant="error" compact className="ui-span-all">{formError}</Alert>}
                <FileInput className="ui-span-all" label="Chọn ảnh" required accept={IMAGE_ACCEPT} value={file} onChange={setFile} hint="JPG, PNG, WEBP, GIF" />
                <TextField label="Chú thích" value={form.caption} onChange={event => setForm({ ...form, caption: event.target.value })} placeholder="Tên hoặc nội dung ảnh" />
                <Select label="Gắn thành viên" searchable clearable placeholder="Không gắn" options={toMemberOptions(members)} value={form.memberId} onChange={memberId => setForm({ ...form, memberId })} />
                <TextField fieldClassName="ui-span-all" label="Ghi chú" multiline value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} placeholder="Ghi chú về ảnh..." />
            </div>
        </ModalShell>

        <ModalShell
            open={Boolean(selected)}
            onClose={() => setSelectedId(null)}
            size="lg"
            title={selected?.caption || selected?.fileName}
            footer={selected && <>
                {canManage && <Button variant="text" color="danger" icon={<Icon name="trash" />} onClick={() => remove(selected)} style={{ marginRight: 'auto' }}>Xóa ảnh</Button>}
                {canManage && <Button variant="outline" color="neutral" icon={<Icon name="folder" />} onClick={() => setMoveIds([selected.id])}>Chuyển vào bộ ảnh</Button>}
                <Button variant="outline" color="neutral" icon={<Icon name="external" />} as="a" href={asset(selected.fileUrl)} target="_blank" rel="noreferrer">Ảnh gốc</Button>
                {visibleImages.length > 1 && <>
                    <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronLeft" />} title="Ảnh trước (←)" onClick={() => step(-1)} />
                    <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronRight" />} title="Ảnh sau (→)" onClick={() => step(1)} />
                </>}
            </>}
        >
            {selected && <div
                tabIndex={-1}
                data-autofocus
                style={{ outline: 'none' }}
                onKeyDown={event => { if (event.key === 'ArrowLeft') step(-1); if (event.key === 'ArrowRight') step(1); }}
            >
                <img src={asset(selected.fileUrl)} alt={selected.caption || selected.fileName} style={{ display: 'block', maxWidth: '100%', maxHeight: '60vh', margin: '0 auto', objectFit: 'contain', borderRadius: 'var(--radius-md)' }} />
                <div style={{ marginTop: 14, color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap' }}>{selected.notes || <span className="ui-muted">Chưa có ghi chú.</span>}</div>
            </div>}
        </ModalShell>

        <EventAlbumModal
            album={openAlbum}
            canManage={canManage}
            onClose={() => setOpenAlbumKey(null)}
            onChanged={refresh}
            movableImages={movableImages}
            onEditAlbum={album => setAlbumForm({ album })}
            onDeleteAlbum={deleteAlbum}
        />
        <GalleryAlbumFormModal open={canManage && Boolean(albumForm)} album={albumForm?.album} onClose={() => setAlbumForm(null)} onSaved={albumSaved} />
        <GalleryMoveModal open={canManage && Boolean(moveIds)} imageIds={moveIds || []} albums={userAlbums} onClose={() => setMoveIds(null)} onMoved={moved} />
    </main></div>;
}
