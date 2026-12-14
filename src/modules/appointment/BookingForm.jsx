import { useEffect, useRef, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarPlus, Check, Phone, UserCheck } from 'lucide-react';
import { appointmentsApi, patientsApi } from '../../api/endpoints';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { useApiMutation, useItem } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import {
  RandomPhoneButton, SegmentedField, TextField, controlClass,
} from '../../components/form/Fields';
import AgeInput from '../../components/form/AgeInput';
import DateField from '../../components/form/DateField';
import Modal from '../../components/ui/Modal';
import DetailList from '../../components/ui/DetailList';
import Button from '../../components/ui/Button';
import { GENDER_OPTIONS, PAYMENT_METHOD_OPTIONS } from '../../utils/options';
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
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const prefillId = searchParams.get('patientId');
  const prefillQuery = useItem(patientsApi, prefillId);
  const prefilledRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(null);
  const form = useEntityForm({
    schema: bookingSchema,
    defaultValues: emptyBooking(),
    mutation,
    transform: (values) => toBookingPayload(values, selected?.id),
  });
  const { register, errorOf, control, reset, getValues, setValue, watch } = form;
  const appointmentDate = watch('appointmentDate');
  const preview = useQuery({
    queryKey: [appointmentsApi.key, 'preview', selected?.id, appointmentDate],
    queryFn: () => appointmentsApi.preview({ patientId: selected?.id, date: appointmentDate }),
    enabled: Boolean(selected?.id && appointmentDate),
  });
  const markMissed = useApiMutation((id) => appointmentsApi.markNoShow(id), {
    success: 'Previous missed appointment closed as Missed',
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [appointmentsApi.key, 'preview'] }),
  });
  const activeIpdId = preview.data?.activeIpdId;
  const activeIpdCode = preview.data?.activeIpdCode;
  const openAppt = preview.data?.openAppointment;
  const bookingBlocked = Boolean(activeIpdId || openAppt);

  const hasSaved = (field) => Boolean(selected && selected[field] != null && String(selected[field]).trim() !== '');
  const lockName = hasSaved('fullName');
  const lockGender = hasSaved('gender');
  const lockParent = hasSaved('emergencyContactName');
  const lockDob = hasSaved('dateOfBirth');
  const lockAddress = hasSaved('address');

  useEffect(() => {
    const patient = prefillQuery.data;
    if (patient && prefilledRef.current !== String(patient.id)) {
      prefilledRef.current = String(patient.id);
      setSelected(patient);
      reset({ ...emptyBooking(), ...fromPatient(patient) });
    }
  }, [prefillQuery.data, reset]);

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
  const confirmBooking = async (paymentMethod) => {
    if (!pending) return;
    try {
      await mutation.mutateAsync({ ...toPayload(toBookingPayload(pending, selected?.id)), paymentMethod });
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
          <div className="sm:col-span-6 md:col-span-4 lg:col-span-4">
            <PhoneInput field={phoneField} error={errorOf('phone')} onRandom={randomPhone} />
          </div>
          <TextField
            label="Patient name"
            required
            autoComplete="off"
            placeholder="Full name"
            readOnly={lockName}
            tabIndex={lockName ? -1 : undefined}
            className="sm:col-span-6 md:col-span-5 lg:col-span-5"
            error={errorOf('fullName')}
            {...register('fullName')}
          />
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
                className="sm:col-span-12 md:col-span-3 lg:col-span-3"
                error={errorOf('appointmentDate')}
              />
            )}
          />
        </div>

        <PatientMatches phone={watch('phone')} selectedId={selected?.id} onSelect={choose} onNew={startNew} />
        {selected && <SelectedBanner patient={selected} />}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <TextField
            label="Weight (kg)"
            type="number"
            step="0.01"
            min="0.1"
            max="500"
            inputMode="decimal"
            placeholder="e.g. 12.5"
            className="sm:col-span-6 lg:col-span-3"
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
            className="sm:col-span-6 lg:col-span-3"
            error={errorOf('temperatureF')}
            {...register('temperatureF')}
          />
          <div className="sm:col-span-12 lg:col-span-6">
            <SegmentedField label="Sex" required readOnly={lockGender} options={GENDER_OPTIONS} error={errorOf('gender')} {...register('gender')} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <TextField
            label="Parent name"
            required
            autoComplete="off"
            maxLength={100}
            readOnly={lockParent}
            tabIndex={lockParent ? -1 : undefined}
            placeholder="Mother or father name"
            className="lg:col-span-4"
            error={errorOf('emergencyContactName')}
            {...register('emergencyContactName')}
          />
          <div className="lg:col-span-8">
            <Controller
              name="dateOfBirth"
              control={control}
              render={({ field }) => <AgeInput compact readOnly={lockDob} value={field.value} onChange={field.onChange} error={errorOf('dateOfBirth')} />}
            />
          </div>
        </div>

        <TextField
          label="Address"
          required
          maxLength={50}
          readOnly={lockAddress}
          tabIndex={lockAddress ? -1 : undefined}
          labelRight={`${(watch('address') || '').length}/50`}
          placeholder="House, street or area (max 50 chars)"
          error={errorOf('address')}
          {...register('address')}
        />

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <VisitSummary patientId={selected?.id} date={appointmentDate} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:shrink-0 sm:flex-row">
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            <Button type="submit" icon={CalendarPlus} loading={form.saving} disabled={bookingBlocked} className="sm:min-w-40">Book appointment</Button>
          </div>
        </div>

        {(activeIpdId || openAppt) && (
          <ConflictBanner
            patientName={selected?.fullName}
            activeIpdId={activeIpdId}
            activeIpdCode={activeIpdCode}
            openAppt={openAppt}
            marking={markMissed.isPending}
            onMarkMissed={() => openAppt && markMissed.mutate(openAppt.id)}
          />
        )}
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
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const preview = useQuery({
    queryKey: [appointmentsApi.key, 'preview', selected?.id, pending?.appointmentDate],
    queryFn: () => appointmentsApi.preview({ patientId: selected?.id, date: pending?.appointmentDate }),
    enabled: Boolean(pending?.appointmentDate),
  });
  const visit = preview.data;
  const isPaid = visit && visit.type !== 'FOLLOW_UP' && Number(visit.fee || 0) > 0;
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
          <Button icon={Check} loading={saving} onClick={() => onConfirm(paymentMethod)}>Confirm & book</Button>
        </>
      )}
    >
      {pending && (
        <div className="space-y-4">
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
              { label: 'Parent name', value: pending.emergencyContactName || '—' },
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
          {isPaid && (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-1.5 text-xs font-medium text-slate-600">Fee collection mode (default Cash)</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaymentMethod(opt.value)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                      paymentMethod === opt.value
                        ? 'border-brand-700 bg-brand-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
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
      <span>Existing patient: <strong>{patient.fullName}</strong> ({patient.patientCode}). Existing details are read-only here (only missing fields can be filled; edit in Patients).</span>
    </p>
  );
}

function ConflictBanner({ patientName, activeIpdId, activeIpdCode, openAppt, marking, onMarkMissed }) {
  const isPastOpen = Boolean(openAppt && openAppt.appointmentDate < isoDate());
  const visitKind = openAppt?.type === 'FOLLOW_UP' ? 'follow-up' : 'appointment';

  return (
    <div role="alert" className="flex flex-col gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
        <div className="min-w-0">
          {activeIpdId ? (
            <>
              <p className="font-semibold">{patientName} is currently admitted in IPD ({activeIpdCode})</p>
              <p className="text-xs text-amber-800">Discharge the current IPD admission before booking a new OPD visit.</p>
            </>
          ) : isPastOpen ? (
            <>
              <p className="font-semibold">
                {patientName} has an unclosed waiting {visitKind} from {formatDate(openAppt.appointmentDate)} (Token {openAppt.tokenNumber} · {openAppt.appointmentCode})
              </p>
              <p className="text-xs text-amber-800">
                Mark that missed visit as No-show to immediately book a new appointment today.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold">
                {patientName} already has a waiting {visitKind} on {formatDate(openAppt.appointmentDate)} (Token {openAppt.tokenNumber} · {openAppt.appointmentCode})
              </p>
              <p className="text-xs text-amber-800">
                Complete or delete the active waiting booking before creating another one.
              </p>
            </>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {activeIpdId && (
          <Button size="sm" variant="secondary" to={`/ipd/${activeIpdId}`}>View admission</Button>
        )}
        {!activeIpdId && isPastOpen && (
          <Button size="sm" loading={marking} onClick={onMarkMissed}>Mark missed (no-show)</Button>
        )}
        {!activeIpdId && openAppt && !isPastOpen && (
          <Button size="sm" variant="secondary" to={`/appointments?view=${openAppt.id}`}>View booking</Button>
        )}
      </div>
    </div>
  );
}
