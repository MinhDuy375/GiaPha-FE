import { useState } from 'react';
import galleryService from '../services/galleryService';
import { Alert, Button, Icon, ModalShell, TextField } from './ui';

/** Tạo mới (album = null) hoặc đổi tên / mô tả bộ ảnh. onSaved nhận bộ ảnh vừa lưu. */
export default function GalleryAlbumFormModal({ open, album, onClose, onSaved }) {
    return open ? <AlbumForm key={album?.id || 'new'} album={album} onClose={onClose} onSaved={onSaved} /> : null;
}

function AlbumForm({ album, onClose, onSaved }) {
    const [name, setName] = useState(album?.title || '');
    const [description, setDescription] = useState(album?.description || '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const submit = async event => {
        event.preventDefault();
        if (!name.trim()) return;
        setSaving(true); setError('');
        try {
            const payload = { name: name.trim(), description: description.trim() || null };
            const saved = album ? await galleryService.updateAlbum(album.id, payload) : await galleryService.createAlbum(payload);
            await onSaved(saved);
        } catch (exception) {
            setError(exception.response?.data?.message || 'Không thể lưu bộ ảnh.');
            setSaving(false);
        }
    };

    return (
        <ModalShell
            open
            onClose={onClose}
            as="form"
            onSubmit={submit}
            size="sm"
            icon={<Icon name="folder" />}
            title={album ? 'Sửa bộ ảnh' : 'Tạo bộ ảnh'}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
                <Button type="submit" loading={saving} disabled={!name.trim()}>{album ? 'Lưu' : 'Tạo bộ ảnh'}</Button>
            </>}
        >
            <div className="ui-stack">
                {error && <Alert variant="error" compact>{error}</Alert>}
                <TextField label="Tên bộ ảnh" required maxLength={255} value={name} onChange={event => setName(event.target.value)} placeholder="VD: Tết 2026, Chân dung các cụ..." data-autofocus />
                <TextField label="Mô tả" multiline rows={3} maxLength={1000} value={description} onChange={event => setDescription(event.target.value)} />
            </div>
        </ModalShell>
    );
}
