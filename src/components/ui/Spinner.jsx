import { cx } from './internal/utils';

// size: 'sm' (14px) | 'md' (18px) | 'lg' (28px). Màu theo currentColor.
export default function Spinner({ size = 'md', label, className }) {
  return (
    <span
      className={cx('ui-spinner', `ui-spinner--${size}`, className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
