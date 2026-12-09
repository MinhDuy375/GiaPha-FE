import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button';
import ModalShell from './ModalShell';
import { Icon } from './icons';
import { FeedbackContext } from './feedbackContext';
import { cx } from './internal/utils';

const DEFAULT_DURATION = { success: 3500, info: 4000, warning: 5000, error: 6000 };
const DIALOG_ICON = { info: 'info', success: 'success', warning: 'warning', danger: 'warning', error: 'error', question: 'help' };
const MAX_TOASTS = 4;

function ToastItem({ toast, onDismiss }) {
  const { id, type, title, message, duration, action } = toast;

  useEffect(() => {
    if (!duration) return undefined;
    const timer = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);

  return (
    <div className={cx('ui-toast', `ui-toast--${type}`)} role={type === 'error' ? 'alert' : 'status'}>
      <span className="ui-toast__icon" aria-hidden="true"><Icon name={type} size={20} /></span>
      <div className="ui-toast__content">
        {title && <p className="ui-toast__title">{title}</p>}
        {message && <p className="ui-toast__message">{message}</p>}
        {action && (
          <button type="button" className="ui-toast__action" onClick={() => { action.onClick?.(); onDismiss(id); }}>
            {action.label}
          </button>
        )}
      </div>
      <button type="button" className="ui-toast__close" onClick={() => onDismiss(id)} aria-label="Đóng thông báo">
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}

/**
 * Bọc toàn app (đã đặt trong App.jsx). Cung cấp toast + hộp thoại xác nhận/thông báo qua useFeedback().
 */
export default function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const nextId = useRef(0);
  const queue = useRef([]);
  const activeDialog = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts(list => list.filter(item => item.id !== id));
  }, []);

  const showToast = useCallback((options) => {
    const type = options.type || 'info';
    const id = ++nextId.current;
    const item = {
      id,
      type,
      title: options.title,
      message: options.message,
      action: options.action,
      duration: options.duration === undefined ? DEFAULT_DURATION[type] : options.duration,
    };
    setToasts(list => [...list, item].slice(-MAX_TOASTS));
    return id;
  }, []);

  const toast = useMemo(() => {
    const make = (type) => (message, options = {}) => showToast({ ...options, type, message });
    return {
      show: showToast,
      success: make('success'),
      error: make('error'),
      warning: make('warning'),
      info: make('info'),
      dismiss: dismissToast,
    };
  }, [showToast, dismissToast]);

  // Hộp thoại xếp hàng: gọi confirm khi đang có hộp khác thì chờ hộp trước đóng.
  const openDialog = useCallback((options) => new Promise((resolve) => {
    const entry = { ...options, resolve };
    if (activeDialog.current) {
      queue.current.push(entry);
      return;
    }
    activeDialog.current = entry;
    setDialog(entry);
  }), []);

  const confirm = useCallback((options = {}) => openDialog({
    variant: 'question',
    confirmText: 'Đồng ý',
    cancelText: 'Hủy',
    ...options,
    kind: 'confirm',
  }), [openDialog]);

  const alert = useCallback((options = {}) => openDialog({
    variant: 'info',
    confirmText: 'Đã hiểu',
    ...options,
    kind: 'alert',
  }).then(() => undefined), [openDialog]);

  const closeDialog = useCallback(async (result) => {
    if (!dialog) return;
    if (result && dialog.onConfirm) {
      // onConfirm (async) cho phép giữ hộp thoại mở + hiện loading tới khi xử lý xong.
      setDialogBusy(true);
      try {
        await dialog.onConfirm();
      } catch (error) {
        setDialogBusy(false);
        showToast({ type: 'error', message: error?.response?.data?.message || error?.message || 'Có lỗi xảy ra.' });
        return;
      }
      setDialogBusy(false);
    }
    dialog.resolve(dialog.kind === 'alert' ? true : Boolean(result));
    const next = queue.current.shift() || null;
    activeDialog.current = next;
    setDialog(next);
  }, [dialog, showToast]);

  const value = useMemo(() => ({ toast, confirm, alert }), [toast, confirm, alert]);
  const variant = dialog?.variant || 'info';
  const tone = variant === 'danger' ? 'error' : variant === 'question' ? 'primary' : variant;
  const confirmColor = variant === 'danger' || variant === 'error' ? 'danger' : variant === 'warning' ? 'warning' : 'primary';

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <ModalShell
        open={Boolean(dialog)}
        onClose={() => closeDialog(false)}
        size="sm"
        showClose={false}
        busy={dialogBusy}
        closeOnBackdrop={dialog?.kind === 'alert'}
        className="ui-dialog"
        aria-label={typeof dialog?.title === 'string' ? dialog.title : 'Hộp thoại'}
        footer={dialog && (
          <>
            {dialog.kind === 'confirm' && (
              <Button variant="outline" color="neutral" onClick={() => closeDialog(false)} disabled={dialogBusy}>
                {dialog.cancelText}
              </Button>
            )}
            <Button color={confirmColor} onClick={() => closeDialog(true)} loading={dialogBusy} data-autofocus>
              {dialog.confirmText}
            </Button>
          </>
        )}
      >
        {dialog && (
          <div className="ui-dialog__content">
            <span className={cx('ui-dialog__icon', `ui-dialog__icon--${tone}`)} aria-hidden="true">
              {dialog.icon ?? <Icon name={DIALOG_ICON[variant] || 'info'} size={26} />}
            </span>
            {dialog.title && <h2 className="ui-dialog__title">{dialog.title}</h2>}
            {dialog.message && <div className="ui-dialog__message">{dialog.message}</div>}
          </div>
        )}
      </ModalShell>

      {createPortal(
        <div className="ui-toast-region" aria-live="polite">
          {toasts.map(item => <ToastItem key={item.id} toast={item} onDismiss={dismissToast} />)}
        </div>,
        document.body,
      )}
    </FeedbackContext.Provider>
  );
}
