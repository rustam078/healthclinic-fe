import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, Check, Phone, UserCheck } from 'lucide-react';
import { appointmentsApi } from '../../api/endpoints';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { useEntityForm } from '../../hooks/useEntityForm';
import {
  RandomPhoneButton, SegmentedField, TextField, controlClass,
} from '../../components/form/Fields';
import AgeInput from '../../components/form/AgeInput';
import DateField from '../../components/form/DateField';
import Modal from '../../components/ui/Modal';
import DetailList from '../../components/ui/DetailList';
import Button from '../../components/ui/Button';
import { GENDER_OPTIONS } from '../../utils/options';
import { ageText } from '../../utils/age';
import { applyServerErrors, digitsOnlyInput, toPayload } from '../../utils/validation';
import {
  formatDate, formatMoney, isoDate, labelize, randomIndianMobile,
} from '../../utils/format';
import {
  bookingSchema, emptyBooking, fromPatient, maxBookingDate, toBookingPayload,
} from './bookingSchema';
import PatientMatches from './PatientMatches';
import VisitSummary from './VisitSummary';

/**
 * Walk-in booking, mobile number first. Existing patients with that number are offered; picking one fills
 * the form. Not picking one means a new patient (e.g. a sibling) with the same number.
 * Doctor, time, visit type, fee and status are set automatically.
 */
export default function BookingForm({ mutation, onCancel }) {
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(null);
  const form = useEntityForm({
    schema: bookingSchema,
    defaultValues: emptyBooking(),
    mutation,
    transform: (values) => toBookingPayload(values, selected?.id),
  });
  const { register, errorOf, control, reset, getValues, setValue, watch } = form;

  const choose = (patient) => {
    setSelected(patient);
    reset({ ...getValues(), ...fromPatient(patient) });
  };
  /** New family member (or a different number): forget the picked patient and clear their details. */
  const startNew = () => {
    if (selected) {
      reset({
        ...emptyBooking(),
        phone: getValues('phone'),
        appointmentDate: getValues('appointmentDate'),
        weightKg: getValues('weightKg'),
        temperatureF: getValues('temperatureF'),
      });
    }
    setSelected(null);
  };
  const phoneField = register('phone', { onChange: startNew });
  /** For families who do not want to share a number: a made-up 10-digit Indian mobile number. */
  const randomPhone = () => {
    startNew();
    setValue('phone', randomIndianMobile(), { shouldValidate: true, shouldDirty: true });
  };

  const review = form.handleSubmit((values) => setPending(values));
  const confirmBooking = async () => {
    if (!pending) return;
    try {
      await mutation.mutateAsync(toPayload(toBookingPayload(pending, selected?.id)));
      setPending(null);
    } catch (error) {
      setPending(null);
      applyServerErrors(error, form.setError);
    }
  };

  return (
    <>
      <form onSubmit={(event) => { event.stopPropagation(); return review(event); }} noValidate className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-7 md:col-span-8">
            <PhoneInput field={phoneField} error={errorOf('phone')} onRandom={randomPhone} />
          </div>
          <Controller
            name="appointmentDate"
            control={control}
            render={({ field }) => (
              <DateField
                label="Appointment date"
                required
                min={isoDate()}
                max={maxBookingDate()}
                value={field.value}
                onChange={field.onChange}
                className="sm:col-span-5 md:col-span-4"
                error={errorOf('appointmentDate')}
              />
            )}
          />
        </div>

        <PatientMatches phone={watch('phone')} selectedId={selected?.id} onSelect={choose} onNew={startNew} />
        {selected && <SelectedBanner patient={selected} />}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <TextField
            label="Patient name"
            required
            autoComplete="off"
            placeholder="Full name"
            className="sm:col-span-7"
            error={errorOf('fullName')}
            {...register('fullName')}
          />
          <div className="sm:col-span-5">
            <SegmentedField label="Sex" required options={GENDER_OPTIONS} error={errorOf('gender')} {...register('gender')} />
          </div>
        </div>

        <Controller
          name="dateOfBirth"
          control={control}
          render={({ field }) => <AgeInput compact value={field.value} onChange={field.onChange} error={errorOf('dateOfBirth')} />}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <TextField
            label="Weight (kg)"
            type="number"
            step="0.01"
            min="0.1"
            max="500"
            inputMode="decimal"
            placeholder="e.g. 12.5"
            className="lg:col-span-3"
            error={errorOf('weightKg')}
            {...register('weightKg')}
          />
          <TextField
            label="Temperature (°F)"
            type="number"
            step="0.1"
            min="80"
            max="115"
            inputMode="decimal"
            placeholder="e.g. 98.6"
            className="lg:col-span-3"
            error={errorOf('temperatureF')}
            {...register('temperatureF')}
          />
          <TextField
            label="Address"
            placeholder="House, street or area"
            className="sm:col-span-2 lg:col-span-6"
            error={errorOf('address')}
            {...register('address')}
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <VisitSummary patientId={selected?.id} date={watch('appointmentDate')} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:shrink-0 sm:flex-row">
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            <Button type="submit" icon={CalendarPlus} loading={form.saving} className="sm:min-w-40">Book appointment</Button>
          </div>
        </div>
      </form>

      <BookingConfirmModal
        pending={pending}
        selected={selected}
        saving={mutation.isPending}
        onClose={() => setPending(null)}
        onConfirm={confirmBooking}
      />
    </>
  );
}

