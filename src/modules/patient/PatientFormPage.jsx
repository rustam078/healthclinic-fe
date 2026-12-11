import { useNavigate, useParams } from 'react-router-dom';
import { patientsApi } from '../../api/endpoints';
import { useItem } from '../../hooks/useResource';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody } from '../../components/ui/Card';
import { QueryState } from '../../components/ui/States';
import PatientForm from './PatientForm';

export default function PatientFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const query = useItem(patientsApi, id);
  const title = id ? 'Edit patient' : 'Register patient';
  const breadcrumbs = [{ label: 'Patients', to: '/patients' }, { label: title }];
  const onSaved = (saved) => navigate(`/patients/${saved.id}`, { replace: true });

  const form = (patient) => (
    <Card>
      <CardBody className="p-4 sm:p-5">
        <PatientForm patient={patient} onSaved={onSaved} onCancel={() => (window.history.length > 1 ? navigate(-1) : navigate('/patients'))} />
      </CardBody>
    </Card>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader title={title} breadcrumbs={breadcrumbs} />
      {id ? <QueryState query={query}>{form}</QueryState> : form(null)}
    </div>
  );
}
