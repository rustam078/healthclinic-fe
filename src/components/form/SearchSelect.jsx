import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { FormField, controlClass } from './Fields';

/**
 * Searchable single-select dropdown (supports flat `options` or grouped `groups`: [{ label, options }]).
 * Renders its menu in a viewport-clamped portal so it works cleanly inside cards/modals on any device.
 */
export default function SearchSelect({
  label, value, onChange, error, hint, required, disabled = false, loading = false, searchable = true,
  placeholder = 'Select…', searchPlaceholder = 'Search…', groups = [], options = [], className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);

  const normalizedGroups = useMemo(() => {
    if (groups.length > 0) return groups;
    return options.length > 0 ? [{ label: '', options }] : [];
  }, [groups, options]);

  const flatOptions = useMemo(
    () => normalizedGroups.flatMap((group) => group.options.map((opt) => ({ ...opt, groupLabel: group.label }))),
    [normalizedGroups],
  );
  const selected = flatOptions.find((opt) => String(opt.value) === String(value));

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedGroups;
    return normalizedGroups
      .map((group) => {
        const groupMatches = group.label.toLowerCase().includes(q);
        const matched = groupMatches
          ? group.options
          : group.options.filter((opt) =>
            `${opt.label} ${opt.sublabel || ''} ${opt.searchText || ''}`.toLowerCase().includes(q));
        return { ...group, options: matched };
      })
      .filter((group) => group.options.length > 0);
  }, [normalizedGroups, query]);

  useEffect(() => {
    if (!open) return undefined;
    setQuery('');
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom;
      const above = spaceBelow < 280 && rect.top > spaceBelow;
      setPos({ left, width, top: above ? rect.top - 6 : rect.bottom + 6, above });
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
    requestAnimationFrame(() => searchRef.current?.focus());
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
  }, [open]);

  const choose = (nextValue) => {
    onChange?.(String(nextValue));
    setOpen(false);
  };

  return (
    <FormField label={label} error={error} hint={hint} required={required} className={className}>
      {(aria) => (
        <>
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled || loading}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="listbox"
            className={`${controlClass(error)} flex h-10 items-center justify-between gap-2 text-left`}
            {...aria}
          >
            <span className={selected ? 'truncate text-slate-900' : 'truncate text-slate-400'}>
              {loading ? 'Loading…' : selected ? (selected.displayLabel || selected.label) : placeholder}
            </span>
            <ChevronDown className="size-4 shrink-0 text-slate-400" aria-hidden />
          </button>

          {open && pos && createPortal(
            <div
              ref={panelRef}
              style={{
                left: `${pos.left}px`,
                top: `${pos.top}px`,
                width: `${pos.width}px`,
                transform: pos.above ? 'translateY(-100%)' : 'none',
              }}
              className="fixed z-[70] flex max-h-72 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
            >
              {searchable && (
                <div className="relative border-b border-slate-100 p-2">
                  <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-8 pl-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-4 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div role="listbox" className="overflow-y-auto p-1.5">
                {filteredGroups.length === 0 ? (
                  <p className="px-3 py-4 text-center text-sm text-slate-500">No matching options</p>
                ) : (
                  filteredGroups.map((group) => (
                    <div key={group.label || '_default'} className="mb-1 last:mb-0">
                      {group.label && (
                        <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                          {group.label}
                        </p>
                      )}
                      {group.options.map((opt) => {
                        const isSelected = String(opt.value) === String(value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => choose(opt.value)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                              isSelected ? 'bg-brand-50 font-medium text-brand-900' : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{opt.label}</span>
                              {opt.sublabel && <span className="block truncate text-xs text-slate-500">{opt.sublabel}</span>}
                            </span>
                            {opt.badge && (
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${opt.badgeClass || 'bg-slate-100 text-slate-700'}`}>
                                {opt.badge}
                              </span>
                            )}
                            {isSelected && <Check className="size-4 shrink-0 text-brand-700" aria-hidden />}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>,
            document.body,
          )}
        </>
      )}
    </FormField>
  );
}