function BookingConfirmModal({ pending, selected, saving, onClose, onConfirm }) {
  const { data: settings } = useClinicSettings();
  const preview = useQuery({
    queryKey: [appointmentsApi.key, 'preview', selected?.id, pending?.appointmentDate],
    queryFn: () => appointmentsApi.preview({ patientId: selected?.id, date: pending?.appointmentDate }),
    enabled: Boolean(pending?.appointmentDate),
  });
  const visit = preview.data;
  const feeText = visit
    ? `${labelize(visit.type)} · ${visit.type === 'FOLLOW_UP' ? 'Free' : formatMoney(visit.fee, settings?.currencySymbol)}`
    : null;

  return (
    <Modal
      open={Boolean(pending)}
      onClose={() => !saving && onClose()}
      title="Confirm appointment"
      footer={(
        <>
          <Button variant="secondary" disabled={saving} onClick={onClose}>Edit details</Button>
          <Button icon={Check} loading={saving} onClick={onConfirm}>Confirm & book</Button>
        </>
      )}
    >
      {pending && (
        <DetailList
          items={[
            {
              label: 'Patient',
              value: (
                <span>
                  <strong>{pending.fullName}</strong>{' '}
                  <span className="text-xs text-slate-500">
                    ({selected ? selected.patientCode : 'New patient'})
                  </span>
                </span>
              ),
            },
            { label: 'Mobile number', value: pending.phone },
            { label: 'Appointment date', value: formatDate(pending.appointmentDate) },
            { label: 'Sex', value: labelize(pending.gender) },
            {
              label: 'Date of birth / Age',
              value: pending.dateOfBirth
                ? `${formatDate(pending.dateOfBirth)} (${ageText(pending.dateOfBirth)})`
                : '—',
            },
            feeText && { label: 'Visit & fee', value: feeText },
            { label: 'Weight', value: pending.weightKg ? `${pending.weightKg} kg` : '—' },
            { label: 'Temperature', value: pending.temperatureF ? `${pending.temperatureF} °F` : '—' },
            { label: 'Address', value: pending.address || '—', wide: true },
          ]}
        />
      )}
    </Modal>
  );
}

function PhoneInput({ field, error, onRandom }) {
  return (
    <div>
      <label htmlFor="booking-phone" className="mb-1 block text-sm font-medium text-slate-700">
        Mobile number<span className="ml-0.5 text-rose-600" aria-hidden>*</span>
      </label>
      <div className="relative">
        <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input id="booking-phone" type="tel" inputMode="numeric" maxLength={20} autoComplete="off" autoFocus placeholder="10-digit mobile number"
          onInput={digitsOnlyInput} aria-invalid={Boolean(error)} className={`${controlClass(error)} h-10 pr-12 pl-9`} {...field} />
        <RandomPhoneButton onClick={onRandom} />
      </div>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function SelectedBanner({ patient }) {
  return (
    <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900 sm:text-sm">
      <UserCheck className="size-4 shrink-0" aria-hidden />
      <span>Existing patient: <strong>{patient.fullName}</strong> ({patient.patientCode}). Edits update their record.</span>
    </p>
  );
}
