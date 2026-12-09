import Spinner from './Spinner';
import { cx } from './internal/utils';

/**
 * Nút bấm chuẩn.
 * - variant: 'solid' (có nền) | 'soft' (nền nhạt) | 'outline' (viền) | 'text' (không nền, chỉ chữ + icon)
 * - color:   'primary' | 'secondary' | 'neutral' | 'success' | 'warning' | 'danger'
 * - size:    'sm' | 'md' | 'lg'
 * - icon / iconRight: node icon trước / sau chữ. iconOnly: chỉ hiện icon (bắt buộc truyền title hoặc aria-label).
 * - as: render thành phần tử khác, vd as={Link} to="/members".
 */
export default function Button({
  as: Component = 'button',
  children,
  variant = 'solid',
  color = 'primary',
  size = 'md',
  icon,
  iconRight,
  iconOnly = false,
  loading = false,
  fullWidth = false,
  disabled = false,
  type,
  className,
  title,
  ref,
  ...rest
}) {
  const isButton = Component === 'button';
  const isDisabled = disabled || loading;
  const label = iconOnly ? (rest['aria-label'] ?? title) : rest['aria-label'];

  return (
    <Component
      ref={ref}
      className={cx(
        'ui-btn',
        `ui-btn--${variant}`,
        `ui-btn--${color}`,
        `ui-btn--${size}`,
        iconOnly && 'ui-btn--icon-only',
        fullWidth && 'ui-btn--full',
        loading && 'is-loading',
        !isButton && isDisabled && 'is-disabled',
        className,
      )}
      type={isButton ? (type || 'button') : undefined}
      disabled={isButton ? isDisabled : undefined}
      aria-disabled={!isButton && isDisabled ? true : undefined}
      aria-busy={loading || undefined}
      title={title}
      {...rest}
      aria-label={label}
    >
      {loading
        ? <Spinner size={size === 'lg' ? 'md' : 'sm'} className="ui-btn__icon" />
        : icon && <span className="ui-btn__icon">{icon}</span>}
      {!iconOnly && children != null && children !== false && <span className="ui-btn__label">{children}</span>}
      {!iconOnly && iconRight && <span className="ui-btn__icon">{iconRight}</span>}
    </Component>
  );
}
