import { useRef } from 'react';
import { createPortal } from 'react-dom';
import BottomSheet from './BottomSheet';
import { Icon } from './icons';
import { cx, useIsMobile, useOverlay, useStableId } from './internal/utils';

/**
 * Khung popup dùng chung cho mọi màn.
 * - size: 'sm' (420) | 'md' (560) | 'lg' (760) | 'xl' (1040) | 'full'
 * - title, subtitle, icon: phần đầu. footer: vùng nút cuối (căn phải).
 * - busy: đang lưu -> khóa nút đóng, Esc và click nền.
 * - mobileSheet: trên màn hẹp (<= 640px) hiển thị thành BottomSheet.
 * - Nội dung dài sẽ cuộn trong thân modal, đầu và chân luôn cố định.
 */
export default function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  size = 'md',
  busy = false,
  closeOnBackdrop = true,
  closeOnEsc = true,
  showClose = true,
  mobileSheet = false,
  className,
  bodyClassName,
  as: Container = 'div',
  onSubmit,
  'aria-label': ariaLabel,
}) {
  const isMobile = useIsMobile();
  const useSheet = mobileSheet && isMobile;
  const dialogRef = useRef(null);
  const backdropDownRef = useRef(false);
  const titleId = useStableId('ui-modal-title');
  const canClose = !busy;

  useOverlay({
    open: open && !useSheet,
    onClose: canClose ? onClose : undefined,
    containerRef: dialogRef,
    closeOnEsc: closeOnEsc && canClose,
  });

  if (useSheet) {
    const sheetContent = Container === 'form'
      ? <form onSubmit={onSubmit} className="ui-modal__form">{children}{footer && <div className="ui-sheet__footer ui-sheet__footer--inline">{footer}</div>}</form>
      : children;
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        footer={Container === 'form' ? undefined : footer}
        busy={busy}
        closeOnBackdrop={closeOnBackdrop}
        closeOnEsc={closeOnEsc}
        showClose={showClose}
        height={size === 'lg' || size === 'xl' || size === 'full' ? 'full' : 'auto'}
        className={className}
        bodyClassName={bodyClassName}
        aria-label={ariaLabel}
      >
        {sheetContent}
      </BottomSheet>
    );
  }

  if (!open) return null;

  return createPortal(
    <div
      className="ui-overlay ui-overlay--center"
      onMouseDown={(event) => { backdropDownRef.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (event.target === event.currentTarget && backdropDownRef.current && closeOnBackdrop && canClose) onClose?.();
      }}
    >
      <Container
        ref={dialogRef}
        className={cx('ui-modal', `ui-modal--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        onSubmit={Container === 'form' ? onSubmit : undefined}
      >
        {(title || showClose) && (
          <header className="ui-modal__header">
            {icon && <span className="ui-modal__icon" aria-hidden="true">{icon}</span>}
            <div className="ui-modal__titles">
              {title && <h2 id={titleId} className="ui-modal__title">{title}</h2>}
              {subtitle && <p className="ui-modal__subtitle">{subtitle}</p>}
            </div>
            {showClose && (
              <button type="button" className="ui-icon-close" onClick={onClose} disabled={!canClose} aria-label="Đóng">
                <Icon name="close" size={18} />
              </button>
            )}
          </header>
        )}
        <div className={cx('ui-modal__body', bodyClassName)}>{children}</div>
        {footer && <footer className="ui-modal__footer">{footer}</footer>}
      </Container>
    </div>,
    document.body,
  );
}
