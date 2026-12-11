import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import { formatDate, formatMoney, labelize } from '../../utils/format';
import { formatWalkInResponse } from '../appointment/walkInUtils';

/** Occupied vs total beds as a visual meter with crisp counts below. */
export function BedMeter({ beds = {} }) {
  const total = beds.TOTAL || 0;
  const occupied = beds.OCCUPIED || 0;
  const percent = total ? Math.round((occupied / total) * 100) : 0;
  return (
    <div className="border-t border-slate-100 pt-3">
      <div className="flex items-baseline justify-between text-xs sm:text-sm">
        <span className="font-medium text-slate-600">Bed occupancy</span>
        <span className="font-semibold text-slate-900 tabular-nums">{occupied} of {total} · {percent}%</span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-teal-100" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={occupied} aria-label="Occupied beds">
        <div className="h-2 rounded-full bg-teal-600 transition-all" style={{ width: `${percent}%` }} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {['AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE'].map((status) => (
          <li key={status}>{labelize(status)}: <span className="font-semibold text-slate-900 tabular-nums">{beds[status] || 0}</span></li>
        ))}
      </ul>
    </div>
  );
}

const LIST_PAGE_SIZE = 5;

/**
 * Fixed-height spacious dashboard list card with clean Prev / Next pagination controls.
 * Keeps sibling cards visually aligned regardless of row count.
 */
export function ListCard({ title, subtitle, action, items = [], empty, render }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / LIST_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const go = (next) => setPage(Math.min(Math.max(next, 0), pages - 1));
  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') go(current + 1);
    if (event.key === 'ArrowLeft') go(current - 1);
  };
  const first = current * LIST_PAGE_SIZE + 1;
  const last = Math.min(items.length, (current + 1) * LIST_PAGE_SIZE);

  return (
    <Card className="flex min-h-[25.5rem] flex-col">
      <CardHeader title={title} subtitle={subtitle} actions={action} />
      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState title={empty} />
        </div>
      ) : (
        <>
          <ul className="flex-1 divide-y divide-slate-100">
            {items.slice(current * LIST_PAGE_SIZE, (current + 1) * LIST_PAGE_SIZE).map((item) => (
              <li key={item.id}>{render(item)}</li>
            ))}
          </ul>
          <div
            className="mt-auto flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 sm:px-5"
            onKeyDown={onKeyDown}
          >
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              Showing {first}–{last} of {items.length}
            </span>
            {pages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => go(current - 1)}
                  disabled={current === 0}
                  aria-label={`Previous ${title}`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="size-3.5" aria-hidden />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => go(current + 1)}
                  disabled={current >= pages - 1}
                  aria-label={`Next ${title}`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

export function ScheduleRow({ appointment }) {
  return (
    <Link
      to={`/appointments?view=${appointment.id}`}
      className={`group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5 ${
        appointment.priorityStatus ? 'border-l-4 border-l-emerald-600 bg-emerald-50/40' : ''
      }`}
    >
      <span className={`inline-flex min-w-9 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-sm font-bold tabular-nums ${
        appointment.priorityStatus ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-900'
      }`}>
        {appointment.tokenNumber}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{appointment.patientName}</p>
        <p className="truncate text-xs text-slate-500">
          {[appointment.patientCode, appointment.patientAgeText, appointment.type === 'FOLLOW_UP' ? 'Follow-up' : 'Consultation'].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {appointment.priorityStatus && <StatusBadge domain="priority" value={appointment.priorityStatus} />}
        <StatusBadge domain="appointment" value={appointment.status} />
        <ChevronRight className="size-4 text-slate-300 transition-colors group-hover:text-brand-600" aria-hidden />
      </div>
    </Link>
  );
}

export function WalkInRow({ walkIn }) {
  const response = formatWalkInResponse(walkIn);
  return (
    <Link
      to="/appointments?tab=walk-ins"
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">
          {walkIn.guestName} <span className="font-mono text-xs font-normal text-slate-400">· {walkIn.requestCode}</span>
        </p>
        <p className="truncate text-xs text-slate-500">
          {[walkIn.purpose || 'Walk-in visit', response?.label].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <StatusBadge domain="walkIn" value={walkIn.status} />
        <ChevronRight className="size-4 text-slate-300 transition-colors group-hover:text-brand-600" aria-hidden />
      </div>
    </Link>
  );
}

export function AdmissionRow({ admission, currency, showBalance = false }) {
  const due = Number(admission.balanceDue ?? 0);
  return (
    <Link
      to={`/ipd/${admission.id}`}
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">
          {admission.patientName} <span className="font-mono text-xs font-normal text-slate-400">· {admission.ipdCode}</span>
        </p>
        <p className="truncate text-xs text-slate-500">
          Room {admission.roomNumber} · Bed {admission.bedNumber} · Day {admission.stayDays} (since {formatDate(admission.admittedAt)})
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 text-right">
        {showBalance ? (
          due > 0 ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 tabular-nums">
              Due {formatMoney(due, currency)}
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              Settled
            </span>
          )
        ) : (
          <StatusBadge domain="ipd" value={admission.status} />
        )}
        <ChevronRight className="size-4 text-slate-300 transition-colors group-hover:text-brand-600" aria-hidden />
      </div>
    </Link>
  );
}

export function PatientRow({ patient }) {
  return (
    <Link
      to={`/patients/${patient.id}`}
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{patient.fullName}</p>
        <p className="truncate text-xs text-slate-500">
          {[patient.patientCode, patient.emergencyContactName, patient.phone].filter(Boolean).join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-xs text-slate-500">{formatDate(patient.createdAt)}</span>
        <ChevronRight className="size-4 text-slate-300 transition-colors group-hover:text-brand-600" aria-hidden />
      </div>
    </Link>
  );
}

export function ViewAll({ to }) {
  return <Button variant="link" size="sm" to={to}>View all</Button>;
}
