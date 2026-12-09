import { useEffect, useMemo, useRef, useState } from 'react';
import { Field } from './Field';
import { Icon } from './icons';
import { cx } from './internal/utils';

const formatSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const matchesAccept = (file, accept) => {
  if (!accept) return true;
  return accept.split(',').map(item => item.trim().toLowerCase()).some(rule => {
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith('/*')) return file.type.startsWith(rule.slice(0, -1));
    return file.type === rule;
  });
};

function FilePreview({ file }) {
  const url = useMemo(() => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url
    ? <img className="ui-file__thumb" src={url} alt="" />
    : <span className="ui-file__thumb ui-file__thumb--icon"><Icon name="file" size={20} /></span>;
}

/**
 * Chọn tệp: kéo-thả hoặc bấm để chọn.
 * - multiple=false: value là File | null, onChange(File | null)
 * - multiple=true:  value là File[],     onChange(File[])
 * - accept (vd 'image/*,.pdf'), maxSize (byte), maxFiles, hint (dòng gợi ý), preview (ảnh xem trước, mặc định true)
 * - label, required, helperText, error, disabled, compact
 */
export default function FileInput({
  value,
  onChange,
  multiple = false,
  accept,
  maxSize,
  maxFiles,
  hint,
  preview = true,
  label,
  required,
  helperText,
  error,
  disabled = false,
  compact = false,
  id,
  className,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [rejectMessage, setRejectMessage] = useState('');
  const files = multiple ? (value || []) : (value ? [value] : []);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    const rejected = [];
    const accepted = incoming.filter(file => {
      if (!matchesAccept(file, accept)) { rejected.push(`${file.name}: không đúng loại tệp`); return false; }
      if (maxSize && file.size > maxSize) { rejected.push(`${file.name}: vượt quá ${formatSize(maxSize)}`); return false; }
      return true;
    });
    let next = multiple ? [...files, ...accepted] : accepted.slice(0, 1);
    if (multiple && maxFiles && next.length > maxFiles) {
      rejected.push(`Chỉ chọn tối đa ${maxFiles} tệp`);
      next = next.slice(0, maxFiles);
    }
    setRejectMessage(rejected.join(' · '));
    if (multiple) onChange?.(next);
    else if (accepted.length) onChange?.(next[0]);
  };

  const removeAt = (index) => {
    setRejectMessage('');
    if (multiple) onChange?.(files.filter((_, i) => i !== index));
    else onChange?.(null);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) addFiles(event.dataTransfer.files);
  };

  const showDrop = multiple || files.length === 0;

  return (
    <Field label={label} required={required} helperText={helperText} error={error || rejectMessage} id={id} className={className}>
      {({ id: fieldId, describedBy, invalid }) => (
        <div className="ui-file">
          {showDrop && (
            <div
              className={cx('ui-file__drop', compact && 'ui-file__drop--compact', dragging && 'is-dragging', invalid && 'is-invalid', disabled && 'is-disabled')}
              onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => !disabled && inputRef.current?.click()}
            >
              <Icon name="upload" size={compact ? 18 : 24} />
              <div className="ui-file__text">
                <span><b>Bấm để chọn</b> hoặc kéo thả tệp vào đây</span>
                {hint && <small>{hint}</small>}
              </div>
              <input
                ref={inputRef}
                id={fieldId}
                type="file"
                className="ui-visually-hidden"
                accept={accept}
                multiple={multiple}
                disabled={disabled}
                required={required && files.length === 0}
                aria-describedby={describedBy}
                onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}
                onClick={(event) => event.stopPropagation()}
              />
            </div>
          )}
          {files.length > 0 && (
            <ul className="ui-file__list">
              {files.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="ui-file__item">
                  {preview && <FilePreview file={file} />}
                  <span className="ui-file__meta">
                    <span className="ui-file__name" title={file.name}>{file.name}</span>
                    <small>{formatSize(file.size)}</small>
                  </span>
                  {!multiple && !disabled && (
                    <button type="button" className="ui-file__change" onClick={() => inputRef.current?.click()}>Đổi tệp</button>
                  )}
                  {!disabled && (
                    <button type="button" className="ui-select__clear" onClick={() => removeAt(index)} aria-label={`Bỏ ${file.name}`}>
                      <Icon name="close" size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!showDrop && (
            <input
              ref={inputRef}
              type="file"
              className="ui-visually-hidden"
              accept={accept}
              tabIndex={-1}
              onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}
            />
          )}
        </div>
      )}
    </Field>
  );
}
