import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { appointmentsApi, patientsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { usePageTitle } from '../../hooks/useBrowserTab';
import { Card, CardBody } from '../../components/ui/Card';
import BookingForm from './BookingForm';

/** Book a walk-in appointment. After booking, the user returns to the queue or books the next patient. */
export default function AppointmentFormPage() {
  usePageTitle('Book appointment');
  const navigate = useNavigate();
  const mutation = useApiMutation(appointmentsApi.create, {
    success: (booked) => `Token ${booked.tokenNumber} booked for ${booked.patientName}`,
    invalidate: [appointmentsApi.key, patientsApi.key, 'activity', 'dashboard'],
    onSuccess: () => navigate('/appointments'),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/appointments" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
          <ArrowLeft className="size-4" aria-hidden />
          Appointments
        </Link>
        <span className="text-slate-300" aria-hidden>/</span>
        <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">Book appointment</h1>
      </div>
      <Card>
        <CardBody className="p-4 sm:p-5">
          <BookingForm mutation={mutation} onCancel={() => navigate(-1)} />
        </CardBody>
      </Card>
    </div>
  );
}
