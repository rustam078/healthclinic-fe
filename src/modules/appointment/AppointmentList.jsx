import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveList } from '../../hooks/useLiveList';
import {
  ArrowUpCircle, CalendarDays, CalendarPlus, Check, CheckCircle2, FileText, NotebookPen, UserX, X,
} from 'lucide-react';
import { appointmentsApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useFilters } from '../../hooks/useFilters';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ResourceList from '../../components/data/ResourceList';
import { FilterSelect } from '../../components/data/Filters';
import { EmptyState } from '../../components/ui/States';
import Button from '../../components/ui/Button';
import { statusOptions } from '../../utils/status';
import { APPOINTMENT_TYPE_OPTIONS } from '../../utils/options';
import { isoDate } from '../../utils/format';
import { appointmentColumns } from './appointmentColumns';
import { useAppointmentActions } from './useAppointmentActions';
import AppointmentDrawer from './AppointmentDrawer';
import GuestWalkInStrip from './GuestWalkInStrip';
import QueueToolbar from './QueueToolbar';

const today = () => ({ from: isoDate(), to: isoDate() });

/**
 * The queue: waiting patients first in token order (first come, first served), completed ones at the end.
 * onCount receives how many appointments match the current filters (shown on the Queue tab).
 */
export default function AppointmentList({ onCount }) {
  const { can, canDo } = useAuth();
  const isPrioritizer = canDo('APPOINTMENT_PRIORITIZE');
  const canAck = can('APPOINTMENT', 'WRITE') && canDo('APPOINTMENT_PRIORITY_ACK');
  const canBook = can('APPOINTMENT', 'WRITE') && canDo('APPOINTMENT_BOOK');
  const [filters, setFilters] = useFilters({ search: '', status: '', type: '', ...today() });
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useList(appointmentsApi, filters, useLiveList());
  const total = query.data?.totalElements;
  useEffect(() => { if (total != null) onCount?.(total); }, [total, onCount]);
  const toast = useToast();
  const actions = useAppointmentActions();
  const seenPriorityRef = useRef(new Set());
  const seenAckRef = useRef(new Set());
  const ackInitRef = useRef(false);
  const openView = (id) => setSearchParams((params) => {
    const next = new URLSearchParams(params);
    if (id) next.set('view', id); else next.delete('view');
    return next;
  });

  const rows = query.data?.content || [];
  const isToday = filters.from === isoDate() && filters.to === isoDate();
  const requestedPriorities = isToday ? rows.filter((row) => row.priorityStatus === 'REQUESTED' && row.status === 'SCHEDULED') : [];
  const nextId = isToday ? rows.find((row) => row.status === 'SCHEDULED')?.id : undefined;

  useEffect(() => {
    if (!canAck || isPrioritizer) return;
    requestedPriorities.forEach((row) => {
      const key = `${row.id}:${row.priorityRequestedAt || ''}`;
      if (!seenPriorityRef.current.has(key)) {
        seenPriorityRef.current.add(key);
        toast.success(`Priority requested: Token ${row.tokenNumber} · ${row.patientName}`);
      }
    });
  }, [requestedPriorities, canAck, isPrioritizer, toast]);

  useEffect(() => {
    if (!isPrioritizer || !query.data || !isToday) return;
    const acked = rows.filter((row) => row.priorityStatus === 'ACKNOWLEDGED' && row.status === 'SCHEDULED');
    if (!ackInitRef.current) {
      acked.forEach((row) => seenAckRef.current.add(`${row.id}:${row.priorityRequestedAt || ''}`));
      ackInitRef.current = true;
      return;
    }
    acked.forEach((row) => {
      const key = `${row.id}:${row.priorityRequestedAt || ''}`;
      if (!seenAckRef.current.has(key)) {
        seenAckRef.current.add(key);
        toast.success(`Priority accepted by staff: Token ${row.tokenNumber} · ${row.patientName}`);
      }
    });
  }, [rows, query.data, isToday, isPrioritizer, toast]);

  const rowActions = (row) => (
    <div className="inline-flex flex-nowrap items-center justify-end gap-1">
      {actions.canAckPriority(row) && (
        <Button size="icon" variant="ghost" icon={CheckCircle2} loading={actions.acknowledgePriority.isPending}
          onClick={() => actions.acknowledgePriority.mutate(row)}
          className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
          aria-label={`Accept priority for ${row.patientName}`} title="Accept / acknowledge priority" />
      )}
      {actions.canPrioritize(row) && (
        <Button size="icon" variant="ghost" icon={ArrowUpCircle} loading={actions.requestPriority.isPending}
          onClick={() => actions.requestPriority.mutate(row)}
          className="text-emerald-700 hover:bg-emerald-50"
          aria-label={`Request priority for ${row.patientName}`} title="Request priority" />
      )}
      {actions.canCancelPriority(row) && (
        <Button size="icon" variant="ghost" icon={X} loading={actions.cancelPriority.isPending}
          onClick={() => actions.cancelPriority.mutate(row)}
          className="text-slate-500 hover:bg-slate-100"
          aria-label={`Cancel priority for ${row.patientName}`} title="Cancel priority" />
      )}
      {actions.canMarkNoShow(row) && (
        <Button size="icon" variant="ghost" icon={UserX} onClick={() => actions.askMarkNoShow(row)}
          className="text-slate-600 hover:bg-slate-100"
          aria-label={`Mark missed for ${row.patientName}`} title="Mark missed (no-show)" />
      )}
      <RxButton row={row} canWrite={actions.canWrite(row)} canView={actions.canViewRx(row)} />
    </div>
  );

  return (
    <div className="space-y-4">
      {isToday && <GuestWalkInStrip />}
      {canAck && requestedPriorities.length > 0 && (
        <PriorityAlertBanner
          rows={requestedPriorities}
          canAck={canAck}
          loading={actions.acknowledgePriority.isPending}
          onAcknowledge={(row) => actions.acknowledgePriority.mutate(row)}
        />
      )}
      <ResourceList
        query={query}
        columns={appointmentColumns({ actions: rowActions, nextId, omit: filters.from === filters.to && filters.from ? ['appointmentDate'] : [] })}
        compact
        toolbar={<Toolbar filters={filters} setFilters={setFilters} />}
        empty={<Empty canBook={canBook} />}
        rowClassName={(row) => (row.priorityStatus ? 'border-l-4 border-l-emerald-600 bg-emerald-50/70 hover:bg-emerald-100/60' : '')}
        caption="Appointments"
        className="min-h-[26rem] md:min-h-[calc(100dvh-14.5rem)]"
        onRowClick={(row) => openView(row.id)}
        onPageChange={(page) => setFilters({ page })}
      />
      <AppointmentDrawer id={searchParams.get('view')} onClose={() => openView(null)} />
      {actions.dialogs}
    </div>
  );
}

