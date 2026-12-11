import { CalendarDays, ChevronDown, X } from 'lucide-react';
import { usePopover } from '../ui/usePopover';
import { addDays, formatDate, isoDate, monthRange } from '../../utils/format';

const controlClass = 'h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-700 '
  + 'focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none';

function weekRange(day = new Date()) {
  const offset = (day.getDay() + 6) % 7;
  const monday = addDays(-offset, day);
  return { from: isoDate(monday), to: isoDate(addDays(6, monday)) };
}

function lastMonthRange() {
  const today = new Date();
  return monthRange(new Date(today.getFullYear(), today.getMonth() - 1, 1));
}

export const DATE_PRESETS = {
  today: { id: 'today', label: 'Today', range: () => ({ from: isoDate(), to: isoDate() }) },
  tomorrow: { id: 'tomorrow', label: 'Tomorrow', range: () => ({ from: isoDate(addDays(1)), to: isoDate(addDays(1)) }) },
  yesterday: { id: 'yesterday', label: 'Yesterday', range: () => ({ from: isoDate(addDays(-1)), to: isoDate(addDays(-1)) }) },
  upcoming: { id: 'upcoming', label: 'Upcoming', range: () => ({ from: isoDate(addDays(1)), to: '' }) },
  thisWeek: { id: 'week', label: 'This week', range: () => weekRange() },
  lastWeek: { id: 'lastWeek', label: 'Last week', range: () => weekRange(addDays(-7)) },
  thisMonth: { id: 'month', label: 'This month', range: () => monthRange() },
  lastMonth: { id: 'lastMonth', label: 'Last month', range: lastMonthRange },
  all: { id: 'all', label: 'All dates', range: () => ({ from: '', to: '' }) },
};

export const QUEUE_DATE_PRESETS = [
  DATE_PRESETS.today,
  DATE_PRESETS.tomorrow,
  DATE_PRESETS.upcoming,
  DATE_PRESETS.thisWeek,
  DATE_PRESETS.thisMonth,
  DATE_PRESETS.all,
];

export const REVENUE_DATE_PRESETS = [
  DATE_PRESETS.today,
  DATE_PRESETS.yesterday,
  DATE_PRESETS.thisWeek,
  DATE_PRESETS.thisMonth,
  DATE_PRESETS.lastMonth,
  DATE_PRESETS.all,
];

export const LIST_DATE_PRESETS = [
  DATE_PRESETS.all,
  DATE_PRESETS.today,
  DATE_PRESETS.yesterday,
  DATE_PRESETS.thisWeek,
  DATE_PRESETS.thisMonth,
  DATE_PRESETS.lastMonth,
];

export const REPORT_DATE_PRESETS = [
  DATE_PRESETS.today,
  DATE_PRESETS.yesterday,
  DATE_PRESETS.thisWeek,
  DATE_PRESETS.lastWeek,
  DATE_PRESETS.thisMonth,
  DATE_PRESETS.lastMonth,
];

function formatRangeText(from, to, activePreset) {
  if (activePreset) return activePreset.label;
  if (from && to) return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  if (to) return `Until ${formatDate(to)}`;
  return 'All dates';
}

/**
 * Combined quick-preset and custom date range dropdown filter.
 * Replaces inline preset tabs + separate From/To inputs to save toolbar space across modules.
 */
export function DateFilter({
  label = 'Date',
  from = '',
  to = '',
  onChange,
  presets = LIST_DATE_PRESETS,
  align = 'right',
  className = '',
}) {
  const { open, setOpen, ref } = usePopover();

  const activePreset = presets.find((preset) => {
    const range = preset.range();
    return range.from === (from || '') && range.to === (to || '');
  });

  const displayText = formatRangeText(from, to, activePreset);
  const canClear = presets.some((preset) => preset.id === 'all') && Boolean(from || to);

  const choose = (range) => {
    onChange(range);
    setOpen(false);
  };

  const handleFrom = (value) => {
    if (value && to && value > to) {
      onChange({ from: value, to: value });
    } else {
      onChange({ from: value });
    }
  };

  const handleTo = (value) => {
    if (value && from && value < from) {
      onChange({ from: value, to: value });
    } else {
      onChange({ to: value });
    }
  };

  const popoverAlign = align === 'left' ? 'left-0' : 'left-0 sm:left-auto sm:right-0';

  return (
    <div ref={ref} className={`relative flex min-w-[9.5rem] flex-1 flex-col gap-1 sm:min-w-0 sm:flex-none ${className}`}>
      {label && <span className="text-xs font-medium text-slate-500">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={displayText}
        className={`${controlClass} flex w-full min-w-0 items-center gap-2 text-left hover:border-slate-400 sm:min-w-[10.5rem] sm:max-w-[14.5rem]`}
      >
        <CalendarDays className="size-4 shrink-0 text-brand-700" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{displayText}</span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Filter by date"
          className={`absolute top-full z-30 mt-1.5 w-[min(20.5rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg ${popoverAlign}`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Quick select</span>
            {canClear && (
              <button
                type="button"
                onClick={() => choose({ from: '', to: '' })}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="size-3" aria-hidden />
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {presets.map((preset) => {
              const selected = activePreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => choose(preset.range())}
                  className={`h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-brand-500 hover:bg-brand-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-slate-100 pt-3">
            <span className="mb-2 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Custom range</span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">From</span>
                <input
                  type="date"
                  value={from || ''}
                  max={to || undefined}
                  onChange={(event) => handleFrom(event.target.value)}
                  className={`${controlClass} h-9 w-full min-w-0 px-2 text-xs`}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">To</span>
                <input
                  type="date"
                  value={to || ''}
                  min={from || undefined}
                  onChange={(event) => handleTo(event.target.value)}
                  className={`${controlClass} h-9 w-full min-w-0 px-2 text-xs`}
                />
              </label>
            </div>
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
