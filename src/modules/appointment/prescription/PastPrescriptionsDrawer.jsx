import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, History, X } from 'lucide-react';
import StatusBadge from '../../../components/ui/StatusBadge';
import Button from '../../../components/ui/Button';
import { formatDate } from '../../../utils/format';
import { rxArea } from './PrescriptionSheet';
import { hasInk, inkToDataUrl, parseStrokes } from './ink';

/**
 * Right slide-over drawer showing miniature thumbnails of a patient's completed/admitted past prescriptions.
 * Clicking a card auto-saves the current draft and displays that older prescription in-place on the main sheet.
 */
export default function PastPrescriptionsDrawer({
  open, onClose, history, template, currentAppointment, viewingPastId, onSelectPast, onBackToCurrent,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const { ratio } = rxArea(template);

  return createPortal(
    <div className="no-print fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-slate-900/35" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Past prescriptions"
        className="relative flex h-full w-full max-w-sm flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <History className="size-4 text-brand-700" aria-hidden />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Past prescriptions ({history.length})</h2>
              <p className="text-xs text-slate-500">{currentAppointment.patientName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {viewingPastId != null && (
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => { onBackToCurrent(); onClose(); }}
              className="w-full justify-center"
            >
              Back to current Rx (Token {currentAppointment.tokenNumber})
            </Button>
          )}

          {history.map((item) => (
            <HistoryCard
              key={item.appointmentId}
              item={item}
              ratio={ratio}
              active={item.appointmentId === viewingPastId}
              onClick={() => onSelectPast(item.appointmentId)}
            />
          ))}
        </div>
      </aside>
    </div>,
    document.body,
  );
}

function HistoryCard({ item, ratio, active, onClick }) {
  const thumbUrl = useMemo(() => {
    const strokes = parseStrokes(item.strokes);
    return hasInk(strokes) ? inkToDataUrl(strokes, ratio, 360) : null;
  }, [item.strokes, ratio]);

  const vitals = [
    item.weightKg != null && `${item.weightKg} kg`,
    item.temperatureF != null && `${item.temperatureF}°F`,
  ].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-stretch justify-between gap-3 rounded-xl border p-2.5 text-left transition ${
        active
          ? 'border-brand-600 bg-brand-50/60 ring-2 ring-brand-600/20'
          : 'border-slate-200 bg-white hover:border-brand-400 hover:bg-slate-50/70'
      }`}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-slate-900">{formatDate(item.appointmentDate)}</span>
            {active && <span className="rounded bg-brand-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">Viewing</span>}
          </div>
          <p className="text-xs text-slate-500">
            {item.appointmentCode} · Token {item.tokenNumber}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge domain="visit" value={item.type} />
          <StatusBadge domain="appointment" value={item.status} />
        </div>

        {(vitals || item.followUpDate) && (
          <div className="space-y-0.5 text-[11px] text-slate-500">
            {vitals && <p>Vitals: {vitals}</p>}
            {item.followUpDate && <p>Follow-up: {formatDate(item.followUpDate)}</p>}
          </div>
        )}
      </div>

      {/* Miniature Rx page preview */}
      <div className="w-20 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
        <div className="h-2.5 border-b border-brand-600 bg-slate-50 px-1 py-0.5">
          <div className="h-0.5 w-8 rounded bg-brand-600/70" />
        </div>
        <div className="relative bg-white p-1" style={{ aspectRatio: `${1 / Math.max(0.5, ratio)}` }}>
          {thumbUrl ? (
            <img src={thumbUrl} alt={`Rx from ${formatDate(item.appointmentDate)}`} className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full items-center justify-center text-[9px] text-slate-400">Follow-up</div>
          )}
        </div>
      </div>
    </button>
  );
}
