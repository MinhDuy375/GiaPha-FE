import { useState } from 'react';

/**
 * Ảnh lazy-load, hiện khung skeleton nhấp nháy cho tới khi ảnh tải xong (hoặc lỗi).
 * Các prop khác truyền thẳng cho <img>.
 */
export default function LazyImage({ src, alt, className = '', ...props }) {
    const [doneSrc, setDoneSrc] = useState(null);
    const done = doneSrc === src;
    return (
        <span className={`ui-lazy-image${done ? '' : ' ui-skeleton'} ${className}`.trim()}>
            <img
                src={src}
                alt={alt}
                loading="lazy"
                decoding="async"
                onLoad={() => setDoneSrc(src)}
                onError={() => setDoneSrc(src)}
                {...props}
            />
        </span>
    );
}

/** Khối skeleton đơn giản (giữ chỗ khi đang tải). */
export function Skeleton({ className = '', style }) {
    return <span className={`ui-skeleton ${className}`.trim()} style={style} aria-hidden="true" />;
}
