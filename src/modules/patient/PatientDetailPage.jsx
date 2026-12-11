import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BedDouble, CalendarDays, CalendarPlus, FileText, History, Pencil, Trash2 } from 'lucide-react';
import {
  appointmentsApi, ipdApi, patientsApi, transactionsApi, walkInsApi,
} from '../../api/endpoints';
import { useApiMutation, useItem, useList } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody } from '../../components/ui/Card';
import { EmptyState, ErrorState, QueryState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import Tabs, { useTab } from '../../components/ui/Tabs';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ResourceList from '../../components/data/ResourceList';
import ActivityTimeline from '../../components/data/ActivityTimeline';
import { appointmentColumns } from '../appointment/appointmentColumns';
import { ipdColumns } from '../ipd/ipdColumns';
import PatientProfile from './PatientProfile';

const TABS = [
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'ipd', label: 'IPD history', icon: BedDouble },
  { id: 'timeline', label: 'Timeline', icon: History },
];

export default function PatientDetailPage() {
  const { id } = useParams();
  const query = useItem(patientsApi, id);

  if (query.isError) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={query.refetch} />
        <div className="pb-8 text-center">
          <Button variant="secondary" to="/patients">Back to patients</Button>
        </div>
      </Card>
    );
  }

  return (
    <QueryState query={query}>{(patient) => <PatientDetail patient={patient} />}</QueryState>
  );
}

function PatientDetail({ patient }) {
  const { canDo } = useAuth();
  const canViewRx = canDo('PRESCRIPTION_VIEW') || canDo('APPOINTMENT_COMPLETE');
  /** Completed visits open their prescription (view / print) when the role allows it. */
  const rxAction = (row) => canViewRx && ['COMPLETED', 'ADMITTED'].includes(row.status) && (
    <Button size="icon" variant="secondary" icon={FileText} to={`/appointments/${row.id}/prescription`}
      title="View / print prescription" aria-label={`View prescription of ${row.appointmentCode}`} />
  );
  const [tab, setTab] = useTab(TABS);
  const appointments = useList(appointmentsApi, { patientId: patient.id, size: 100 });
  const admissions = useList(ipdApi, { patientId: patient.id, size: 100 });

  return (
    <>
      <PageHeader
        title={patient.fullName}
        breadcrumbs={[{ label: 'Patients', to: '/patients' }, { label: patient.patientCode }]}
        subtitle={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{patient.patientCode}</span><StatusBadge domain="patient" value={patient.status} /></span>}
        actions={<PatientActions patient={patient} />}
      />

      <PatientProfile patient={patient} appointments={appointments.data} admissions={admissions.data} />

      <div className="mt-4 space-y-3">
        <Tabs tabs={TABS} active={tab} onChange={setTab} label="Patient history" />
        {tab === 'appointments' && (
          <HistoryList
            query={appointments}
            columns={appointmentColumns({ omit: ['patient', 'patientPhone', 'age', 'parent', 'address'], actions: rxAction })}
            emptyTitle="No appointments yet"
          />
        )}
        {tab === 'ipd' && (
          <HistoryList
            query={admissions}
            columns={ipdColumns({ omit: ['patient'] })}
            emptyTitle="No admissions"
          />
        )}
        {tab === 'timeline' && (
          <Card className="min-h-[22rem] md:min-h-[calc(100dvh-23rem)]">
            <CardBody><ActivityTimeline params={{ patientId: patient.id }} /></CardBody>
          </Card>
        )}
      </div>
    </>
  );
}

function HistoryList({ query, columns, emptyTitle }) {
  return (
    <ResourceList
      query={query}
      columns={columns}
      compact
      className="min-h-[22rem] md:min-h-[calc(100dvh-23rem)]"
      empty={<EmptyState title={emptyTitle} />}
      onPageChange={() => {}}
    />
  );
}

function PatientActions({ patient }) {
  const { can, canDo } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const remove = useApiMutation(() => patientsApi.remove(patient.id), {
    success: 'Patient record deleted',
    invalidate: [patientsApi.key, appointmentsApi.key, ipdApi.key, transactionsApi.key, walkInsApi.key, 'dashboard'],
    onSuccess: () => navigate('/patients'),
  });

  return (
    <>
      {can('PATIENT', 'WRITE') && <Button variant="secondary" icon={Pencil} to={`/patients/${patient.id}/edit`}>Edit</Button>}
      {can('APPOINTMENT', 'WRITE') && canDo('APPOINTMENT_BOOK') && (
        <Button icon={CalendarPlus} to={`/appointments/new?patientId=${patient.id}`}>Book appointment</Button>
      )}
      {can('PATIENT', 'WRITE') && (
        <Button variant="ghost" icon={Trash2} onClick={() => setConfirming(true)} aria-label="Delete patient" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" />
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        danger
        title="Delete this patient record?"
        message={`${patient.fullName}'s record will be removed from patient lists. Completed history stays intact, while patients with active appointments or admissions cannot be deleted.`}
        confirmLabel="Delete patient"
      />
    </>
  );
}
