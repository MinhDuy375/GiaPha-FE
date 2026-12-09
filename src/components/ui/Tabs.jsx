import { useRef } from 'react';
import { cx } from './internal/utils';

/**
 * Thanh tab / bộ lọc nhanh.
 * items: [{ value, label, count?, icon?, disabled? }]
 * - variant: 'line' (gạch chân, dùng cho tab trang) | 'pill' (nút bo tròn, dùng cho bộ lọc)
 * - size: 'sm' | 'md'. fullWidth: chia đều chiều ngang.
 * Phím ← → Home End để chuyển tab.
 */
export default function Tabs({ items, value, onChange, variant = 'line', size = 'md', fullWidth = false, className, 'aria-label': ariaLabel }) {
  const listRef = useRef(null);
  const enabled = items.filter(item => !item.disabled);

  const focusValue = (next) => {
    onChange?.(next);
    const index = items.findIndex(item => item.value === next);
    listRef.current?.querySelectorAll('[role="tab"]')[index]?.focus();
  };

  const onKeyDown = (event) => {
    const current = enabled.findIndex(item => item.value === value);
    let next = null;
    if (event.key === 'ArrowRight') next = enabled[(current + 1) % enabled.length];
    if (event.key === 'ArrowLeft') next = enabled[(current - 1 + enabled.length) % enabled.length];
    if (event.key === 'Home') next = enabled[0];
    if (event.key === 'End') next = enabled[enabled.length - 1];
    if (next) {
      event.preventDefault();
      focusValue(next.value);
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cx('ui-tabs', `ui-tabs--${variant}`, `ui-tabs--${size}`, fullWidth && 'ui-tabs--full', className)}
      onKeyDown={onKeyDown}
    >
      {items.map(item => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            className={cx('ui-tab', active && 'is-active')}
            onClick={() => onChange?.(item.value)}
          >
            {item.icon && <span className="ui-tab__icon" aria-hidden="true">{item.icon}</span>}
            <span>{item.label}</span>
            {item.count !== undefined && item.count !== null && <span className="ui-tab__count">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
