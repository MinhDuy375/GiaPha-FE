import { useCallback, useEffect, useState } from 'react';
import galleryService from '../services/galleryService';

// Khớp với GalleryImageLimits ở BE; chỉ dùng tạm cho tới khi tải được số liệu thật.
// Dòng họ không giới hạn tổng số ảnh, chỉ giới hạn số ảnh mỗi sự kiện.
export const GALLERY_LIMITS = { perEvent: 6 };

/**
 * Số ảnh của dòng họ hiện tại và hạn mức ảnh mỗi sự kiện.
 * BE luôn chặn khi vượt; hook này chỉ để FE báo trước và giới hạn số ảnh được chọn.
 * Gọi reload() sau khi tải lên hoặc xóa ảnh, hoặc truyền refreshKey (vd số ảnh đang hiển thị) để tự tải lại khi nó đổi.
 */
export default function useGalleryQuota(enabled = true, refreshKey = null) {
    const [quota, setQuota] = useState({ used: null, perEventLimit: GALLERY_LIMITS.perEvent });

    const reload = useCallback(async () => {
        try {
            const data = await galleryService.getQuota();
            setQuota({ used: data.used, perEventLimit: data.perEventLimit });
        } catch {
            // Không tải được thì vẫn để BE chặn khi tải lên.
        }
    }, []);

    // Tải trong microtask để không setState đồng bộ trong effect.
    useEffect(() => { if (enabled) Promise.resolve().then(reload); }, [enabled, refreshKey, reload]);

    /** Số ảnh còn được thêm vào một sự kiện đang có `eventImageCount` ảnh. */
    const remainingForEvent = (eventImageCount = 0) => Math.max(0, quota.perEventLimit - eventImageCount);

    return { ...quota, remainingForEvent, reload };
}
