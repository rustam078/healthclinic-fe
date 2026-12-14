import { CalendarDays, ChevronDown, MoveRight } from 'lucide-react';
import { usePopover } from '../../components/ui/usePopover';
import DateField from '../../components/form/DateField';
import { isoDate, monthRange } from '../../utils/format';
import { PERIODS, periodLabel, rangeText } from './dashboardPeriod';

/**
 * Period selector button opening a popover with quick ranges, a particular month, and a custom date range.
 * Uses themed DateField pickers with no native browser date/month popups.
 */
export default function PeriodPicker({ filters, setFilters, range }) {
  const { open, setOpen, ref } = usePopover();
  const choose = (changes) => {
    setFilters(changes);
    setOpen(false);
  };
  return (
    <div ref={ref} className="relative w-full sm:w-72">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-10 w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-left text-sm shadow-sm hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:h-11"
      >
        <CalendarDays className="size-4 shrink-0 text-brand-700" aria-hidden />
        <span className="shrink-0 font-medium text-slate-900">{periodLabel(filters.period, range)}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{rangeText(range)}</span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && <PeriodPanel filters={filters} range={range} setFilters={setFilters} choose={choose} close={() => setOpen(false)} />}
    </div>
  );
}

function PeriodPanel({ filters, range, setFilters, choose, close }) {
  const today = isoDate();
  const applyCustom = (changes) => {
    const nextFrom = changes.from ?? range.from;
    let nextTo = changes.to ?? range.to;
    if (nextFrom && nextTo && nextFrom > nextTo) {
      nextTo = nextFrom;
    }
    setFilters({ period: 'custom', from: nextFrom, to: nextTo });
  };

  return (
    <div
      role="dialog"
      aria-label="Choose period"
      className="absolute top-full left-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:left-auto sm:right-0"
    >
      <Section title="Quick ranges">
        <div className="grid grid-cols-2 gap-1.5">
          {PERIODS.map((period) => (
            <button
              key={period.id}
              type="button"
              aria-pressed={filters.period === period.id}
              onClick={() => choose({ period: period.id, from: '', to: '' })}
              className={`h-9 rounded-lg border px-2 text-xs font-medium transition-colors pointer-coarse:h-11 ${
                filters.period === period.id
                  ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                  : 'border-slate-200 text-slate-700 hover:border-brand-500 hover:bg-brand-50'
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Particular month" divided>
        <DateField
          granularity="month"
          ariaLabel="Month"
          min="2020-01"
          max={today}
          value={filters.period === 'custom' && range.from ? range.from.slice(0, 7) : ''}
          placeholder="Select month"
          onChange={(ym) => ym && choose({ period: 'custom', ...monthRange(new Date(`${ym}-01T00:00`)) })}
        />
      </Section>

      <Section title="Custom date range" divided>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <DateField
            size="sm"
            ariaLabel="Start date"
            min="2020-01-01"
            max={range.to && range.to < today ? range.to : today}
            allowClear={false}
            value={range.from}
            onChange={(val) => val && applyCustom({ from: val })}
          />
          <MoveRight className="size-4 text-slate-400" aria-hidden />
          <DateField
            size="sm"
            ariaLabel="End date"
            min={range.from || '2020-01-01'}
            max={today}
            allowClear={false}
            value={range.to}
            onChange={(val) => val && applyCustom({ to: val })}
          />
        </div>
        <div className="mt-2.5 flex justify-end">
          <button type="button" onClick={close} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200">
            Done
          </button>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, divided, children }) {
  return (
    <section className={divided ? 'border-t border-slate-100 pt-3' : ''}>
      <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h3>
      {children}
    </section>
  );
}
