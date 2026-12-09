import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons';
import { cx, useOverlay, useStableId } from './internal/utils';

const DRAG_CLOSE_DISTANCE = 110;
const DRAG_CLOSE_VELOCITY = 0.6; // px/ms

/**
 * Bảng trượt từ đáy màn hình (ưu tiên cho mobile).
 * - height: 'auto' (theo nội dung, tối đa 90vh) | 'half' (55vh) | 'full' (95vh)
 * - dragToClose: kéo thanh nắm/tiêu đề xuống để đóng.
 * - footer: vùng nút cố định ở đáy (tự chừa safe-area của điện thoại).
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  height = 'auto',
  showHandle = true,
  showClose = true,
  dragToClose = true,
  closeOnBackdrop = true,
  closeOnEsc = true,
  busy = false,
  className,
  bodyClassName,
  'aria-label': ariaLabel,
}) {
  const sheetRef = useRef(null);
  const dragRef = useRef(null);
  const backdropDownRef = useRef(false);
  const titleId = useStableId('ui-sheet-title');
  const canClose = !busy;

  useOverlay({ open, onClose: canClose ? onClose : undefined, containerRef: sheetRef, closeOnEsc: closeOnEsc && canClose });

  if (!open) return null;

  const onPointerDown = (event) => {
    if (!dragToClose || !canClose || event.button > 0) return;
    if (event.target.closest('button, a, input, select, textarea')) return;
    dragRef.current = { startY: event.clientY, startTime: event.timeStamp, delta: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    sheetRef.current.style.transition = 'none';
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.delta = Math.max(0, event.clientY - drag.startY);
    sheetRef.current.style.transform = `translateY(${drag.delta}px)`;
  };

  const onPointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const sheet = sheetRef.current;
    const velocity = drag.delta / Math.max(1, event.timeStamp - drag.startTime);
    sheet.style.transition = '';
    if (drag.delta > DRAG_CLOSE_DISTANCE || velocity > DRAG_CLOSE_VELOCITY) {
      sheet.style.transform = 'translateY(100%)';
      setTimeout(() => onClose?.(), 160);
    } else {
      sheet.style.transform = '';
    }
  };

  return createPortal(
    <div
      className="ui-overlay ui-overlay--sheet"
      onMouseDown={(event) => { backdropDownRef.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (event.target === event.currentTarget && backdropDownRef.current && closeOnBackdrop && canClose) onClose?.();
      }}
    >
      <div
        ref={sheetRef}
        className={cx('ui-sheet', `ui-sheet--${height}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
      >
        <div
          className={cx('ui-sheet__grab', dragToClose && 'is-draggable')}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {showHandle && <span className="ui-sheet__handle" aria-hidden="true" />}
          {(title || showClose) && (
            <div className="ui-sheet__header">
              <div className="ui-sheet__titles">
                {title && <h2 id={titleId} className="ui-sheet__title">{title}</h2>}
                {subtitle && <p className="ui-sheet__subtitle">{subtitle}</p>}
              </div>
              {showClose && (
                <button type="button" className="ui-icon-close" onClick={onClose} disabled={!canClose} aria-label="Đóng">
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
          )}
        </div>
        <div className={cx('ui-sheet__body', bodyClassName)}>{children}</div>
        {footer && <div className="ui-sheet__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
