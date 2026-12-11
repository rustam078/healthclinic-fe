import { useLocation, useNavigate } from 'react-router-dom';
import { appointmentsApi, patientsApi, transactionsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody } from '../../components/ui/Card';
import BookingForm from './BookingForm';

/** Book a walk-in appointment. Back returns to wherever the user came from (Dashboard, Patient, or Queue). */
export default function AppointmentFormPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const mutation = useApiMutation(appointmentsApi.create, {
    success: (booked) => `Token ${booked.tokenNumber} booked for ${booked.patientName}`,
    invalidate: [appointmentsApi.key, patientsApi.key, transactionsApi.key, 'activity', 'dashboard'],
    onSuccess: () => navigate('/appointments', { replace: true }),
  });

  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/appointments', { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader title="Book appointment" backTo="/appointments" />
      <Card>
        <CardBody className="p-4 sm:p-5">
          <BookingForm mutation={mutation} onCancel={goBack} />
        </CardBody>
      </Card>
    </div>
  );
}
