import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Save } from 'lucide-react';
import { appointmentsApi, doctorsApi } from '../../api/endpoints';
import { useSave } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { useAuth } from '../../context/AuthContext';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { QueryState } from '../../components/ui/States';
import Button from '../../components/ui/Button';
import { FormGrid, TextField } from '../../components/form/Fields';
import {
  intRange, money, optionalEmail, optionalPhone, optionalText, requiredText,
} from '../../utils/validation';
import SignaturePad from './SignaturePad';
import { parseStrokes } from '../appointment/prescription/ink';

const doctorSchema = z.object({
  fullName: requiredText('Doctor name', 100),
  specialization: optionalText('Qualification', 100),
  phone: optionalPhone(),
  email: optionalEmail(),
  facilities: optionalText('Facilities', 255),
  consultationFee: money('Consultation fee'),
  followUpValidityDays: intRange('Follow-up validity', 0, 365),
});

/** Unified clinic doctor profile, consultation fees, follow-up validity, and signature. */
export default function DoctorSection() {
  const doctor = useQuery({ queryKey: [doctorsApi.key, 'clinic'], queryFn: doctorsApi.clinic });
  const settings = useClinicSettings();
  return (
    <QueryState query={doctor}>
      {(data) => (
        <DoctorCard
          key={data?.id ?? 'new'}
          doctor={data}
          currencySymbol={settings.data?.currencySymbol || '₹'}
        />
      )}
    </QueryState>
  );
}

function DoctorCard({ doctor, currencySymbol }) {
  const { can } = useAuth();
  const readOnly = !can('SETTINGS', 'WRITE');
  const mutation = useSave(doctorsApi, doctor?.id, { invalidate: [appointmentsApi.key] });
  const [signature, setSignature] = useState(() => parseStrokes(doctor?.signature));
  useEffect(() => { setSignature(parseStrokes(doctor?.signature)); }, [doctor?.signature]);

  const form = useEntityForm({
    schema: doctorSchema,
    defaultValues: {
      fullName: doctor?.fullName || '',
      specialization: doctor?.specialization || '',
      phone: doctor?.phone || '',
      email: doctor?.email || '',
      facilities: doctor?.facilities ?? 'NICU, CPAP, Emergency & Vaccination',
      consultationFee: doctor?.consultationFee ?? 0,
      followUpValidityDays: doctor?.followUpValidityDays ?? 30,
    },
    mutation,
    transform: (values) => ({ ...values, active: true, signature: JSON.stringify(signature) }),
  });
  const { register, errorOf, watch } = form;
  const days = Number(watch('followUpValidityDays')) || 0;

  return (
    <Card className="max-w-3xl">
      <CardHeader title="Doctor & fees" subtitle="Doctor profile, consultation fees and signature used across appointments and documents" />
      <CardBody>
        <form onSubmit={form.submit} noValidate>
          <fieldset disabled={readOnly} className="space-y-5">
            <FormGrid>
              <TextField label="Doctor name" required placeholder="e.g. Dr. A. Kumar" error={errorOf('fullName')} {...register('fullName')} />
              <TextField label="Qualification" placeholder="e.g. MBBS, MD (Paediatrics)" error={errorOf('specialization')} {...register('specialization')} />
              <TextField label="Phone" type="tel" error={errorOf('phone')} {...register('phone')} />
              <TextField label="Email" type="email" error={errorOf('email')} {...register('email')} />
              <TextField label="Facilities" className="sm:col-span-2" hint="Shown under the doctor on the prescription" error={errorOf('facilities')} {...register('facilities')} />
            </FormGrid>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <FormGrid>
                <TextField label={`Consultation fee (${currencySymbol})`} required type="number" min="0" step="0.01" inputMode="decimal" error={errorOf('consultationFee')} {...register('consultationFee')} />
                <TextField label="Free follow-up validity (days)" required type="number" min="0" max="365" inputMode="numeric" error={errorOf('followUpValidityDays')} {...register('followUpValidityDays')} />
              </FormGrid>
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                After a consultation, visits up to day {days} are free follow-ups. From day {days + 1} the full consultation fee applies again.
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <SignaturePad strokes={signature} onChange={setSignature} readOnly={readOnly} />
            </div>

            {!readOnly && (
              <div className="flex justify-end">
                <Button type="submit" icon={Save} loading={form.saving}>Save doctor & fees</Button>
              </div>
            )}
          </fieldset>
        </form>
      </CardBody>
    </Card>
  );
}
