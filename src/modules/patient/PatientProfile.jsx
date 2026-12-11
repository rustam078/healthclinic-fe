import { BedDouble, CalendarCheck, CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { formatDate, formatDateTime, isoDate, labelize } from '../../utils/format';

/** Compact patient overview card (profile facts + single-line at-a-glance strip) so history tables get maximum screen space. */
export default function PatientProfile({ patient, appointments, admissions }) {
  const rows = appointments?.content || [];
  const today = isoDate();
  const upcoming = rows.filter((a) => a.appointmentDate >= today && a.status === 'SCHEDULED').at(-1);
  const lastVisit = rows.find((a) => a.status === 'COMPLETED');
  const current = admissions?.content?.find((a) => a.status === 'ADMITTED');

  const items = [
    { label: 'Mobile', value: patient.phone },
    { label: 'Parent / Emergency', value: [patient.emergencyContactName, patient.emergencyContactPhone].filter(Boolean).join(' · ') || '—' },
    { label: 'Gender / Age', value: [labelize(patient.gender), patient.ageText].filter(Boolean).join(' · ') || '—' },
    { label: 'DOB / Blood', value: [patient.dateOfBirth ? formatDate(patient.dateOfBirth) : null, patient.bloodGroup].filter(Boolean).join(' · ') || '—' },
    {
      label: 'Registered / Updated',
      value: `${formatDate(patient.createdAt)}${patient.updatedAt ? ` · ${formatDateTime(patient.updatedAt)}` : ''}`,
    },
    { label: 'Address', value: patient.address || '—', span: 'lg:col-span-3' },
  ];

  return (
    <Card className="overflow-hidden">
      <dl className="grid grid-cols-1 gap-x-5 gap-y-2.5 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4 sm:px-5">
        {items.map((item) => (
          <div key={item.label} className={`min-w-0 ${item.span || ''}`}>
            <dt className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">{item.label}</dt>
            <dd className="mt-0.5 break-words text-sm font-medium text-slate-900">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs text-slate-600 sm:px-5">
        <span className="inline-flex items-center gap-1.5">
          <BedDouble className="size-3.5 text-slate-500" aria-hidden />
          <strong className="font-medium text-slate-700">IPD:</strong>
          {current ? (
            <Link to={`/ipd/${current.id}`} className="font-medium text-brand-700 hover:underline">
              {current.ipdCode} · Room {current.roomNumber}, Bed {current.bedNumber}
            </Link>
          ) : 'Not admitted'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5 text-slate-500" aria-hidden />
          <strong className="font-medium text-slate-700">Next visit:</strong>
          {upcoming ? `${formatDate(upcoming.appointmentDate)} · Token ${upcoming.tokenNumber}` : 'None scheduled'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarCheck className="size-3.5 text-slate-500" aria-hidden />
          <strong className="font-medium text-slate-700">Last visit:</strong>
          {lastVisit ? `${formatDate(lastVisit.appointmentDate)} · ${lastVisit.type === 'FOLLOW_UP' ? 'Follow-up' : 'Consultation'}` : 'None'}
        </span>
        <span className="ml-auto text-slate-500 tabular-nums">
          {appointments?.totalElements ?? 0} appointments · {admissions?.totalElements ?? 0} admissions
        </span>
      </div>
    </Card>
  );
}