function PriorityAlertBanner({ rows, canAck, loading, onAcknowledge }) {
  return (
    <section aria-label="Doctor priority requests" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 sm:p-4">
      <div className="mb-2 flex items-center gap-2 text-emerald-950">
        <ArrowUpCircle className="size-4 shrink-0 text-emerald-700" aria-hidden />
        <h2 className="text-sm font-semibold">Doctor requested priority ({rows.length})</h2>
      </div>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <span className="font-bold text-emerald-900">Token {row.tokenNumber}</span>
              <span className="mx-1.5 text-slate-400">·</span>
              <span className="font-medium text-slate-900">{row.patientName}</span>
              <span className="ml-2 text-xs text-slate-500">{row.patientCode}</span>
            </div>
            {canAck && (
              <Button size="sm" icon={Check} loading={loading} onClick={() => onAcknowledge(row)}
                className="bg-emerald-700 hover:bg-emerald-800 sm:shrink-0">
                Acknowledge & move next
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Toolbar({ filters, setFilters }) {
  return (
    <QueueToolbar filters={filters} setFilters={setFilters} searchPlaceholder="Search name, mobile or patient ID">
      <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters({ status })} options={statusOptions('appointment')} />
      <FilterSelect label="Visit" value={filters.type} onChange={(type) => setFilters({ type })} options={APPOINTMENT_TYPE_OPTIONS} />
    </QueueToolbar>
  );
}

function Empty({ canBook }) {
  return (
    <EmptyState icon={CalendarDays} title="No appointments found" message="Bookings for the selected dates will appear here in token order."
      action={canBook && <Button icon={CalendarPlus} to="/appointments/new">Book appointment</Button>} />
  );
}

/**
 * Prescription icon in the queue: the doctor writes it when the patient's turn comes;
 * completed prescriptions open for view/print. Both depend on the role's actions in Settings -> Permissions.
 */
function RxButton({ row, canWrite, canView }) {
  const to = `/appointments/${row.id}/prescription`;
  const stop = (event) => event.stopPropagation();
  if (canWrite) {
    return <Button size="icon" icon={NotebookPen} to={to} onClick={stop} aria-label={`Write prescription for ${row.patientName}`} title="Write prescription" />;
  }
  if (canView) {
    return <Button size="icon" variant="secondary" icon={FileText} to={to} onClick={stop} aria-label={`View prescription of ${row.patientName}`} title="View / print prescription" />;
  }
  return null;
}
