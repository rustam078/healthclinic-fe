import { useId } from 'react';
import DropdownSelect from '../ui/DropdownSelect';

export {
  DATE_PRESETS,
  DateFilter,
  LIST_DATE_PRESETS,
  QUEUE_DATE_PRESETS,
  REPORT_DATE_PRESETS,
  REVENUE_DATE_PRESETS,
} from './DateFilter';

/** Compact labelled custom dropdown used in list toolbars. */
export function FilterSelect({ label, value, onChange, options, allLabel = 'All', className = '' }) {
  const id = useId();
  return (
    <div className={`flex min-w-[7.5rem] flex-1 flex-col gap-1 sm:min-w-0 sm:flex-none ${className}`}>
      <label htmlFor={id} className="text-xs font-medium text-slate-500">{label}</label>
      <DropdownSelect
        id={id}
        value={value || ''}
        onChange={onChange}
        options={options}
        placeholder={allLabel}
        ariaLabel={label}
        triggerClassName="h-10 sm:min-w-[6.75rem]"
      />
    </div>
  );
}

/** Wraps filters; they wrap onto new lines on small screens. */
export function FilterBar({ children }) {
  return <div className="flex flex-wrap items-end gap-3">{children}</div>;
}
