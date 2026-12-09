import { Icon } from './icons';
import { cx } from './internal/utils';

/**
 * Nhãn trạng thái.
 * - shape:   'pill' (bo tròn hẳn) | 'rounded' (vuông bo nhẹ)
 * - variant: 'soft' (nền nhạt + chữ màu) | 'outline' (chỉ viền + chữ màu) | 'solid' (nền đậm)
 * - color:   'primary' | 'secondary' | 'accent' | 'gold' | 'success' | 'warning' | 'error' | 'info' | 'neutral'
 * - icon: node icon đứng trước; dot: chấm tròn trạng thái; onRemove: hiện nút × (dùng làm chip).
 */
export default function Badge({
  children,
  color = 'neutral',
  variant = 'soft',
  shape = 'pill',
  size = 'md',
  icon,
  dot = false,
  onRemove,
  removeLabel,
  className,
  ...rest
}) {
  return (
    <span
      className={cx('ui-badge', `ui-badge--${color}`, `ui-badge--${variant}`, `ui-badge--${shape}`, `ui-badge--${size}`, className)}
      {...rest}
    >
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      {icon && <span className="ui-badge__icon" aria-hidden="true">{icon}</span>}
      <span className="ui-badge__label">{children}</span>
      {onRemove && (
        <button
          type="button"
          className="ui-badge__remove"
          onClick={(event) => { event.stopPropagation(); onRemove(event); }}
          onPointerDown={(event) => event.stopPropagation()}
          aria-label={removeLabel || `Bỏ ${typeof children === 'string' ? children : 'mục này'}`}
        >
          <Icon name="close" size={12} strokeWidth={2.4} />
        </button>
      )}
    </span>
  );
}
