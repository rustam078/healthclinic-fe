import { useState } from 'react';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Check, Send, UserCheck, X } from 'lucide-react';
import { doctorsApi, patientsApi, walkInsApi } from '../../api/endpoints';
import { useApiMutation, useList } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useDebounce } from '../../hooks/useDebounce';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import {
  SelectField, TextField,
} from '../../components/form/Fields';
import {
  digitsOnlyInput, optionalPhone, optionalText, requiredText, toPayload,
} from '../../utils/validation';

const walkInSchema = z.object({
  guestName: requiredText('Guest name', 100),
  guestPhone: optionalPhone(),
  purpose: optionalText('Purpose', 100),
  doctorId: z.string().optional(),
});

/**
 * Minimal guest / walk-in modal for staff: enter guest name (plus optional phone & purpose),
 * optionally link an existing patient if their number matches, and send straight to the doctor.
 */
export default function WalkInModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Guest / Walk-in visit">
      {open && <WalkInForm onDone={onClose} />}
    </Modal>
  );
}

function WalkInForm({ onDone }) {
  const [linkedPatient, setLinkedPatient] = useState(null);
  const doctors = useQuery({
    queryKey: [doctorsApi.key, 'active'],
    queryFn: () => doctorsApi.list({ status: 'ACTIVE', size: 50 }),
  });
  const activeDoctors = doctors.data?.content || [];
  const multipleDoctors = activeDoctors.length > 1;

  const mutation = useApiMutation(walkInsApi.create, {
    success: (created) => `Walk-in ${created.requestCode} sent to ${created.doctorName}`,
    invalidate: [walkInsApi.key, 'activity', 'dashboard'],
    onSuccess: onDone,
  });

  const form = useEntityForm({
    schema: walkInSchema,
    defaultValues: { guestName: '', guestPhone: '', purpose: '', doctorId: '' },
    mode: 'onSubmit',
    mutation,
    transform: (values) => ({
      ...toPayload(values),
      patientId: linkedPatient?.id || null,
      doctorId: values.doctorId ? Number(values.doctorId) : null,
    }),
  });
  const { register, errorOf, watch, setValue, getValues } = form;
  const phone = watch('guestPhone') || '';
  const purpose = watch('purpose') || '';

  const linkPatient = (patient) => {
    setLinkedPatient(patient);
    if (!getValues('guestName').trim()) {
      setValue('guestName', patient.fullName, { shouldValidate: true, shouldDirty: true });
    }
  };

  return (
    <form onSubmit={form.submit} noValidate className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField label="Guest name" required data-autofocus autoComplete="off" placeholder="Full name"
          error={errorOf('guestName')} {...register('guestName')} />
        <TextField label="Mobile number" type="tel" inputMode="numeric" maxLength={20} autoComplete="off" placeholder="10-digit mobile"
          onInput={digitsOnlyInput} error={errorOf('guestPhone')} {...register('guestPhone', { onChange: () => setLinkedPatient(null) })} />
      </div>
      <PatientSuggestions phone={phone} linked={linkedPatient} onLink={linkPatient} onClear={() => setLinkedPatient(null)} />
      {multipleDoctors && (
        <SelectField
          label="Doctor"
          placeholder="Clinic default doctor"
          options={activeDoctors.map((d) => ({ value: String(d.id), label: d.fullName }))}
          error={errorOf('doctorId')}
          {...register('doctorId')}
        />
      )}
      <TextField
        label="Purpose"
        maxLength={100}
        placeholder="Reason for visit"
        hint={purpose.length > 0 ? `${Math.max(0, 100 - purpose.length)} characters left` : undefined}
        error={errorOf('purpose')}
        {...register('purpose')}
      />
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Send} loading={form.saving}>Send to doctor</Button>
      </div>
    </form>
  );
}

function PatientSuggestions({ phone, linked, onLink, onClear }) {
  const digits = useDebounce(phone.replace(/\D/g, ''), 300);
  const query = useList(patientsApi, { search: digits, size: 5, status: 'ACTIVE' }, { enabled: digits.length >= 4 && !linked });
  const matches = (query.data?.content || []).filter((p) => p.phone.replace(/\D/g, '').includes(digits));

  if (linked) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
        <span className="flex items-center gap-1.5">
          <UserCheck className="size-4 shrink-0" aria-hidden />
          Linked to <strong>{linked.fullName}</strong> ({linked.patientCode})
        </span>
        <button type="button" onClick={onClear} className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100" aria-label="Unlink patient">
          <X className="size-3.5" />
        </button>
      </div>
    );
  }
  if (digits.length < 4 || matches.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
      <p className="mb-1.5 text-xs font-medium text-slate-600">Registered patient match — tap to link:</p>
      <div className="flex flex-wrap gap-1.5">
        {matches.map((patient) => (
          <button key={patient.id} type="button" onClick={() => onLink(patient)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-brand-500 hover:text-brand-700">
            <Check className="size-3 text-slate-400" aria-hidden />
            {patient.fullName} ({patient.patientCode})
          </button>
        ))}
      </div>
    </div>
  );
}
