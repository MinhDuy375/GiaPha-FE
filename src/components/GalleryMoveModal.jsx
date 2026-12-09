import { useState } from 'react';
import galleryService from '../services/galleryService';
import { Alert, Button, Icon, ModalShell, Select, TextField } from './ui';

const NEW_ALBUM = '__new__';
const LOOSE = '__loose__';

/**
 * Chọn bộ ảnh đích để chuyển các ảnh đã chọn vào (hoặc tạo bộ mới ngay tại đây).
 * - imageIds: ảnh cần chuyển; albums: [{ id, title }]; currentAlbumId: bộ đang chứa (ẩn khỏi danh sách).
 * - allowLoose: cho phép chọn "Ảnh lẻ" để đưa ảnh ra khỏi bộ.
 */
export default function GalleryMoveModal({ open, imageIds = [], albums = [], currentAlbumId = null, allowLoose = false, onClose, onMoved }) {
    return open ? <MoveForm imageIds={imageIds} albums={albums} currentAlbumId={currentAlbumId} allowLoose={allowLoose} onClose={onClose} onMoved={onMoved} /> : null;
}

function MoveForm({ imageIds, albums, currentAlbumId, allowLoose, onClose, onMoved }) {
    const targets = albums.filter(album => album.id !== currentAlbumId);
    const [target, setTarget] = useState(targets[0]?.id || NEW_ALBUM);
    const [newName, setNewName] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const options = [
        ...targets.map(album => ({ value: album.id, label: album.title, description: `${album.images.length} ảnh` })),
        ...(allowLoose ? [{ value: LOOSE, label: 'Ảnh lẻ (không thuộc bộ nào)' }] : []),
        { value: NEW_ALBUM, label: '+ Tạo bộ ảnh mới' },
    ];
    const creating = target === NEW_ALBUM;

    const submit = async event => {
        event.preventDefault();
        if (creating && !newName.trim()) return;
        setSaving(true); setError('');
        try {
            let albumId = target === LOOSE ? null : target;
            let albumName = targets.find(album => album.id === target)?.title;
            if (creating) {
                const created = await galleryService.createAlbum({ name: newName.trim() });
                albumId = created.id; albumName = created.name;
            }
            await galleryService.moveImages(imageIds, albumId);
            await onMoved({ albumId, albumName, count: imageIds.length });
        } catch (exception) {
            setError(exception.response?.data?.message || 'Không thể chuyển ảnh.');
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
            title={`Chuyển ${imageIds.length} ảnh vào bộ ảnh`}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
                <Button type="submit" loading={saving} disabled={creating && !newName.trim()}>Chuyển</Button>
            </>}
        >
            <div className="ui-stack">
                {error && <Alert variant="error" compact>{error}</Alert>}
                <Select label="Bộ ảnh đích" options={options} value={target} onChange={setTarget} />
                {creating && <TextField label="Tên bộ ảnh mới" required maxLength={255} value={newName} onChange={event => setNewName(event.target.value)} placeholder="VD: Tết 2026" data-autofocus />}
            </div>
        </ModalShell>
    );
}
