import { useState } from 'react';
import { API_ORIGIN } from '../services/api';
import { Button, EmptyState, Icon, ModalShell } from './ui';

const asset = path => path?.startsWith('http') ? path : `${API_ORIGIN}${path}`;

/** Chọn nhiều ảnh có sẵn từ một lưới ảnh. images: [{ id, fileUrl, caption, fileName, albumName? }]. */
export default function GalleryImagePicker({ open, title = 'Chọn ảnh', images = [], confirmText = 'Chọn', onClose, onConfirm }) {
    return open ? <Picker title={title} images={images} confirmText={confirmText} onClose={onClose} onConfirm={onConfirm} /> : null;
}

function Picker({ title, images, confirmText, onClose, onConfirm }) {
    const [selected, setSelected] = useState([]);
    const [saving, setSaving] = useState(false);
    const toggle = id => setSelected(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    const allSelected = images.length > 0 && selected.length === images.length;

    const confirm = async () => {
        setSaving(true);
        try { await onConfirm(selected); } finally { setSaving(false); }
    };

    return (
        <ModalShell
            open
            onClose={onClose}
            size="lg"
            icon={<Icon name="images" />}
            title={title}
            busy={saving}
            footer={<>
                {images.length > 0 && <Button variant="text" color="neutral" onClick={() => setSelected(allSelected ? [] : images.map(image => image.id))} style={{ marginRight: 'auto' }}>{allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</Button>}
                <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
                <Button onClick={confirm} loading={saving} disabled={!selected.length}>{selected.length ? `${confirmText} (${selected.length})` : confirmText}</Button>
            </>}
        >
            {images.length === 0
                ? <EmptyState icon={<Icon name="images" size={28} />} title="Không có ảnh nào để chọn" description="Chỉ chuyển được ảnh lẻ hoặc ảnh ở bộ ảnh khác; ảnh sự kiện và nhà thờ họ nằm trong album riêng." />
                : <div className="gallery-grid gallery-grid--compact">
                    {images.map(image => {
                        const checked = selected.includes(image.id);
                        return (
                            <button key={image.id} type="button" className={`gallery-tile is-selectable${checked ? ' is-selected' : ''}`} onClick={() => toggle(image.id)} aria-pressed={checked}>
                                <span className="gallery-tile__media">
                                    <img src={asset(image.fileUrl)} alt={image.caption || image.fileName} loading="lazy" />
                                    <span className="gallery-tile__check" aria-hidden="true">{checked && <Icon name="check" size={14} strokeWidth={3} />}</span>
                                </span>
                                <span className="gallery-tile__body">
                                    <strong>{image.caption || image.fileName}</strong>
                                    <span>{image.albumName ? `Bộ: ${image.albumName}` : 'Ảnh lẻ'}</span>
                                </span>
                            </button>
                        );
                    })}
                </div>}
        </ModalShell>
    );
}
