import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { bedsApi, ipdApi, patientsApi } from '../../api/endpoints';
import { useItem, useSave } from '../../hooks/useResource';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody } from '../../components/ui/Card';
import { QueryState, Spinner } from '../../components/ui/States';
import AdmissionForm from './AdmissionForm';

export default function AdmissionFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = searchParams.get('returnTo');
  const safeReturnTo = returnTo && returnTo.startsWith('/') ? returnTo : null;
  const mutation = useSave(ipdApi, id, {
    invalidate: [bedsApi.key, 'rooms'],
    onSuccess: (saved) => navigate(safeReturnTo || `/ipd/${saved.id}`, { replace: true }),
  });
  const title = id ? 'Edit admission' : 'Admit patient';
  const props = { mutation, onCancel: () => navigate(-1) };

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader title={title} breadcrumbs={[{ label: 'IPD', to: '/ipd' }, { label: title }]} />
      <Card>
        <CardBody className="p-4 sm:p-5">
          {id ? <EditAdmission id={id} {...props} /> : <NewAdmission {...props} />}
        </CardBody>
      </Card>
    </div>
  );
}

function EditAdmission({ id, ...props }) {
  const query = useItem(ipdApi, id);
  return (
    <QueryState query={query}>
      {(admission) => (
        <AdmissionForm
          admission={admission}
          patient={{ id: admission.patientId, fullName: admission.patientName, patientCode: admission.patientCode, phone: admission.patientPhone }}
          lockPatient
          {...props}
        />
      )}
    </QueryState>
  );
}

/** ?patientId=, ?bedId=, ?lockPatient=1 and ?returnTo= pre-fill the form (e.g. from prescription, patient profile or bed board). */
function NewAdmission(props) {
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get('patientId');
  const bedId = searchParams.get('bedId') || '';
  const lockPatient = searchParams.get('lockPatient') === '1';
  const patientQuery = useItem(patientsApi, patientId);
  if (patientId && patientQuery.isPending) return <Spinner />;
  return <AdmissionForm patient={patientQuery.data} lockPatient={lockPatient && Boolean(patientQuery.data)} initialValues={{ bedId }} {...props} />;
}
