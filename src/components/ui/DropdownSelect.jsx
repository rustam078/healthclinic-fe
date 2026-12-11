import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Custom styled UI dropdown menu (replaces native browser <select> popups across filters and forms).
 * Supports flat options ([{ value, label }]) or grouped options ([{ label, options }]),
 * renders in a viewport-clamped portal, and handles keyboard Escape / outside-click closing.
 */
export default function DropdownSelect({
  id,
  value = '',
  onChange,
  onBlur,
  options = [],
  groups = [],
  placeholder,
  placeholderMuted = false,
  disabled = false,
  error = false,
  className = '',
  triggerClassName = 'h-10',
  menuAlign = 'left',
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  ariaRequired,
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const normalizedGroups = useMemo(() => {
    const base = groups.length > 0 ? groups : (options.length > 0 ? [{ label: '', options }] : []);
    if (placeholder === undefined) return base;
    return [{ label: '', options: [{ value: '', label: placeholder, isPlaceholder: true }] }, ...base];
  }, [groups, options, placeholder]);

  const flatOptions = useMemo(
    () => normalizedGroups.flatMap((group) => group.options),
    [normalizedGroups],
  );

  const currentValue = value == null ? '' : String(value);
  const selected = flatOptions.find((opt) => String(opt.value) === currentValue);
  const displayLabel = selected ? selected.label : (placeholder ?? '');
  const isMuted = placeholderMuted && (!selected || selected.isPlaceholder || currentValue === '');

  useEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 168), window.innerWidth - 16);
      const preferredLeft = menuAlign === 'right' ? rect.right - width : rect.left;
      const left = Math.max(8, Math.min(preferredLeft, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom;
      const above = spaceBelow < 240 && rect.top > spaceBelow;
      setPos({ left, width, top: above ? rect.top - 6 : rect.bottom + 6, above });
    };
    const onOutside = (event) => {
      if (!triggerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false);
        onBlur?.();
      }
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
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
  }, [open, menuAlign, onBlur]);

  const choose = (nextVal) => {
    setOpen(false);
    onChange?.(String(nextVal));
    onBlur?.();
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-required={ariaRequired}
        className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border bg-white px-2.5 text-left text-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
          error || ariaInvalid
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
            : open
              ? 'border-brand-600 ring-2 ring-brand-100'
              : 'border-slate-300 hover:border-slate-400 focus:border-brand-600 focus:ring-brand-100'
        } ${triggerClassName} ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${isMuted ? 'text-slate-400' : 'text-slate-800'}`}>
          {displayLabel}
        </span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && pos && createPortal(
        <div
          ref={panelRef}
          role="listbox"
          aria-label={ariaLabel || 'Options'}
          style={{
            left: `${pos.left}px`,
            top: `${pos.top}px`,
            width: `${pos.width}px`,
            transform: pos.above ? 'translateY(-100%)' : 'none',
          }}
          className="fixed z-[70] max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          {normalizedGroups.map((group, groupIndex) => (
            <div key={group.label || `group-${groupIndex}`} className="mb-1 last:mb-0">
              {group.label && (
                <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  {group.label}
                </p>
              )}
              {group.options.map((option) => {
                const optionValue = String(option.value);
                const isSelected = optionValue === currentValue;
                return (
                  <button
                    key={`${optionValue}-${option.label}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => choose(optionValue)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-brand-50 font-medium text-brand-800'
                        : option.isPlaceholder
                          ? 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {isSelected && <Check className="size-4 shrink-0 text-brand-700" aria-hidden />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
