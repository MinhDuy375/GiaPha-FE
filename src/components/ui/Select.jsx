import { useEffect, useMemo, useRef, useState } from 'react';
import Badge from './Badge';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { Field } from './Field';
import Spinner from './Spinner';
import { Icon } from './icons';
import Popover from './internal/Popover';
import { cx, normalizeText, useIsMobile, useStableId } from './internal/utils';

const sameValue = (a, b) => a === b || (a != null && b != null && String(a) === String(b));
const isEmptyValue = (value) => value === undefined || value === null || value === '';

/**
 * Ô chọn chuẩn.
 * options: [{ value, label, description?, icon?, disabled?, group? }]
 * - Chọn một: value = giá trị, onChange(value, option). Bỏ chọn (clearable) -> onChange('', null)
 * - multiple: value = mảng, onChange(values[], options[]). chips=true hiện chip trong ô, false hiện "N mục đã chọn".
 * - searchable: ô tìm kiếm trong danh sách (không phân biệt dấu). onSearchChange: tự lọc từ server (tắt lọc nội bộ).
 * - Trên màn hẹp tự mở dạng BottomSheet (mobileSheet=false để tắt).
 */
export default function Select({
  options = [],
  value,
  onChange,
  multiple = false,
  searchable = false,
  chips = true,
  maxChips = 3,
  clearable = false,
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm...',
  emptyText = 'Không có lựa chọn phù hợp',
  label,
  required,
  helperText,
  error,
  disabled = false,
  loading = false,
  size = 'md',
  id,
  name,
  mobileSheet = true,
  onSearchChange,
  filterOption,
  renderOption,
  className,
  fieldClassName,
}) {
  const isMobile = useIsMobile();
  const asSheet = mobileSheet && isMobile;
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const listId = useStableId('ui-select-list');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedValues = useMemo(() => {
    if (multiple) return Array.isArray(value) ? value : [];
    return isEmptyValue(value) ? [] : [value];
  }, [multiple, value]);

  const isSelected = (option) => selectedValues.some(item => sameValue(item, option.value));
  const selectedOptions = selectedValues
    .map(item => options.find(option => sameValue(option.value, item)))
    .filter(Boolean);

  const filtered = useMemo(() => {
    if (!query || onSearchChange) return options;
    if (filterOption) return options.filter(option => filterOption(option, query));
    const needle = normalizeText(query);
    return options.filter(option => normalizeText(`${option.label} ${option.description || ''}`).includes(needle));
  }, [options, query, onSearchChange, filterOption]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const firstEnabled = (list, from = 0, step = 1) => {
    for (let i = from; i >= 0 && i < list.length; i += step) if (!list[i].disabled) return i;
    return -1;
  };

  const openMenu = () => {
    if (disabled || open) return;
    setQuery('');
    onSearchChange?.('');
    const selectedIndex = options.findIndex(option => isSelected(option) && !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : firstEnabled(options));
    setOpen(true);
  };

  const closeMenu = (refocus = true) => {
    setOpen(false);
    if (refocus && !asSheet) triggerRef.current?.focus({ preventScroll: true });
  };

  const emit = (values) => {
    if (multiple) {
      onChange?.(values, values.map(item => options.find(option => sameValue(option.value, item))).filter(Boolean));
    } else {
      const next = values[0];
      onChange?.(isEmptyValue(next) ? '' : next, options.find(option => sameValue(option.value, next)) || null);
    }
  };

  const choose = (option) => {
    if (!option || option.disabled) return;
    if (multiple) {
      emit(isSelected(option)
        ? selectedValues.filter(item => !sameValue(item, option.value))
        : [...selectedValues, option.value]);
    } else {
      emit([option.value]);
      closeMenu();
    }
  };

  const removeValue = (item) => emit(selectedValues.filter(current => !sameValue(current, item)));
  const clearAll = () => emit([]);

  const moveActive = (step) => {
    if (filtered.length === 0) return;
    let index = activeIndex;
    for (let tries = 0; tries < filtered.length; tries += 1) {
      index = (index + step + filtered.length) % filtered.length;
      if (!filtered[index].disabled) break;
    }
    setActiveIndex(index);
  };

  const onListKeyDown = (event) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(firstEnabled(filtered));
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(firstEnabled(filtered, filtered.length - 1, -1));
        break;
      case 'Enter':
        event.preventDefault();
        choose(filtered[activeIndex]);
        break;
      case 'Tab':
        closeMenu(false);
        break;
      case 'Backspace':
        if (multiple && !query && selectedValues.length > 0) removeValue(selectedValues[selectedValues.length - 1]);
        break;
      default:
    }
  };

  const onTriggerKeyDown = (event) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (!searchable || asSheet) onListKeyDown(event);
  };

  const hasValue = selectedValues.length > 0;
  const activeId = open && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined;

  const renderValue = () => {
    if (!hasValue) return <span className="ui-select__placeholder">{placeholder}</span>;
    if (!multiple) {
      const option = selectedOptions[0];
      return (
        <span className="ui-select__single">
          {option?.icon && <span className="ui-select__option-icon">{option.icon}</span>}
          <span className="ui-select__text">{option ? option.label : String(selectedValues[0])}</span>
        </span>
      );
    }
    if (!chips) {
      return (
        <span className="ui-select__text">
          {selectedOptions.length === 1 ? selectedOptions[0].label : `${selectedValues.length} mục đã chọn`}
        </span>
      );
    }
    const visible = selectedValues.slice(0, maxChips);
    const extra = selectedValues.length - visible.length;
    return (
      <span className="ui-select__chips">
        {visible.map(item => {
          const option = options.find(entry => sameValue(entry.value, item));
          return (
            <Badge
              key={String(item)}
              color="primary"
              variant="soft"
              shape="rounded"
              size="sm"
              icon={option?.icon}
              onRemove={disabled ? undefined : () => removeValue(item)}
            >
              {option ? option.label : String(item)}
            </Badge>
          );
        })}
        {extra > 0 && <Badge color="neutral" variant="outline" shape="rounded" size="sm">+{extra}</Badge>}
      </span>
    );
  };

  const optionList = (
    <div className="ui-select__menu">
      {searchable && (
        <div className="ui-select__search">
          <Icon name="search" size={16} />
          <input
            type="text"
            value={query}
            placeholder={searchPlaceholder}
            onChange={(event) => {
              setQuery(event.target.value);
              onSearchChange?.(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onListKeyDown}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-label={searchPlaceholder}
            autoFocus={!asSheet}
          />
          {query && (
            <button type="button" className="ui-select__search-clear" onClick={() => { setQuery(''); onSearchChange?.(''); }} aria-label="Xóa từ khóa">
              <Icon name="close" size={14} />
            </button>
          )}
        </div>
      )}
      {multiple && options.length > 0 && (
        <div className="ui-select__menu-bar">
          <span>{selectedValues.length > 0 ? `Đã chọn ${selectedValues.length}` : 'Chọn một hoặc nhiều mục'}</span>
          {selectedValues.length > 0 && <button type="button" onClick={clearAll}>Bỏ chọn tất cả</button>}
        </div>
      )}
      <ul ref={listRef} id={listId} role="listbox" aria-multiselectable={multiple || undefined} className="ui-select__list">
        {loading && <li className="ui-select__status"><Spinner size="sm" /> Đang tải...</li>}
        {!loading && filtered.length === 0 && <li className="ui-select__status">{emptyText}</li>}
        {!loading && filtered.map((option, index) => {
          const selected = isSelected(option);
          const showGroup = option.group && option.group !== filtered[index - 1]?.group;
          return [
            showGroup && <li key={`group-${option.group}`} className="ui-select__group" role="presentation">{option.group}</li>,
            <li
              key={String(option.value)}
              id={`${listId}-opt-${index}`}
              data-index={index}
              role="option"
              aria-selected={selected}
              aria-disabled={option.disabled || undefined}
              className={cx('ui-select__option', selected && 'is-selected', index === activeIndex && 'is-active', option.disabled && 'is-disabled')}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => !option.disabled && setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              {multiple && (
                <span className="ui-select__check" aria-hidden="true">{selected && <Icon name="check" size={13} strokeWidth={3} />}</span>
              )}
              {renderOption ? renderOption(option, { selected }) : (
                <>
                  {option.icon && <span className="ui-select__option-icon">{option.icon}</span>}
                  <span className="ui-select__option-text">
                    <span className="ui-select__option-label">{option.label}</span>
                    {option.description && <span className="ui-select__option-desc">{option.description}</span>}
                  </span>
                </>
              )}
              {!multiple && selected && <Icon name="check" size={16} className="ui-select__tick" />}
            </li>,
          ];
        })}
      </ul>
    </div>
  );

  return (
    <Field label={label} required={required} helperText={helperText} error={error} id={id} className={fieldClassName}>
      {({ id: fieldId, describedBy, invalid }) => (
        <>
          <div
            ref={triggerRef}
            id={fieldId}
            role="combobox"
            tabIndex={disabled ? -1 : 0}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={!searchable ? activeId : undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-disabled={disabled || undefined}
            aria-required={required || undefined}
            className={cx(
              'ui-control', 'ui-select', `ui-control--${size}`,
              multiple && chips && 'ui-select--chips',
              open && 'is-open', invalid && 'is-invalid', disabled && 'is-disabled',
              className,
            )}
            onClick={() => (open ? closeMenu() : openMenu())}
            onKeyDown={onTriggerKeyDown}
          >
            <span className="ui-select__value">{renderValue()}</span>
            {loading && !open && <Spinner size="sm" />}
            {clearable && hasValue && !disabled && (
              <button
                type="button"
                className="ui-select__clear"
                onClick={(event) => { event.stopPropagation(); clearAll(); }}
                aria-label="Xóa lựa chọn"
                tabIndex={-1}
              >
                <Icon name="close" size={15} />
              </button>
            )}
            <Icon name="chevronDown" size={17} className="ui-select__chevron" />
          </div>
          {name && (
            multiple
              ? selectedValues.map(item => <input key={String(item)} type="hidden" name={name} value={item} />)
              : <input type="hidden" name={name} value={hasValue ? selectedValues[0] : ''} />
          )}

          {asSheet ? (
            <BottomSheet
              open={open}
              onClose={() => closeMenu(false)}
              title={label || placeholder}
              height={searchable || options.length > 8 ? 'full' : 'auto'}
              bodyClassName="ui-select__sheet-body"
              footer={multiple ? <Button fullWidth onClick={() => closeMenu(false)}>Xong</Button> : undefined}
            >
              {optionList}
            </BottomSheet>
          ) : (
            <Popover anchorRef={triggerRef} open={open} onClose={() => closeMenu()} className="ui-select__popover">
              {optionList}
            </Popover>
          )}
        </>
      )}
    </Field>
  );
}
