import { Icon } from './icons';
import { cx } from './internal/utils';

/**
 * Ô tick. onChange(checked, event).
 * - indeterminate: trạng thái "chọn một phần" (vd chọn cả nhóm quyền).
 * - label, description, disabled, size ('sm' | 'md').
 */
export function Checkbox({ checked = false, indeterminate = false, onChange, label, description, disabled = false, size = 'md', className, ...rest }) {
  return (
    <label className={cx('ui-check', `ui-check--${size}`, disabled && 'is-disabled', className)}>
      <input
        type="checkbox"
        className="ui-check__input"
        checked={checked}
        disabled={disabled}
        ref={(node) => { if (node) node.indeterminate = indeterminate && !checked; }}
        onChange={(event) => onChange?.(event.target.checked, event)}
        {...rest}
      />
      <span className={cx('ui-check__box', (checked || indeterminate) && 'is-on')} aria-hidden="true">
        {checked ? <Icon name="check" size={size === 'sm' ? 11 : 13} strokeWidth={3.2} /> : indeterminate ? <span className="ui-check__dash" /> : null}
      </span>
      {(label || description) && (
        <span className="ui-check__text">
          {label && <span className="ui-check__label">{label}</span>}
          {description && <span className="ui-check__desc">{description}</span>}
        </span>
      )}
    </label>
  );
}

/** Công tắc bật/tắt. onChange(checked, event). */
export function Switch({ checked = false, onChange, label, description, disabled = false, className, ...rest }) {
  return (
    <label className={cx('ui-switch', disabled && 'is-disabled', className)}>
      <input
        type="checkbox"
        role="switch"
        className="ui-check__input"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked, event)}
        {...rest}
      />
      <span className={cx('ui-switch__track', checked && 'is-on')} aria-hidden="true"><span className="ui-switch__thumb" /></span>
      {(label || description) && (
        <span className="ui-check__text">
          {label && <span className="ui-check__label">{label}</span>}
          {description && <span className="ui-check__desc">{description}</span>}
        </span>
      )}
    </label>
  );
}
