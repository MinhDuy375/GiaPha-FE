import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cx, useOverlay } from './utils';

const GAP = 6;
const EDGE = 8;

// Lớp nổi gắn vào phần tử neo (anchorRef). Render qua portal nên không bị cắt bởi overflow của modal/bảng.
export default function Popover({ anchorRef, open, onClose, children, matchWidth = true, align = 'start', className, ...rest }) {
  const ref = useRef(null);

  useOverlay({ open, onClose, containerRef: ref, lockScroll: false, trapFocus: false, autoFocus: false, restoreFocus: false });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const update = () => {
      const anchor = anchorRef.current;
      const panel = ref.current;
      if (!anchor || !panel) return;
      const rect = anchor.getBoundingClientRect();
      if (matchWidth) panel.style.minWidth = `${rect.width}px`;
      const height = panel.offsetHeight;
      const width = panel.offsetWidth;
      const below = window.innerHeight - rect.bottom;
      const placeAbove = below < height + GAP + EDGE && rect.top > below;
      let top = placeAbove ? rect.top - height - GAP : rect.bottom + GAP;
      // Không đủ chỗ cả trên lẫn dưới: kéo vào trong màn hình (có thể đè lên ô neo).
      top = Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE));
      let left = align === 'end' ? rect.right - width : rect.left;
      left = Math.min(Math.max(EDGE, left), window.innerWidth - width - EDGE);
      panel.style.top = `${top}px`;
      panel.style.left = `${left}px`;
      panel.dataset.placement = placeAbove ? 'top' : 'bottom';
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, anchorRef, matchWidth, align]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (ref.current?.contains(event.target) || anchorRef.current?.contains(event.target)) return;
      onClose?.();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, onClose, anchorRef]);

  if (!open) return null;
  return createPortal(
    <div ref={ref} className={cx('ui-popover', className)} style={{ top: -9999, left: -9999 }} {...rest}>
      {children}
    </div>,
    document.body,
  );
}
