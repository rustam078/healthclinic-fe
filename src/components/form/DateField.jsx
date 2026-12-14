import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { FormField, controlClass } from './Fields';
import { addDays, formatDate, isoDate } from '../../utils/format';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = new Intl.DateTimeFormat('en-IN', { month: 'long' });
const MONTH_YEAR = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

function parseIso(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}$/.test(value)) {
    const [y, m] = value.split('-').map(Number);
    return new Date(y, m - 1, 1);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toYearMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function buildMonthGrid(month) {
  const year = month.getFullYear();
  const monthIdx = month.getMonth();
  const leadingBlanks = monthStart(month).getDay();
  const totalDays = new Date(year, monthIdx + 1, 0).getDate();
  const days = Array.from({ length: totalDays }, (_, idx) => {
    const date = new Date(year, monthIdx, idx + 1);
    return { date, iso: isoDate(date) };
  });
  return { leadingBlanks, days };
}

function yearPageStartFor(year, minYear, maxYear) {
  const maxStart = maxYear != null ? maxYear - 11 : null;
  let start = year - 6;
  if (maxStart != null && start > maxStart) start = maxStart;
  if (minYear != null && start < minYear) start = minYear;
  return start;
}

/**
 * Theme-styled calendar date/month picker (teal brand palette, day/month/year selector, viewport-clamped popover).
 * Renders only dates belonging to the visible month and always clamps inside the viewport bounds.
 */
export default function DateField({
  label,
  value,
  onChange,
  error,
  hasError = false,
  hint,
  required,
  min,
  max,
  allowClear,
  granularity = 'day',
  disabled = false,
  placeholder = granularity === 'month' ? 'Select month' : 'Select date',
  ariaLabel,
  size = 'md',
  className = '',
}) {
  const isMonthMode = granularity === 'month';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(isMonthMode ? 'months' : 'days');
  const [pos, setPos] = useState(null);
  const [cursor, setCursor] = useState(() => monthStart(parseIso(value) || parseIso(min) || new Date()));
  const [yearStart, setYearStart] = useState(() => (parseIso(value)?.getFullYear() || new Date().getFullYear()) - 6);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const todayIso = isoDate();
  const tomorrowIso = isoDate(addDays(1));
  const thisMonthIso = toYearMonth(new Date());
  const minDate = parseIso(min);
  const maxDate = parseIso(max);
  const minYear = minDate ? minDate.getFullYear() : null;
  const maxYear = maxDate ? maxDate.getFullYear() : null;
  const minMonth = minDate ? monthStart(minDate) : null;
  const maxMonth = maxDate ? monthStart(maxDate) : null;

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const base = monthStart(parseIso(value) || parseIso(max && todayIso > max ? max : todayIso) || parseIso(min) || new Date());
    setCursor(base);
    setYearStart(yearPageStartFor(base.getFullYear(), minYear, maxYear));
    setMode(isMonthMode ? 'months' : 'days');
  }, [open, value, min, max, todayIso, minYear, maxYear, isMonthMode]);

  useLayoutEffect(() => {
    if (!open) return undefined;

    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(296, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const panelHeight = Math.min(panelRef.current?.offsetHeight || 310, window.innerHeight - 16);
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const showAbove = spaceBelow < panelHeight && spaceAbove > spaceBelow;
      const rawTop = showAbove ? rect.top - 6 - panelHeight : rect.bottom + 6;
      const top = Math.max(8, Math.min(rawTop, window.innerHeight - panelHeight - 8));
      setPos({ left, top, width });
    };

    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, mode, cursor]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event) => {
      if (!triggerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const isDisabledDay = (iso) => Boolean((min && iso < min) || (max && iso > max));
  const isDisabledMonth = (year, monthIdx) => {
    const start = new Date(year, monthIdx, 1);
    return Boolean((minMonth && start < minMonth) || (maxMonth && start > maxMonth));
  };
  const isDisabledYear = (year) => Boolean((minYear != null && year < minYear) || (maxYear != null && year > maxYear));

  const prevMonth = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
  const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  const canPrev = mode === 'days'
    ? !minMonth || prevMonth >= minMonth
    : mode === 'months'
      ? !isDisabledYear(cursor.getFullYear() - 1)
      : minYear == null || yearStart > minYear;
  const canNext = mode === 'days'
    ? !maxMonth || nextMonth <= maxMonth
    : mode === 'months'
      ? !isDisabledYear(cursor.getFullYear() + 1)
      : maxYear == null || yearStart + 11 < maxYear;

  const { leadingBlanks, days } = buildMonthGrid(cursor);
  const years = Array.from({ length: 12 }, (_, idx) => yearStart + idx);
  const effectiveError = Boolean(error || hasError);
  const showClear = (allowClear ?? !required) && Boolean(value);

  const displayText = (() => {
    if (!value) return placeholder;
    if (isMonthMode) {
      const parsed = parseIso(value);
      return parsed ? MONTH_YEAR.format(parsed) : value;
    }
    return formatDate(value);
  })();

  const pick = (iso) => {
    if (isDisabledDay(iso)) return;
    onChange?.(iso);
    setOpen(false);
  };

  const handleHeaderPrev = () => {
    if (!canPrev) return;
    if (mode === 'days') setCursor(prevMonth);
    else if (mode === 'months') setCursor(new Date(cursor.getFullYear() - 1, cursor.getMonth(), 1));
    else setYearStart((y) => (minYear != null ? Math.max(minYear, y - 12) : y - 12));
  };

  const handleHeaderNext = () => {
    if (!canNext) return;
    if (mode === 'days') setCursor(nextMonth);
    else if (mode === 'months') setCursor(new Date(cursor.getFullYear() + 1, cursor.getMonth(), 1));
    else setYearStart((y) => (maxYear != null ? Math.min(maxYear - 11, y + 12) : y + 12));
  };

  const selectMonth = (monthIdx) => {
    if (isDisabledMonth(cursor.getFullYear(), monthIdx)) return;
    const nextDate = new Date(cursor.getFullYear(), monthIdx, 1);
    if (isMonthMode) {
      onChange?.(toYearMonth(nextDate));
      setOpen(false);
      return;
    }
    setCursor(nextDate);
    setMode('days');
  };

  const selectYear = (year) => {
    if (isDisabledYear(year)) return;
    let monthIdx = cursor.getMonth();
    if (minYear === year && minDate && monthIdx < minDate.getMonth()) monthIdx = minDate.getMonth();
    if (maxYear === year && maxDate && monthIdx > maxDate.getMonth()) monthIdx = maxDate.getMonth();
    setCursor(new Date(year, monthIdx, 1));
    setMode('months');
  };

  return (
    <FormField label={label} error={error} hint={hint} required={required} className={className}>
      {(aria) => (
        <>
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={ariaLabel}
            className={`${controlClass(effectiveError)} flex ${size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10'} items-center justify-between gap-2 text-left`}
            {...aria}
            aria-invalid={effectiveError || undefined}
          >
            <span className={value ? 'truncate text-slate-900' : 'truncate text-slate-400'}>
              {displayText}
            </span>
            <Calendar className="size-4 shrink-0 text-slate-400" aria-hidden />
          </button>

          {open && pos && createPortal(
            <div
              ref={panelRef}
              data-popover-portal="true"
              role="dialog"
              aria-label={label || ariaLabel || (isMonthMode ? 'Choose month' : 'Choose date')}
              style={{
                left: `${pos.left}px`,
                top: `${pos.top}px`,
                width: `${pos.width}px`,
              }}
              className="fixed z-[70] max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={handleHeaderPrev}
                  aria-label="Previous"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="size-4" />
                </button>

                <div className="flex items-center gap-1">
                  {mode === 'days' && (
                    <button
                      type="button"
                      onClick={() => setMode('months')}
                      className="rounded-md px-2 py-1 text-sm font-semibold text-slate-900 hover:bg-brand-50 hover:text-brand-800"
                    >
                      {MONTH_NAMES.format(cursor)}
                    </button>
                  )}
                  {mode !== 'years' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setYearStart(yearPageStartFor(cursor.getFullYear(), minYear, maxYear));
                        setMode('years');
                      }}
                      className="rounded-md px-2 py-1 text-sm font-semibold text-slate-900 hover:bg-brand-50 hover:text-brand-800"
                    >
                      {cursor.getFullYear()}
                    </button>
                  ) : (
                    <span className="px-2 py-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {years[0]} – {years[years.length - 1]}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!canNext}
                  onClick={handleHeaderNext}
                  aria-label="Next"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              {mode === 'days' && (
                <>
                  <div className="mb-1 grid grid-cols-7 text-center">
                    {WEEKDAYS.map((day) => (
                      <span key={day} className="py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                        {day}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5">
                    {Array.from({ length: leadingBlanks }, (_, idx) => (
                      <div key={`blank-${idx}`} className="h-9" aria-hidden />
                    ))}
                    {days.map((day) => {
                      const blocked = isDisabledDay(day.iso);
                      const selected = day.iso === value;
                      const isToday = day.iso === todayIso;
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          disabled={blocked}
                          onClick={() => pick(day.iso)}
                          aria-label={formatDate(day.iso)}
                          aria-pressed={selected}
                          className={`flex h-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors ${
                            selected
                              ? 'bg-brand-700 font-semibold text-white shadow-xs'
                              : blocked
                                ? 'cursor-not-allowed text-slate-300'
                                : isToday
                                  ? 'bg-brand-50 font-semibold text-brand-800 ring-1 ring-inset ring-brand-500 hover:bg-brand-100'
                                  : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                          }`}
                        >
                          {day.date.getDate()}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {mode === 'months' && (
                <div className="grid grid-cols-3 gap-1.5 py-1">
                  {MONTHS.map((name, idx) => {
                    const blocked = isDisabledMonth(cursor.getFullYear(), idx);
                    const isCurrent = isMonthMode
                      ? `${cursor.getFullYear()}-${String(idx + 1).padStart(2, '0')}` === value
                      : idx === cursor.getMonth();
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={blocked}
                        onClick={() => selectMonth(idx)}
                        className={`rounded-lg py-2.5 text-sm font-medium transition-colors ${
                          isCurrent
                            ? 'bg-brand-700 text-white shadow-xs'
                            : blocked
                              ? 'cursor-not-allowed text-slate-300'
                              : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === 'years' && (
                <div className="grid grid-cols-3 gap-1.5 py-1">
                  {years.map((year) => {
                    const blocked = isDisabledYear(year);
                    const isCurrent = year === cursor.getFullYear();
                    return (
                      <button
                        key={year}
                        type="button"
                        disabled={blocked}
                        onClick={() => selectYear(year)}
                        className={`rounded-lg py-2.5 text-sm font-medium tabular-nums transition-colors ${
                          isCurrent
                            ? 'bg-brand-700 text-white shadow-xs'
                            : blocked
                              ? 'cursor-not-allowed text-slate-300'
                              : 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                        }`}
                      >
                        {year}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <div className="flex gap-1.5">
                  {isMonthMode ? (
                    !isDisabledMonth(new Date().getFullYear(), new Date().getMonth()) && (
                      <button
                        type="button"
                        onClick={() => { onChange?.(thisMonthIso); setOpen(false); }}
                        className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                      >
                        This month
                      </button>
                    )
                  ) : (
                    <>
                      {!isDisabledDay(todayIso) && (
                        <button
                          type="button"
                          onClick={() => pick(todayIso)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                        >
                          Today
                        </button>
                      )}
                      {!isDisabledDay(tomorrowIso) && (
                        <button
                          type="button"
                          onClick={() => pick(tomorrowIso)}
                          className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                        >
                          Tomorrow
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {showClear && (
                    <button
                      type="button"
                      onClick={() => { onChange?.(''); setOpen(false); }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
        </>
      )}
    </FormField>
  );
}
