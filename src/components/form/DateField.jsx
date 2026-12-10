import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { FormField, controlClass } from './Fields';
import { addDays, formatDate, isoDate } from '../../utils/format';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_FORMAT = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

function parseIso(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function buildCalendarDays(month) {
  const first = monthStart(month);
  const startOffset = first.getDay();
  const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - startOffset);
  return Array.from({ length: 42 }, (_, idx) => {
    const day = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + idx);
    return {
      date: day,
      iso: isoDate(day),
      inMonth: day.getMonth() === month.getMonth(),
    };
  });
}

/**
 * Theme-styled calendar date picker (teal brand palette, viewport-safe popover across mobile/tablet/desktop).
 * Replaces native browser <input type="date"> popups while reading/writing standard YYYY-MM-DD strings.
 */
export default function DateField({
  label, value, onChange, error, hint, required, min, max, disabled = false, placeholder = 'Select date', size = 'md', className = '',
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [cursor, setCursor] = useState(() => monthStart(parseIso(value) || parseIso(min) || new Date()));
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const todayIso = isoDate();
  const tomorrowIso = isoDate(addDays(1));

  useEffect(() => {
    if (!open) return undefined;
    setCursor(monthStart(parseIso(value) || parseIso(min) || new Date()));

    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(296, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom;
      const above = spaceBelow < 330 && rect.top > spaceBelow;
      setPos({
        left,
        width,
        top: above ? rect.top - 6 : rect.bottom + 6,
        above,
      });
    };

    const onOutside = (event) => {
      if (!triggerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, value, min]);

  const isDisabledDay = (iso) => Boolean((min && iso < min) || (max && iso > max));
  const minMonth = min ? monthStart(parseIso(min)) : null;
  const maxMonth = max ? monthStart(parseIso(max)) : null;
  const prevMonth = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
  const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  const canPrev = !minMonth || prevMonth >= minMonth;
  const canNext = !maxMonth || nextMonth <= maxMonth;
  const days = buildCalendarDays(cursor);

  const pick = (iso) => {
    if (isDisabledDay(iso)) return;
    onChange?.(iso);
    setOpen(false);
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
            className={`${controlClass(error)} flex ${size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10'} items-center justify-between gap-2 text-left`}
            {...aria}
          >
            <span className={value ? 'truncate text-slate-900' : 'truncate text-slate-400'}>
              {value ? formatDate(value) : placeholder}
            </span>
            <Calendar className="size-4 shrink-0 text-slate-400" aria-hidden />
          </button>

          {open && pos && createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label={label || 'Choose date'}
              style={{
                left: `${pos.left}px`,
                top: `${pos.top}px`,
                width: `${pos.width}px`,
                transform: pos.above ? 'translateY(-100%)' : 'none',
              }}
              className="fixed z-[70] rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => canPrev && setCursor(prevMonth)}
                  aria-label="Previous month"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-sm font-semibold text-slate-900">
                  {MONTH_FORMAT.format(cursor)}
                </span>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => canNext && setCursor(nextMonth)}
                  aria-label="Next month"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 text-center">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="py-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                    {day}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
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
                              : day.inMonth
                                ? 'text-slate-700 hover:bg-brand-50 hover:text-brand-800'
                                : 'text-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      {day.date.getDate()}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={isDisabledDay(todayIso)}
                    onClick={() => pick(todayIso)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    disabled={isDisabledDay(tomorrowIso)}
                    onClick={() => pick(tomorrowIso)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Tomorrow
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {!required && value && (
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
