import { useState } from 'react';
import galleryService from '../services/galleryService';
import useGalleryQuota from '../hooks/useGalleryQuota';
import useInfiniteList from '../hooks/useInfiniteList';
import GalleryImagePicker from './GalleryImagePicker';
import { API_ORIGIN } from '../services/api';
import { Alert, Button, EmptyState, FileInput, Icon, LazyImage, ModalShell, Skeleton, useFeedback } from './ui';

const PAGE_SIZE = 6;
const asset = path => path?.startsWith('http') ? path : `${API_ORIGIN}${path}`;
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

const KIND_LABEL = { hall: 'Album nhà thờ họ', album: 'Bộ ảnh', event: 'Album sự kiện' };
const UPLOAD_FIELD = { hall: 'ancestralHallId', album: 'albumId', event: 'eventId' };

/**
 * Xem / thêm / xóa ảnh của một album. album.kind: 'event' (mặc định) | 'hall' | 'album' (bộ ảnh tự tạo).
 * Với bộ ảnh: movableImages là các ảnh có thể chuyển vào (ảnh lẻ, ảnh ở bộ khác);
 * onEditAlbum / onDeleteAlbum mở sửa / xóa bộ ảnh ở màn cha.
 */
export default function EventAlbumModal({ album, canManage, onClose, onChanged, movableImages = [], onEditAlbum, onDeleteAlbum }) {
    const { toast, confirm } = useFeedback();
    const [files, setFiles] = useState([]);
    const [progress, setProgress] = useState(null); // { done, total }
    const [error, setError] = useState('');
    const saving = progress !== null;
    const kind = album?.kind || 'event';
    const isEvent = kind === 'event';
    const isCustom = kind === 'album';
    const quota = useGalleryQuota(Boolean(album) && canManage && isEvent);
    const [pickerOpen, setPickerOpen] = useState(false);
    // Hiện dần 6 ảnh mỗi lần, cuộn xuống thì tải tiếp; mở album khác thì quay về đợt đầu.
    const feed = useInfiniteList(album?.images || [], { pageSize: PAGE_SIZE, resetKey: album ? `${kind}:${album.id}` : '' });
    // Chỉ album sự kiện bị giới hạn số ảnh; các bộ ảnh khác không giới hạn.
    const allowed = album ? (isEvent ? quota.remainingForEvent(album.images.length) : Infinity) : 0;

    const close = () => { setFiles([]); setError(''); onClose(); };

    const upload = async () => {
        if (!files.length || !canManage || !album) return;
        setError('');
        let done = 0;
        setProgress({ done, total: files.length });
        try {
            for (const file of files) {
                const data = new FormData();
                data.append('file', file);
                data.append(UPLOAD_FIELD[kind], album.id);
                await galleryService.upload(data);
                done += 1;
                setProgress({ done, total: files.length });
            }
            toast.success(`Đã thêm ${done} ảnh vào album.`);
            setFiles([]);
            await onChanged();
        } catch (exception) {
            setFiles(current => current.slice(done));
            setError(`${done > 0 ? `Đã tải ${done} ảnh. ` : ''}${exception.response?.data?.message || 'Không thể thêm ảnh vào album.'}`);
            if (done > 0) await onChanged();
        } finally { setProgress(null); quota.reload(); }
    };

    const remove = async image => {
        if (!canManage) return;
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa ảnh khỏi album?',
            message: image.caption || image.fileName,
            confirmText: 'Xóa',
            onConfirm: () => galleryService.delete(image.id),
        });
        if (!ok) return;
        toast.success('Đã xóa ảnh.');
        quota.reload();
        await onChanged();
    };

    const moveIn = async imageIds => {
        try {
            await galleryService.moveImages(imageIds, album.id);
            toast.success(`Đã chuyển ${imageIds.length} ảnh vào bộ ảnh.`);
            setPickerOpen(false);
            await onChanged();
        } catch (exception) {
            toast.error(exception.response?.data?.message || 'Không thể chuyển ảnh.');
        }
    };

    const takeOut = async image => {
        try {
            await galleryService.moveImages([image.id], null);
            toast.success('Đã đưa ảnh ra ảnh lẻ.');
            await onChanged();
        } catch (exception) {
            toast.error(exception.response?.data?.message || 'Không thể chuyển ảnh.');
        }
    };

    return (
        <ModalShell
            open={Boolean(album)}
            onClose={close}
            size="xl"
            title={album?.title}
            subtitle={album ? [KIND_LABEL[kind], `${album.images.length} ảnh`, album.description].filter(Boolean).join(' · ') : undefined}
            icon={<Icon name={isCustom ? 'folder' : 'images'} />}
            busy={saving}
            bodyClassName="event-album-body"
        >
            {album && <div className="ui-stack">
                {error && <Alert variant="error" compact onClose={() => setError('')}>{error}</Alert>}
                {canManage && isCustom && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <Button size="sm" variant="soft" icon={<Icon name="images" />} onClick={() => setPickerOpen(true)} disabled={saving}>Thêm ảnh có sẵn</Button>
                        {onEditAlbum && <Button size="sm" variant="outline" color="neutral" icon={<Icon name="edit" />} onClick={() => onEditAlbum(album)} disabled={saving}>Sửa bộ ảnh</Button>}
                        {onDeleteAlbum && <Button size="sm" variant="text" color="danger" icon={<Icon name="trash" />} onClick={() => onDeleteAlbum(album)} disabled={saving}>Xóa bộ ảnh</Button>}
                    </div>
                )}
                {canManage && (
                    <div className="ui-stack" style={{ gap: 8 }}>
                        <FileInput
                            compact
                            multiple
                            accept={IMAGE_ACCEPT}
                            value={files}
                            onChange={setFiles}
                            maxFiles={isEvent ? Math.max(1, allowed) : undefined}
                            disabled={saving || allowed === 0}
                            hint={!isEvent
                                ? 'JPG, PNG, WEBP, GIF'
                                : allowed === 0
                                    ? `Sự kiện đã đủ ${quota.perEventLimit} ảnh. Xóa bớt ảnh để thêm mới.`
                                    : `JPG, PNG, WEBP, GIF · còn thêm được ${allowed} ảnh (sự kiện ${album?.images.length ?? 0}/${quota.perEventLimit} ảnh)`}
                        />
                        {files.length > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                <Button variant="text" color="neutral" onClick={() => setFiles([])} disabled={saving}>Bỏ chọn</Button>
                                <Button icon={<Icon name="upload" />} onClick={upload} loading={saving}>
                                    {saving ? `Đang tải ${progress.done}/${progress.total}` : `Thêm ${files.length} ảnh`}
                                </Button>
                            </div>
                        )}
                    </div>
                )}
                {album.images.length === 0
                    ? <EmptyState icon={<Icon name="images" size={28} />} title={isCustom ? 'Bộ ảnh chưa có ảnh' : 'Album chưa có ảnh'} description={isCustom && canManage ? 'Tải ảnh mới lên hoặc bấm "Thêm ảnh có sẵn" để chuyển ảnh lẻ vào đây.' : undefined} />
                    : <div className="event-album-grid">{feed.visible.map(image => (
                        <div key={image.id} className="event-album-image">
                            <a href={asset(image.fileUrl)} target="_blank" rel="noreferrer" title="Mở ảnh gốc"><LazyImage src={asset(image.fileUrl)} alt={image.caption || image.fileName} /></a>
                            <div className="event-album-caption">
                                <strong>{image.caption || image.fileName}</strong>
                                {image.notes && <span>{image.notes}</span>}
                                {canManage && <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 4, marginLeft: -10 }}>
                                    {isCustom && <Button size="sm" variant="text" color="neutral" icon={<Icon name="upload" />} disabled={saving} onClick={() => takeOut(image)} title="Bỏ khỏi bộ ảnh, giữ lại thành ảnh lẻ">Đưa ra ảnh lẻ</Button>}
                                    <Button size="sm" variant="text" color="danger" icon={<Icon name="trash" />} disabled={saving} onClick={() => remove(image)}>Xóa ảnh</Button>
                                </div>}
                            </div>
                        </div>
                    ))}
                    {feed.hasMore && Array.from({ length: Math.min(PAGE_SIZE, feed.remaining) }, (_, index) => (
                        <div key={`skeleton-${index}`} ref={index === 0 ? feed.sentinelRef : undefined} className="event-album-image is-skeleton" aria-hidden="true">
                            <Skeleton className="event-album-image__media" />
                            <div className="event-album-caption">
                                <Skeleton style={{ width: '60%', height: '.8rem', borderRadius: 4 }} />
                            </div>
                        </div>
                    ))}</div>}
            </div>}
            {isCustom && <GalleryImagePicker
                open={pickerOpen}
                title={`Chọn ảnh chuyển vào "${album?.title}"`}
                images={movableImages}
                confirmText="Chuyển vào bộ"
                onClose={() => setPickerOpen(false)}
                onConfirm={moveIn}
            />}
        </ModalShell>
    );
}
