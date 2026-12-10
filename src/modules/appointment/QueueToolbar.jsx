import SearchBar from '../../components/data/SearchBar';
import { DateRange } from '../../components/data/Filters';
import { addDays, isoDate } from '../../utils/format';

const today = () => ({ from: isoDate(), to: isoDate() });

export const QUEUE_DATE_PRESETS = [
  { id: 'today', label: 'Today', range: today },
  { id: 'upcoming', label: 'Upcoming', range: () => ({ from: isoDate(addDays(1)), to: '' }) },
  { id: 'all', label: 'All dates', range: () => ({ from: '', to: '' }) },
];

/**
 * Shared responsive toolbar for Queue and Walk-ins:
 * - Phone (< sm): stacked full-width Search, 3-way date presets, selects, and 2-col dates.
 * - iPad (md / lg): Row 1 = Search (left) + Date presets (right); Row 2 = Status/Visit/From/To.
 * - Desktop (xl+): Search on left, all presets + filters + dates aligned in one single row on right.
 */
export default function QueueToolbar({ filters, setFilters, searchPlaceholder, children }) {
  const active = QUEUE_DATE_PRESETS.find((preset) => {
    const range = preset.range();
    return range.from === filters.from && range.to === filters.to;
  })?.id;

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:gap-2.5">
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between xl:contents">
        <SearchBar
          value={filters.search}
          onChange={(search) => setFilters({ search })}
          placeholder={searchPlaceholder}
          className="md:max-w-sm md:flex-1 xl:order-1 xl:w-44 xl:max-w-52 xl:flex-none"
        />
        <div
          className="grid h-10 w-full shrink-0 grid-cols-3 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 md:inline-grid md:w-auto xl:order-2 xl:ml-auto"
          role="group"
          aria-label="Date presets"
        >
          {QUEUE_DATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active === preset.id}
              onClick={() => setFilters(preset.range())}
              className={`h-8 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors sm:text-sm ${
                active === preset.id
                  ? 'bg-brand-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 xl:order-3 xl:flex-nowrap">
        {children}
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </div>
    </div>
  );
}
