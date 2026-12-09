import { useEffect, useState } from 'react';

// SVG phức tạp (ảnh trống đồng ~5MB) rất tốn công vẽ lại mỗi lần thu phóng -> chuyển 1 lần sang ảnh bitmap
const rasterCache = new Map();
function rasterize(src, maxPx) {
  const key = `${src}@${maxPx}`;
  if (!rasterCache.has(key)) {
    rasterCache.set(key, new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const ratio = (image.naturalWidth || 1) / (image.naturalHeight || 1);
        const width = Math.round(ratio >= 1 ? maxPx : maxPx * ratio);
        const height = Math.round(ratio >= 1 ? maxPx / ratio : maxPx);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        try {
          canvas.getContext('2d').drawImage(image, 0, 0, width, height);
          canvas.toBlob(blob => resolve(blob ? URL.createObjectURL(blob) : src), 'image/png');
        } catch {
          resolve(src);
        }
      };
      image.onerror = () => resolve(src);
      image.src = src;
    }));
  }
  return rasterCache.get(key);
}

// Trả về ảnh bitmap khi đã sẵn sàng, trong lúc chờ dùng tạm file gốc
export function useRasterImage(src, maxPx) {
  const key = src ? `${src}@${maxPx}` : '';
  const [state, setState] = useState({ key: '', url: null });
  useEffect(() => {
    if (!src) return undefined;
    let active = true;
    rasterize(src, maxPx).then(url => { if (active) setState({ key, url }); });
    return () => { active = false; };
  }, [src, maxPx, key]);
  if (!src) return null;
  return state.key === key ? state.url : src;
}
