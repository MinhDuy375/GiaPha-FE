import { cx, useStableId } from './internal/utils';

/**
 * Khung chung cho mọi ô nhập: nhãn, dấu bắt buộc, gợi ý, lỗi.
 * children có thể là hàm ({ id, describedBy, invalid }) => node để nối aria đúng cách.
 */
export function Field({ label, required, helperText, error, id: givenId, className, children, fullWidth = true }) {
  const id = useStableId('ui-field', givenId);
  const messageId = `${id}-msg`;
  const message = error || helperText;
  const invalid = Boolean(error);
  const content = typeof children === 'function'
    ? children({ id, describedBy: message ? messageId : undefined, invalid })
    : children;

  return (
    <div className={cx('ui-field', fullWidth && 'ui-field--full', invalid && 'is-invalid', className)}>
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          {label}
          {required && <span className="ui-field__required" aria-hidden="true"> *</span>}
        </label>
      )}
      {content}
      {message && (
        <p id={messageId} className={cx('ui-field__message', invalid && 'is-error')} role={invalid ? 'alert' : undefined}>
          {message}
        </p>
      )}
    </div>
  );
}

/**
 * Ô nhập văn bản chuẩn. multiline -> textarea.
 * Giữ nguyên API của input gốc: onChange nhận event như thường.
 */
export function TextField({
  label,
  required,
  helperText,
  error,
  id,
  icon,
  suffix,
  multiline = false,
  size = 'md',
  className,
  fieldClassName,
  ref,
  ...inputProps
}) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <Field label={label} required={required} helperText={helperText} error={error} id={id} className={fieldClassName}>
      {({ id: fieldId, describedBy, invalid }) => (
        <div className={cx('ui-control', `ui-control--${size}`, multiline && 'ui-control--multiline', invalid && 'is-invalid', inputProps.disabled && 'is-disabled', className)}>
          {icon && <span className="ui-control__icon" aria-hidden="true">{icon}</span>}
          <Tag
            ref={ref}
            id={fieldId}
            className="ui-control__input"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            required={required}
            {...inputProps}
          />
          {suffix && <span className="ui-control__suffix">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}
