import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { Field } from './Field';
import { Icon } from './icons';
import Popover from './internal/Popover';
import { cx, useIsMobile } from './internal/utils';
import {
  DISPLAY_PLACEHOLDER, MONTH_LABELS, WEEKDAY_LABELS,
  formatDisplay, formatLunarText, isOutOfRange, lunarInfo,
  makeDate, pad, parseDisplay, parseValue, toValue,
} from './internal/dateUtils';

const YEAR_PAGE = 12;

// ---------- Lịch: xem theo ngày / tháng / năm ----------
function CalendarPanel({ mode, selected, onSelect, onClear, minParts, maxParts, showLunar, clearable }) {
  const [today] = useState(() => {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  });
  const start = selected?.y ? selected : today;
  const [view, setView] = useState(mode === 'year' ? 'year' : mode === 'month' ? 'month' : 'day');
  const [cursor, setCursor] = useState({ y: start.y, m: start.m || 1 });
  const [yearInput, setYearInput] = useState('');
  const yearPageStart = Math.floor((cursor.y - 1) / YEAR_PAGE) * YEAR_PAGE + 1;
  const dayMode = mode === 'date' || mode === 'datetime';

  const days = useMemo(() => {
    if (view !== 'day') return [];
    const offset = (makeDate(cursor.y, cursor.m, 1).getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => {
      const date = makeDate(cursor.y, cursor.m, 1 - offset + i);
      const parts = { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
      return { ...parts, outside: parts.m !== cursor.m, lunar: showLunar ? lunarInfo(parts.y, parts.m, parts.d) : null };
    });
  }, [view, cursor, showLunar]);

  const shift = (step) => {
    if (view === 'day') {
      const date = makeDate(cursor.y, cursor.m + step, 1);
      setCursor({ y: date.getFullYear(), m: date.getMonth() + 1 });
    } else if (view === 'month') {
      setCursor(c => ({ ...c, y: Math.max(1, c.y + step) }));
    } else {
      setCursor(c => ({ ...c, y: Math.max(1, c.y + step * YEAR_PAGE) }));
    }
  };

  const pickYear = (y) => {
    if (mode === 'year') return onSelect({ y });
    setCursor(c => ({ ...c, y }));
    setView('month');
    return undefined;
  };

  const pickMonth = (m) => {
    if (mode === 'month') return onSelect({ y: cursor.y, m });
    setCursor(c => ({ ...c, m }));
    setView('day');
    return undefined;
  };

  const sameDay = (a, b) => a && b && a.y === b.y && a.m === b.m && a.d === b.d;
  const dayDisabled = (parts) => isOutOfRange(parts, 'date', minParts, maxParts);
  const monthDisabled = (y, m) => isOutOfRange({ y, m }, 'month', minParts, maxParts);
  const yearDisabled = (y) => isOutOfRange({ y }, 'year', minParts, maxParts);

  const title = view === 'day'
    ? (
      <>
        <button type="button" className="ui-cal__title-btn" onClick={() => setView('month')}>{MONTH_LABELS[cursor.m - 1]}</button>
        <button type="button" className="ui-cal__title-btn" onClick={() => setView('year')}>{cursor.y}</button>
      </>
    )
    : view === 'month'
      ? <button type="button" className="ui-cal__title-btn" onClick={() => setView('year')}>Năm {cursor.y}</button>
      : <span className="ui-cal__title-text">{yearPageStart} – {yearPageStart + YEAR_PAGE - 1}</span>;

  const prevLabel = view === 'day' ? 'Tháng trước' : view === 'month' ? 'Năm trước' : 'Các năm trước';
  const nextLabel = view === 'day' ? 'Tháng sau' : view === 'month' ? 'Năm sau' : 'Các năm sau';

  return (
    <div className={cx('ui-cal', `ui-cal--${view}`)}>
      <div className="ui-cal__header">
        <button type="button" className="ui-cal__nav" onClick={() => shift(-1)} aria-label={prevLabel}><Icon name="chevronLeft" size={18} /></button>
        <div className="ui-cal__title" aria-live="polite">{title}</div>
        <button type="button" className="ui-cal__nav" onClick={() => shift(1)} aria-label={nextLabel}><Icon name="chevronRight" size={18} /></button>
      </div>

      {view === 'day' && (
        <div className="ui-cal__grid ui-cal__grid--days" role="grid">
          {WEEKDAY_LABELS.map(label => <span key={label} className="ui-cal__weekday" role="columnheader">{label}</span>)}
          {days.map(day => {
            const disabled = dayDisabled(day);
            const isSelected = sameDay(day, selected);
            return (
              <button
                key={`${day.y}-${day.m}-${day.d}`}
                type="button"
                role="gridcell"
                className={cx('ui-cal__day', day.outside && 'is-outside', sameDay(day, today) && 'is-today', isSelected && 'is-selected', day.lunar?.day === 1 && 'is-lunar-first')}
                disabled={disabled}
                aria-selected={isSelected}
                aria-label={`${day.d}/${day.m}/${day.y}${day.lunar ? `, âm lịch ${day.lunar.day}/${day.lunar.month}` : ''}`}
                onClick={() => {
                  if (day.outside) setCursor({ y: day.y, m: day.m });
                  onSelect({ y: day.y, m: day.m, d: day.d });
                }}
              >
                <span className="ui-cal__solar">{day.d}</span>
                {day.lunar && (
                  <span className="ui-cal__lunar">{day.lunar.day === 1 ? `${day.lunar.day}/${day.lunar.month}` : day.lunar.day}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {view === 'month' && (
        <div className="ui-cal__grid ui-cal__grid--months">
          {MONTH_LABELS.map((label, index) => {
            const m = index + 1;
            const isSelected = selected?.y === cursor.y && selected?.m === m;
            return (
              <button
                key={label}
                type="button"
                className={cx('ui-cal__cell', isSelected && 'is-selected', today.y === cursor.y && today.m === m && 'is-today')}
                disabled={monthDisabled(cursor.y, m)}
                onClick={() => pickMonth(m)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {view === 'year' && (
        <>
          <div className="ui-cal__grid ui-cal__grid--years">
            {Array.from({ length: YEAR_PAGE }, (_, i) => yearPageStart + i).map(y => (
              <button
                key={y}
                type="button"
                className={cx('ui-cal__cell', selected?.y === y && 'is-selected', today.y === y && 'is-today')}
                disabled={yearDisabled(y)}
                onClick={() => pickYear(y)}
              >
                {y}
              </button>
            ))}
          </div>
          <form
            className="ui-cal__year-jump"
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const y = Number(yearInput);
              if (Number.isInteger(y) && y >= 1 && y <= 9999 && !yearDisabled(y)) {
                setYearInput('');
                pickYear(y);
              }
            }}
          >
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="9999"
              value={yearInput}
              onChange={(event) => setYearInput(event.target.value)}
              placeholder="Nhập năm, vd 1890"
              aria-label="Nhập năm"
            />
            <Button type="submit" size="sm" variant="soft">Đến</Button>
          </form>
        </>
      )}

      {(dayMode || clearable) && (
        <div className="ui-cal__footer">
          {dayMode && (
            <Button
              size="sm"
              variant="text"
              onClick={() => { setCursor({ y: today.y, m: today.m }); setView('day'); onSelect(today); }}
              disabled={dayDisabled(today)}
            >
              Hôm nay
            </Button>
          )}
          {clearable && <Button size="sm" variant="text" color="neutral" onClick={onClear}>Xóa</Button>}
        </div>
      )}
    </div>
  );
}

// ---------- Cột giờ / phút ----------
function TimePanel({ selected, onSelect, minuteStep = 5 }) {
  const hoursRef = useRef(null);
  const minutesRef = useRef(null);
  const minutes = useMemo(() => {
    const list = [];
    for (let m = 0; m < 60; m += minuteStep) list.push(m);
    if (selected && !list.includes(selected.min)) list.push(selected.min);
    return list.sort((a, b) => a - b);
  }, [minuteStep, selected]);

  useLayoutEffect(() => {
    [hoursRef.current, minutesRef.current].forEach(column => {
      const item = column?.querySelector('.is-selected');
      if (item) column.scrollTop = item.offsetTop - column.clientHeight / 2 + item.clientHeight / 2;
    });
  }, [selected]);

  return (
    <div className="ui-time">
      <div className="ui-time__col" ref={hoursRef} role="listbox" aria-label="Giờ">
        <span className="ui-time__head">Giờ</span>
        {Array.from({ length: 24 }, (_, h) => (
          <button
            key={h}
            type="button"
            role="option"
            aria-selected={selected?.h === h}
            className={cx('ui-time__item', selected?.h === h && 'is-selected')}
            onClick={() => onSelect({ h, min: selected?.min ?? 0 }, 'hour')}
          >
            {pad(h)}
          </button>
        ))}
      </div>
      <div className="ui-time__col" ref={minutesRef} role="listbox" aria-label="Phút">
        <span className="ui-time__head">Phút</span>
        {minutes.map(min => (
          <button
            key={min}
            type="button"
            role="option"
            aria-selected={selected?.min === min}
            className={cx('ui-time__item', selected?.min === min && 'is-selected')}
            onClick={() => onSelect({ h: selected?.h ?? 0, min }, 'minute')}
          >
            {pad(min)}
          </button>
        ))}
      </div>
    </div>
  );
}

// Ngày + giờ: chọn xong bấm "Xong" mới ghi giá trị.
function DateTimePanel({ selected, onApply, onClear, minParts, maxParts, showLunar, clearable, minuteStep }) {
  const [draft, setDraft] = useState(selected || null);
  const dateParts = draft?.d ? { y: draft.y, m: draft.m, d: draft.d } : null;
  const timeParts = draft ? { h: draft.h ?? 0, min: draft.min ?? 0 } : null;
  return (
    <div className="ui-datetime">
      <div className="ui-datetime__panes">
        <CalendarPanel
          mode="date"
          selected={dateParts}
          onSelect={(parts) => setDraft(d => ({ ...parts, h: d?.h ?? 0, min: d?.min ?? 0 }))}
          onClear={onClear}
          minParts={minParts}
          maxParts={maxParts}
          showLunar={showLunar}
          clearable={clearable}
        />
        <TimePanel
          selected={timeParts}
          minuteStep={minuteStep}
          onSelect={(time) => setDraft(d => {
            const now = new Date();
            const base = d?.d ? d : { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
            return { ...base, ...time };
          })}
        />
      </div>
      <div className="ui-datetime__actions">
        <span className="ui-datetime__preview">{draft ? formatDisplay(draft, 'datetime') : 'Chưa chọn'}</span>
        <Button size="sm" onClick={() => onApply(draft)} disabled={!draft || isOutOfRange(draft, 'datetime', minParts, maxParts)}>Xong</Button>
      </div>
    </div>
  );
}

// ---------- Ô nhập dùng chung cho mọi picker ----------
function PickerField({
  mode,
  value,
  onChange,
  label,
  required,
  helperText,
  error,
  id,
  name,
  placeholder,
  disabled = false,
  clearable = true,
  min,
  max,
  showLunar = mode === 'date' || mode === 'datetime',
  minuteStep = 5,
  size = 'md',
  mobileSheet = true,
  className,
  fieldClassName,
}) {
  const isMobile = useIsMobile();
  const asSheet = mobileSheet && isMobile;
  const anchorRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [typedError, setTypedError] = useState('');

  const parts = parseValue(value, mode);
  const minParts = parseValue(min, mode);
  const maxParts = parseValue(max, mode);
  const display = draft ?? formatDisplay(parts, mode);
  const icon = mode === 'time' ? 'clock' : 'calendar';

  const emit = (nextParts) => {
    setTypedError('');
    onChange?.(toValue(nextParts, mode));
  };

  const commitDraft = () => {
    if (draft === null) return;
    setDraft(null);
    if (!draft.trim()) {
      if (clearable) emit(null);
      return;
    }
    const parsed = parseDisplay(draft, mode);
    if (!parsed) {
      setTypedError(`Định dạng đúng: ${DISPLAY_PLACEHOLDER[mode]}`);
      return;
    }
    if (isOutOfRange(parsed, mode, minParts, maxParts)) {
      setTypedError('Giá trị nằm ngoài khoảng cho phép.');
      return;
    }
    emit(parsed);
  };

  const close = () => {
    setOpen(false);
    if (!asSheet) inputRef.current?.focus({ preventScroll: true });
  };
  const select = (nextParts) => {
    emit(nextParts);
    close();
  };
  const clear = () => {
    emit(null);
    close();
  };

  const lunarText = showLunar && !helperText ? formatLunarText(parts) : '';

  const panel = mode === 'time'
    ? <TimePanel selected={parts} minuteStep={minuteStep} onSelect={(time, part) => { emit(time); if (part === 'minute') close(); }} />
    : mode === 'datetime'
      ? <DateTimePanel selected={parts} onApply={select} onClear={clear} minParts={minParts} maxParts={maxParts} showLunar={showLunar} clearable={clearable && Boolean(parts)} minuteStep={minuteStep} />
      : <CalendarPanel mode={mode} selected={parts} onSelect={select} onClear={clear} minParts={minParts} maxParts={maxParts} showLunar={showLunar} clearable={clearable && Boolean(parts)} />;

  return (
    <Field label={label} required={required} helperText={helperText || lunarText} error={error || typedError} id={id} className={fieldClassName}>
      {({ id: fieldId, describedBy, invalid }) => (
        <>
          <div
            ref={anchorRef}
            className={cx('ui-control', 'ui-picker', `ui-control--${size}`, open && 'is-open', invalid && 'is-invalid', disabled && 'is-disabled', className)}
          >
            <input
              ref={inputRef}
              id={fieldId}
              className="ui-control__input"
              value={display}
              placeholder={placeholder || DISPLAY_PLACEHOLDER[mode]}
              disabled={disabled}
              readOnly={asSheet}
              inputMode={mode === 'year' ? 'numeric' : undefined}
              autoComplete="off"
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              aria-haspopup="dialog"
              aria-expanded={open}
              required={required}
              onChange={(event) => { setDraft(event.target.value); setTypedError(''); }}
              onBlur={commitDraft}
              onClick={() => { if (asSheet && !disabled) setOpen(true); }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') { event.preventDefault(); commitDraft(); }
                if (event.key === 'ArrowDown' && event.altKey) { event.preventDefault(); setOpen(true); }
              }}
            />
            {clearable && parts && !disabled && (
              <button type="button" className="ui-select__clear" onClick={() => emit(null)} aria-label="Xóa giá trị" tabIndex={-1}>
                <Icon name="close" size={15} />
              </button>
            )}
            <button
              type="button"
              className="ui-picker__toggle"
              onClick={() => { commitDraft(); setOpen(o => !o); }}
              disabled={disabled}
              aria-label={mode === 'time' ? 'Chọn giờ' : 'Mở lịch'}
            >
              <Icon name={icon} size={17} />
            </button>
          </div>
          {name && <input type="hidden" name={name} value={value || ''} />}

          {asSheet ? (
            <BottomSheet open={open} onClose={() => setOpen(false)} title={label || 'Chọn thời gian'} bodyClassName="ui-picker__sheet-body">
              {panel}
            </BottomSheet>
          ) : (
            <Popover anchorRef={anchorRef} open={open} onClose={close} matchWidth={false} className="ui-picker__popover" role="dialog" aria-label={label || 'Chọn thời gian'}>
              {panel}
            </Popover>
          )}
        </>
      )}
    </Field>
  );
}

/** Chọn ngày. value/onChange dạng 'YYYY-MM-DD' (giống input type="date"). Mặc định hiện âm lịch. */
export const DatePicker = (props) => <PickerField {...props} mode="date" />;
/** Chọn tháng. value 'YYYY-MM'. */
export const MonthPicker = (props) => <PickerField {...props} mode="month" />;
/** Chọn năm. value 'YYYY' (chuỗi). Có ô nhập nhanh năm xa (vd 1890). */
export const YearPicker = (props) => <PickerField {...props} mode="year" />;
/** Chọn giờ. value 'HH:mm'. minuteStep mặc định 5. */
export const TimePicker = (props) => <PickerField {...props} mode="time" />;
/** Chọn ngày giờ. value 'YYYY-MM-DDTHH:mm' (giống input type="datetime-local"). */
export const DateTimePicker = (props) => <PickerField {...props} mode="datetime" />;

