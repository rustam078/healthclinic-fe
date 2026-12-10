import { Controller } from 'react-hook-form';
import { Save } from 'lucide-react';
import { patientsApi } from '../../api/endpoints';
import { useSave } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import {
  RandomPhoneButton, SegmentedField, SelectField, TextField,
} from '../../components/form/Fields';
import Button from '../../components/ui/Button';
import { BLOOD_GROUP_OPTIONS, GENDER_OPTIONS } from '../../utils/options';
import { digitsOnlyInput } from '../../utils/validation';
import { statusOptions } from '../../utils/status';
import { randomIndianMobile } from '../../utils/format';
import AgeInput from '../../components/form/AgeInput';
import { patientSchema, toPatientForm } from './patientSchema';

/**
 * Patient registration / edit form. `compact` hides optional contact/medical fields
 * (used when registering a patient quickly from admission screens).
 */
export default function PatientForm({ patient, initialValues, onSaved, onCancel, compact = false }) {
  const mutation = useSave(patientsApi, patient?.id, { onSuccess: onSaved });
  const form = useEntityForm({ schema: patientSchema, defaultValues: toPatientForm(patient, initialValues), mutation });
  const { register, errorOf, setValue } = form;
  const randomPhone = () => setValue('phone', randomIndianMobile(), { shouldValidate: true, shouldDirty: true });

  return (
    <form onSubmit={form.submit} noValidate className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <TextField
          label="Full name"
          required
          data-autofocus
          autoComplete="off"
          placeholder="Full name"
          className={compact ? 'sm:col-span-6' : 'sm:col-span-6 lg:col-span-7'}
          error={errorOf('fullName')}
          {...register('fullName')}
        />
        <TextField
          label="Mobile number"
          required
          type="tel"
          inputMode="numeric"
          maxLength={20}
          placeholder="10-digit mobile"
          onInput={digitsOnlyInput}
          className={compact ? 'sm:col-span-6' : 'sm:col-span-6 lg:col-span-5'}
          error={errorOf('phone')}
          {...register('phone')}
          trailing={<RandomPhoneButton onClick={randomPhone} />}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className={compact ? 'sm:col-span-12' : (patient ? 'sm:col-span-7 lg:col-span-5' : 'sm:col-span-7 lg:col-span-6')}>
          <SegmentedField label="Gender" required options={GENDER_OPTIONS} error={errorOf('gender')} {...register('gender')} />
        </div>
        {!compact && (
          <SelectField
            label="Blood group"
            placeholder="Not known"
            options={BLOOD_GROUP_OPTIONS}
            className={patient ? 'sm:col-span-5 lg:col-span-4' : 'sm:col-span-5 lg:col-span-6'}
            error={errorOf('bloodGroup')}
            {...register('bloodGroup')}
          />
        )}
        {patient && (
          <SelectField
            label="Status"
            options={statusOptions('patient')}
            className="sm:col-span-12 lg:col-span-3"
            error={errorOf('status')}
            {...register('status')}
          />
        )}
      </div>

      <Controller
        name="dateOfBirth"
        control={form.control}
        render={({ field }) => <AgeInput compact value={field.value} onChange={field.onChange} error={errorOf('dateOfBirth')} />}
      />

      {!compact && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <TextField
              label="Address"
              placeholder="House, street or area"
              className="lg:col-span-6"
              error={errorOf('address')}
              {...register('address')}
            />
            <TextField
              label="Known allergies"
              placeholder="Drug or food allergies (if any)"
              className="lg:col-span-6"
              error={errorOf('allergies')}
              {...register('allergies')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <TextField
              label="Emergency contact name"
              placeholder="Relative or guardian name"
              className="lg:col-span-6"
              error={errorOf('emergencyContactName')}
              {...register('emergencyContactName')}
            />
            <TextField
              label="Emergency contact phone"
              type="tel"
              inputMode="numeric"
              maxLength={20}
              placeholder="10-digit mobile"
              onInput={digitsOnlyInput}
              className="lg:col-span-6"
              error={errorOf('emergencyContactPhone')}
              {...register('emergencyContactPhone')}
            />
          </div>
        </>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" icon={Save} loading={form.saving}>{patient ? 'Save changes' : 'Register patient'}</Button>
      </div>
    </form>
  );
}
