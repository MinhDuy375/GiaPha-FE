import { Icon } from './icons';
import { cx } from './internal/utils';

const FEEDBACK_ICONS = { info: 'info', success: 'success', warning: 'warning', error: 'error' };

/**
 * Thẻ thông báo nằm trong trang (inline).
 * - variant: 'info' | 'success' | 'warning' | 'error'
 * - appearance: 'soft' (nền nhạt + viền) | 'outline' (chỉ viền) | 'accent' (vạch màu bên trái)
 * - title, children (nội dung), action (node: nút hành động), onClose (hiện nút ×), icon (false để ẩn)
 */
export default function Alert({
  variant = 'info',
  appearance = 'soft',
  title,
  children,
  action,
  onClose,
  icon,
  compact = false,
  className,
  ...rest
}) {
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';
  return (
    <div
      className={cx('ui-alert', `ui-alert--${variant}`, `ui-alert--${appearance}`, compact && 'ui-alert--compact', className)}
      role={role}
      {...rest}
    >
      {icon !== false && (
        <span className="ui-alert__icon" aria-hidden="true">{icon ?? <Icon name={FEEDBACK_ICONS[variant]} size={20} />}</span>
      )}
      <div className="ui-alert__content">
        {title && <p className="ui-alert__title">{title}</p>}
        {children && <div className="ui-alert__body">{children}</div>}
        {action && <div className="ui-alert__action">{action}</div>}
      </div>
      {onClose && (
        <button type="button" className="ui-alert__close" onClick={onClose} aria-label="Đóng thông báo">
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
