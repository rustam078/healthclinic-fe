import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, Clock, LogIn, MessageSquareReply, MessageSquareText, UserPlus, X,
} from 'lucide-react';
import { walkInsApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useFilters } from '../../hooks/useFilters';
import { useLiveList } from '../../hooks/useLiveList';
import { useAuth } from '../../context/AuthContext';
import ResourceList from '../../components/data/ResourceList';
import { FilterSelect } from '../../components/data/Filters';
import { EmptyState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import { TONE_CLASSES, statusOptions } from '../../utils/status';
import { formatDate, formatTime, isoDate } from '../../utils/format';
import { formatVisitDuration, formatWalkInResponse, useNow } from './walkInUtils';
import { useWalkInActions } from './useWalkInActions';
import QueueToolbar from './QueueToolbar';

const today = () => ({ from: isoDate(), to: isoDate() });

/** Full Walk-ins tab: single-row filter bar on desktop, fixed-height rows, horizontal actions & hover tooltip for purpose. */
export default function WalkInList({ onNewGuest }) {
  const { can, canDo } = useAuth();
  const canCreateGuest = can('APPOINTMENT', 'WRITE') && canDo('WALK_IN_CREATE');
  const [filters, setFilters] = useFilters({ search: '', status: '', ...today() });
  const query = useList(walkInsApi, filters, useLiveList());
  const rows = query.data?.content || [];
  const hasTimed = rows.some((row) => row.expectedAt && (row.status === 'ACCEPTED' || row.status === 'DEFERRED'));
  const now = useNow(hasTimed);
  const actions = useWalkInActions();
  const isToday = filters.from === isoDate() && filters.to === isoDate();

  const columns = [
    {
      key: 'guest',
      header: 'Guest',
      primary: true,
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="min-w-0 leading-tight">
          {row.patientId ? (
            <Link to={`/patients/${row.patientId}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
              {row.guestName}
            </Link>
          ) : (
            <span className="font-medium text-slate-900">{row.guestName}</span>
          )}
          <p className="text-xs text-slate-500">
            {[row.requestCode, row.patientCode].filter(Boolean).join(' · ')}
          </p>
        </div>
      ),
    },
    { key: 'guestPhone', header: 'Mobile', className: 'hidden whitespace-nowrap xl:table-cell' },
    {
      key: 'purpose',
      header: 'Purpose',
      className: 'whitespace-nowrap',
      render: (row) => <PurposeCell purpose={row.purpose} />,
    },
    {
      key: 'visitDate',
      header: 'Visit date',
      className: 'whitespace-nowrap',
      render: (row) => formatDate(row.visitDate),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => <StatusBadge domain="walkIn" value={row.status} />,
    },
    {
      key: 'response',
      header: 'Response',
      className: 'whitespace-nowrap',
      render: (row) => {
        const res = formatWalkInResponse(row, now);
        return res ? (
          <span
            title={row.doctorNote ? `Note: ${row.doctorNote}` : undefined}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${TONE_CLASSES[res.tone]}`}
          >
            <Clock className="size-3 shrink-0" aria-hidden />
            {res.label}
          </span>
        ) : '—';
      },
    },
    {
      key: 'checkedInAt',
      header: 'Check-in',
      className: 'whitespace-nowrap tabular-nums',
      render: (row) => (row.checkedInAt ? formatTime(row.checkedInAt) : '—'),
    },
    {
      key: 'completedAt',
      header: 'Checkout',
      className: 'whitespace-nowrap tabular-nums',
      render: (row) => (row.completedAt ? formatTime(row.completedAt) : '—'),
    },
    {
      key: 'duration',
      header: 'Talk time',
      className: 'whitespace-nowrap',
      render: (row) => {
        const visit = row.status === 'COMPLETED' ? formatVisitDuration(row.checkedInAt, row.completedAt) : null;
        return visit ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-emerald-800 ring-1 ring-inset ring-emerald-200 tabular-nums">
            <Clock className="size-3 shrink-0" aria-hidden />
            {visit.duration}
          </span>
        ) : '—';
      },
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right whitespace-nowrap',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1">
          {actions.canRespond(row) && (
            <Button size="sm" icon={MessageSquareReply} onClick={() => actions.openRespond(row)}>
              {row.status === 'PENDING' ? 'Respond' : 'Update'}
            </Button>
          )}
          {actions.canCheckIn(row) && (
            <Button size="sm" icon={LogIn} disabled={actions.updating} onClick={() => actions.checkIn(row)}>
              Check-in
            </Button>
          )}
          {actions.canNote(row) && (
            <Button
              size="icon"
              variant={row.doctorNote ? 'secondary' : 'ghost'}
              icon={MessageSquareText}
              onClick={() => actions.openNote(row)}
              className={row.doctorNote ? 'text-brand-700 ring-brand-200' : 'text-slate-600'}
              aria-label={row.status === 'COMPLETED' ? `View message for ${row.guestName}` : `Add or edit message for ${row.guestName}`}
              title={row.doctorNote ? `Note: ${row.doctorNote}` : (row.status === 'COMPLETED' ? 'View message' : 'Add message')}
            />
          )}
          {actions.canComplete(row) && (
            <Button size="sm" variant="secondary" icon={CheckCircle2} disabled={actions.updating} onClick={() => actions.markDone(row)}>
              Done
            </Button>
          )}
          {actions.canCancel(row) && (
            <Button size="sm" variant="ghost" icon={X} className="text-rose-700 hover:bg-rose-50" onClick={() => actions.askCancel(row)}>
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ].filter((column) => !(isToday && column.key === 'visitDate'));

  return (
    <>
      <ResourceList
        query={query}
        columns={columns}
        compact
        toolbar={(
          <QueueToolbar filters={filters} setFilters={setFilters} searchPlaceholder="Search guest name, mobile or code">
            <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters({ status })} options={statusOptions('walkIn')} />
          </QueueToolbar>
        )}
        empty={(
          <EmptyState
            icon={UserPlus}
            title="No guest walk-ins found"
            message="Use Guest visit to send a visitor request to the doctor without registering a patient."
            action={canCreateGuest && <Button icon={UserPlus} onClick={onNewGuest}>Guest visit</Button>}
          />
        )}
        caption="Guest walk-in visits"
        onPageChange={(page) => setFilters({ page })}
      />
      {actions.dialogs}
    </>
  );
}

function PurposeCell({ purpose }) {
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

  if (!purpose) return '—';
  if (purpose.length <= 10) return <span className="whitespace-nowrap">{purpose}</span>;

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
        {`${purpose.slice(0, 10)}...`}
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
          {purpose}
        </div>,
        document.body,
      )}
    </>
  );
}
