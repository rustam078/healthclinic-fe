import SearchBar from '../../components/data/SearchBar';
import { DateFilter, QUEUE_DATE_PRESETS } from '../../components/data/DateFilter';
import { maxBookingDate } from './bookingSchema';
import { isoDate } from '../../utils/format';

export { QUEUE_DATE_PRESETS };

/**
 * Shared responsive toolbar with Search on the left and selects + combined Date dropdown on the right.
 * Appointment / walk-in queues allow selecting future dates up to the booking window (2 calendar months).
 */
export default function QueueToolbar({ filters, setFilters, searchPlaceholder, presets = QUEUE_DATE_PRESETS, max, children }) {
  const effectiveMax = max ?? (presets === QUEUE_DATE_PRESETS ? maxBookingDate() : isoDate());
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <SearchBar
        value={filters.search}
        onChange={(search) => setFilters({ search })}
        placeholder={searchPlaceholder}
        className="md:max-w-sm lg:w-56 xl:w-64"
      />
      <div className="flex flex-wrap items-end gap-2 sm:gap-2.5 lg:flex-nowrap lg:justify-end">
        {children}
        <DateFilter from={filters.from} to={filters.to} max={effectiveMax} onChange={setFilters} presets={presets} align="right" />
      </div>
    </div>
  );
}
