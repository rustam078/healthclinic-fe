import { Link } from 'react-router-dom';
import StatusBadge from '../../components/ui/StatusBadge';
import ShortTextCell from '../../components/data/ShortTextCell';
import PatientLink from '../../components/data/PatientLink';
import { formatDate, labelize } from '../../utils/format';

/**
 * Appointment columns shared by the queue, reports and patient history.
 * `nextId` marks the patient to be called next.
 */
export function appointmentColumns({ omit = [], actions, nextId } = {}) {
  const columns = [
    { key: 'token', header: 'Token', className: 'whitespace-nowrap', render: (row) => <Token row={row} next={row.id === nextId} /> },
    { key: 'appointmentDate', header: 'Date', className: 'whitespace-nowrap', render: (row) => formatDate(row.appointmentDate) },
    { key: 'patient', header: 'Patient', primary: true, render: (row) => <PatientCell row={row} /> },
    { key: 'parent', header: 'Parent', className: 'whitespace-nowrap', render: (row) => <ShortTextCell text={row.patientEmergencyContactName} maxChars={14} /> },
    { key: 'patientPhone', header: 'Mobile', className: 'hidden whitespace-nowrap lg:table-cell' },
    { key: 'age', header: 'Age / sex', className: 'whitespace-nowrap', render: (row) => [row.patientAgeText, labelize(row.patientGender)].filter(Boolean).join(' · ') },
    { key: 'vitals', header: 'Wt / Temp', className: 'whitespace-nowrap', render: (row) => <VitalsCell row={row} /> },
    { key: 'address', header: 'Address', className: 'whitespace-nowrap', render: (row) => <ShortTextCell text={row.patientAddress} maxChars={14} /> },
    { key: 'visit', header: 'Visit', render: (row) => <StatusBadge domain="visit" value={row.type} /> },
    { key: 'status', header: 'Status', render: (row) => <StatusCell row={row} /> },
  ];
  if (actions) columns.push({ key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right whitespace-nowrap', render: actions });
  return columns.filter((column) => !omit.includes(column.key));
}

function Token({ row, next }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={`inline-flex min-w-9 items-center justify-center rounded-lg px-2 py-1 text-sm font-bold tabular-nums ${
        row.priorityStatus ? 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300' : 'bg-slate-100 text-slate-900'
      }`}>
        {row.tokenNumber}
      </span>
      {row.priorityStatus && <StatusBadge domain="priority" value={row.priorityStatus} />}
      {next && !row.priorityStatus && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Next</span>}
    </span>
  );
}

function PatientCell({ row }) {
  return (
    <div className="min-w-0">
      <PatientLink id={row.patientId} name={row.patientName} deleted={row.patientDeleted} onClick={(event) => event.stopPropagation()} />
      <p className="text-xs text-slate-500">{row.patientCode}</p>
    </div>
  );
}

function VitalsCell({ row }) {
  const hasWeight = row.weightKg != null;
  const hasTemp = row.temperatureF != null;
  if (!hasWeight && !hasTemp) return '—';
  return (
    <div className="text-xs leading-tight">
      {hasWeight && <div className="font-medium text-slate-800">{row.weightKg} kg</div>}
      {hasTemp && <div className={hasWeight ? 'text-slate-500' : 'font-medium text-slate-800'}>{row.temperatureF} °F</div>}
    </div>
  );
}

function StatusCell({ row }) {
  const admittedBadge = row.status === 'ADMITTED' && row.activeIpdId ? (
    <Link
      to={`/ipd/${row.activeIpdId}`}
      onClick={(event) => event.stopPropagation()}
      title={`Open IPD admission ${row.activeIpdCode || ''}`}
      className="inline-flex rounded-full hover:ring-2 hover:ring-amber-200"
    >
      <StatusBadge domain="appointment" value={row.status} />
    </Link>
  ) : (
    <StatusBadge domain="appointment" value={row.status} />
  );
  return (
    <span className="flex flex-wrap items-center gap-1">
      {admittedBadge}
      {row.deletePending && <StatusBadge domain="flag" value="DELETE_PENDING" />}
    </span>
  );
}
