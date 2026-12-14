import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import DropdownSelect from '../ui/DropdownSelect';

export const controlClass = (error) =>
  `block w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400
   focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
    error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300 focus:border-brand-600 focus:ring-brand-100'
  }`;

const readOnlyInputClass = (readOnly) => (readOnly ? 'cursor-not-allowed !bg-slate-50 !text-slate-600 focus:ring-0' : '');

/** Label + control + hint/error. Children receive the generated id and aria attributes. */
export function FormField({ label, labelRight, error, hint, required, className = '', children }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      {label && (
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor={id} className="block text-sm font-medium text-slate-700">
            {label}
            {required && <span className="ml-0.5 text-rose-600" aria-hidden>*</span>}
          </label>
          {labelRight && <span className="text-xs text-slate-400 tabular-nums">{labelRight}</span>}
        </div>
      )}
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy, 'aria-required': required })}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-rose-600">{error}</p>}
      {!error && hint && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** trailing: a small button shown inside the input on the right (e.g. RandomPhoneButton). */
export function TextField({ label, labelRight, error, hint, required, className, trailing, ...inputProps }) {
  return (
    <FormField label={label} labelRight={labelRight} error={error} hint={hint} required={required} className={className}>
      {(aria) => (
        <div className="relative">
          <input type="text" className={`${controlClass(error)} ${readOnlyInputClass(inputProps.readOnly)} h-10 ${trailing ? 'pr-11' : ''}`} {...aria} {...inputProps} />
          {trailing}
        </div>
      )}
    </FormField>
  );
}

/** Dice inside a mobile number field: fills a random number when the family does not want to share one. */
export function RandomPhoneButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} title="Use a random number (patient does not want to share one)"
      aria-label="Generate a random mobile number"
      className="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:size-10">
      <Dices className="size-5" aria-hidden />
    </button>
  );
}

export function TextAreaField({ label, error, hint, required, className, rows = 3, ...inputProps }) {
  return (
    <FormField label={label} error={error} hint={hint} required={required} className={className}>
      {(aria) => <textarea rows={rows} className={`${controlClass(error)} ${readOnlyInputClass(inputProps.readOnly)} py-2`} {...aria} {...inputProps} />}
    </FormField>
  );
}

/**
 * Custom UI select compatible with both controlled (`value` / `onChange`) and react-hook-form (`{...register}`).
 * Options can be [{ value, label }] or grouped [{ label, options: [...] }].
 */
export function SelectField({
  label, error, hint, required, className, options = [], placeholder,
  value, defaultValue, onChange, onBlur, name, ref: forwardedRef, disabled,
  'aria-label': ariaLabel,
}) {
  const selectRef = useRef(null);
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() => (defaultValue ?? ''));
  const currentValue = isControlled ? (value ?? '') : internalValue;

  const setRefs = (el) => {
    selectRef.current = el;
    if (typeof forwardedRef === 'function') forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  };

  useLayoutEffect(() => {
    if (!isControlled && selectRef.current) {
      const domVal = selectRef.current.value ?? '';
      if (domVal !== internalValue) setInternalValue(domVal);
    }
  });

  const flatGroups = options.some((opt) => opt.options) ? options : null;
  const flatOptions = flatGroups ? [] : options;

  const handleSelect = (nextVal) => {
    if (!isControlled) setInternalValue(nextVal);
    if (selectRef.current) {
      selectRef.current.value = nextVal;
      onChange?.({ target: selectRef.current, currentTarget: selectRef.current, type: 'change' });
    } else {
      onChange?.({ target: { name, value: nextVal }, currentTarget: { name, value: nextVal }, type: 'change' });
    }
  };

  const handleBlur = () => {
    if (onBlur && selectRef.current) {
      onBlur({ target: selectRef.current, currentTarget: selectRef.current, type: 'blur' });
    }
  };

  return (
    <FormField label={label} error={error} hint={hint} required={required} className={className}>
      {(aria) => (
        <div className="relative">
          <select
            ref={setRefs}
            name={name}
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only pointer-events-none"
            {...(isControlled ? { value: value ?? '', onChange: () => {} } : { defaultValue })}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((option) => (option.options ? (
              <optgroup key={option.label} label={option.label}>
                {option.options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </optgroup>
            ) : <option key={option.value} value={option.value}>{option.label}</option>))}
          </select>
          <DropdownSelect
            id={aria.id}
            value={currentValue}
            onChange={handleSelect}
            onBlur={handleBlur}
            options={flatOptions}
            groups={flatGroups || []}
            placeholder={placeholder}
            placeholderMuted
            disabled={disabled}
            error={Boolean(error)}
            ariaLabel={ariaLabel || label}
            ariaInvalid={aria['aria-invalid']}
            ariaDescribedBy={aria['aria-describedby']}
            ariaRequired={aria['aria-required']}
          />
        </div>
      )}
    </FormField>
  );
}

/** Large tap-friendly radio buttons (e.g. Male / Female / Other); pass the register() props. */
export function SegmentedField({ label, options, error, required, readOnly = false, name, ...radioProps }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-slate-700">
        {label}{required && <span className="ml-0.5 text-rose-600" aria-hidden>*</span>}
      </legend>
      <div className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((option) => (
          <label
            key={option.value}
            onClick={(e) => { if (readOnly) e.preventDefault(); }}
            className={readOnly ? 'cursor-not-allowed' : 'cursor-pointer'}
          >
            <input
              type="radio"
              value={option.value}
              name={name}
              tabIndex={readOnly ? -1 : undefined}
              className="peer sr-only"
              {...radioProps}
            />
            <span className={`flex h-10 items-center justify-center rounded-lg border text-sm font-medium text-slate-700 transition-colors
              peer-checked:border-brand-700 peer-checked:bg-brand-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 peer-focus-visible:ring-offset-2
              ${readOnly ? 'bg-slate-50 text-slate-500 peer-checked:opacity-85' : 'hover:bg-slate-50'}
              ${error ? 'border-rose-400' : 'border-slate-300'}`}>
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </fieldset>
  );
}

/**
 * Select whose options come from the server. It is only mounted (and registered with the form)
 * once options have loaded, so a pre-filled value such as the current doctor is applied correctly.
 */
export function LookupSelect({ loading, label, required, ...props }) {
  if (loading) {
    return (
      <FormField label={label} required={required}>
        {(aria) => (
          <DropdownSelect
            id={aria.id}
            disabled
            placeholder="Loading…"
            placeholderMuted
            ariaLabel={label}
          />
        )}
      </FormField>
    );
  }
  return <SelectField label={label} required={required} {...props} />;
}

export function CheckboxField({ label, hint, className = '', ...inputProps }) {
  const id = useId();
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <input id={id} type="checkbox" className="mt-0.5 size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600" {...inputProps} />
      <label htmlFor={id} className="text-sm text-slate-700">
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </label>
    </div>
  );
}

/** Responsive form grid: one column on phones, two (or three) on larger screens. */
export function FormGrid({ columns = 2, children }) {
  const grid = columns === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2';
  return <div className={`grid grid-cols-1 gap-4 ${grid}`}>{children}</div>;
}

export function FormSection({ title, description, children }) {
  return (
    <fieldset className="border-b border-slate-100 pb-6 last:border-0 last:pb-0">
      <legend className="mb-1 text-sm font-semibold text-slate-900">{title}</legend>
      {description && <p className="mb-4 text-sm text-slate-500">{description}</p>}
      <div className={description ? '' : 'mt-3'}>{children}</div>
    </fieldset>
  );
}
