import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Compact table text cell that truncates past `maxChars` and reveals the full text
 * in a viewport-clamped portal tooltip on hover, focus, or tap without triggering row click.
 */
export default function ShortTextCell({ text, maxChars = 14 }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open || !triggerRef.current) return undefined;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(288, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const showAbove = rect.top > 120;
      setPos({
        left,
        width,
        top: showAbove ? rect.top - 6 : rect.bottom + 6,
        above: showAbove,
      });
    };
    const onOutside = (event) => {
      if (!triggerRef.current?.contains(event.target)) setOpen(false);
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
  }, [open]);

  if (!text) return '—';
  if (text.length <= maxChars) return <span className="whitespace-nowrap">{text}</span>;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((v) => !v);
        }}
        onPointerEnter={(event) => { if (event.pointerType !== 'touch') setOpen(true); }}
        onPointerLeave={(event) => { if (event.pointerType !== 'touch') setOpen(false); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        className="cursor-help text-left whitespace-nowrap underline decoration-slate-300 decoration-dotted underline-offset-4 hover:text-brand-700 hover:decoration-brand-500 focus:outline-none focus-visible:text-brand-700"
      >
        {`${text.slice(0, maxChars).trimEnd()}...`}
      </button>
      {open && pos && createPortal(
        <div
          id={id}
          role="tooltip"
          style={{
            left: `${pos.left}px`,
            top: `${pos.top}px`,
            maxWidth: `${pos.width}px`,
            transform: pos.above ? 'translateY(-100%)' : 'none',
          }}
          className="pointer-events-none fixed z-50 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-relaxed break-words whitespace-normal text-white shadow-lg"
        >
          {text}
        </div>,
        document.body,
      )}
    </>
  );
}
