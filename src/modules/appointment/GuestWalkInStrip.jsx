import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, ChevronLeft, ChevronRight, Clock, LogIn, MessageSquareText, UserPlus,
} from 'lucide-react';
import { walkInsApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useLiveList } from '../../hooks/useLiveList';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/ui/Button';
import { TONE_CLASSES } from '../../utils/status';
import { isoDate } from '../../utils/format';
import { formatWalkInResponse, useNow } from './walkInUtils';
import { useWalkInActions } from './useWalkInActions';

function isVisibleInQueue(row, now, isDoctor) {
  if (row.status === 'CHECKED_IN') return true;
  if (!isDoctor) return false;
  return row.status === 'ACCEPTED' && Boolean(row.expectedAt) && now >= new Date(row.expectedAt).getTime();
}

/**
 * Compact single-row slider at the top of today's Queue:
 * - Before check-in, when wait time completes, ONLY Admin/Doctor sees the guest here with a Check-in button.
 * - Once checked in (or Immediate auto check-in), Staff also sees the guest here so they can send them inside,
 *   while Doctor sees the Message icon + Done (checkout) button.
 */
export default function GuestWalkInStrip() {
  const { canDo } = useAuth();
  const isDoctor = canDo('WALK_IN_RESPOND');
  const toast = useToast();
  const today = isoDate();
  const query = useList(walkInsApi, { from: today, to: today, size: 100 }, useLiveList());
  const allRows = query.data?.content || [];
  const hasTimed = allRows.some((row) => row.status === 'ACCEPTED' && row.expectedAt);
  const now = useNow(hasTimed);
  const visibleRows = allRows.filter((row) => isVisibleInQueue(row, now, isDoctor));
  const [index, setIndex] = useState(0);
  const actions = useWalkInActions();
  const alertedRef = useRef(new Set());

  useEffect(() => {
    visibleRows.forEach((row) => {
      const key = `${row.id}:${row.status}:${row.expectedAt || ''}`;
      if (alertedRef.current.has(key)) return;
      if (isDoctor && row.status === 'ACCEPTED' && row.expectedAt) {
        alertedRef.current.add(key);
        toast.success(`Walk-in guest ${row.guestName} wait time reached — ready for check-in`);
      } else if (!isDoctor && row.status === 'CHECKED_IN') {
        alertedRef.current.add(key);
        toast.success(`Walk-in guest ${row.guestName} checked in — send inside`);
      }
    });
  }, [visibleRows, isDoctor, toast]);

  if (visibleRows.length === 0) return null;

  const safeIndex = Math.min(index, visibleRows.length - 1);
  const current = visibleRows[safeIndex];
  const response = formatWalkInResponse(current, now);
  const details = [current.purpose, current.doctorNote && `Note: ${current.doctorNote}`].filter(Boolean).join(' · ');
  const checkedIn = current.status === 'CHECKED_IN';

  return (
    <section
      aria-label="Guest walk-in visits"
      className="flex flex-col gap-2 rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
          <UserPlus className="size-3" aria-hidden />
          {checkedIn ? 'Guest checked in' : 'Guest due'}
        </span>
        {current.patientId ? (
          <Link to={`/patients/${current.patientId}`} className="truncate font-semibold text-slate-900 hover:text-brand-700 hover:underline">
            {current.guestName}
          </Link>
        ) : (
          <span className="truncate font-semibold text-slate-900">{current.guestName}</span>
        )}
        {response && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[response.tone]}`}>
            <Clock className="size-3" aria-hidden />
            {response.label}
          </span>
        )}
        {!isDoctor && checkedIn && (
          <span className="text-xs font-medium text-emerald-800">Send visitor inside</span>
        )}
        {details && <span className="truncate text-xs text-slate-600">{details}</span>}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
        {visibleRows.length > 1 && (
          <div className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-1 py-0.5">
            <button
              type="button"
              onClick={() => setIndex((safeIndex - 1 + visibleRows.length) % visibleRows.length)}
              aria-label="Previous guest"
              className="inline-flex size-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="px-1 text-xs font-medium text-slate-700 tabular-nums">
              {safeIndex + 1} / {visibleRows.length}
            </span>
            <button
              type="button"
              onClick={() => setIndex((safeIndex + 1) % visibleRows.length)}
              aria-label="Next guest"
              className="inline-flex size-7 items-center justify-center rounded text-slate-600 hover:bg-slate-100"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
        {actions.canCheckIn(current) && (
          <Button size="sm" icon={LogIn} disabled={actions.updating} onClick={() => actions.checkIn(current)}>
            Check-in
          </Button>
        )}
        {actions.canNote(current) && (
          <Button
            size="icon"
            variant={current.doctorNote ? 'secondary' : 'ghost'}
            icon={MessageSquareText}
            onClick={() => actions.openNote(current)}
            className={current.doctorNote ? 'text-brand-700 ring-brand-200' : 'text-slate-600'}
            aria-label={current.doctorNote ? `Edit message for ${current.guestName}` : `Add message for ${current.guestName}`}
            title={current.doctorNote ? 'Edit note' : 'Add note'}
          />
        )}
        {actions.canComplete(current) && (
          <Button size="sm" icon={CheckCircle2} disabled={actions.updating} onClick={() => actions.markDone(current)}>
            Done
          </Button>
        )}
      </div>
      {actions.dialogs}
    </section>
  );
}
