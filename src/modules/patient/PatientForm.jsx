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

/** Patient registration and edit form. */
export default function PatientForm({ patient, initialValues, onSaved, onCancel }) {
  const mutation = useSave(patientsApi, patient?.id, { onSuccess: onSaved });
  const form = useEntityForm({ schema: patientSchema, defaultValues: toPatientForm(patient, initialValues), mutation });
  const { register, errorOf, setValue, watch } = form;
  const randomPhone = () => setValue('phone', randomIndianMobile(), { shouldValidate: true, shouldDirty: true });
  const addressValue = watch('address') || '';

  return (
    <form onSubmit={form.submit} noValidate className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <TextField
          label="Patient name"
          required
          data-autofocus
          autoComplete="off"
          placeholder="Full name"
          className="sm:col-span-6 lg:col-span-4"
          error={errorOf('fullName')}
          {...register('fullName')}
        />
        <TextField
          label="Parent name"
          required
          autoComplete="off"
          maxLength={100}
          placeholder="Mother or father name"
          className="sm:col-span-6 lg:col-span-4"
          error={errorOf('emergencyContactName')}
          {...register('emergencyContactName')}
        />
        <TextField
          label="Mobile number"
          required
          type="tel"
          inputMode="numeric"
          maxLength={20}
          placeholder="10-digit mobile"
          onInput={digitsOnlyInput}
          className="sm:col-span-12 lg:col-span-4"
          error={errorOf('phone')}
          {...register('phone')}
          trailing={<RandomPhoneButton onClick={randomPhone} />}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Controller
            name="dateOfBirth"
            control={form.control}
            render={({ field }) => <AgeInput compact required value={field.value} onChange={field.onChange} error={errorOf('dateOfBirth')} />}
          />
        </div>
        <div className="lg:col-span-4">
          <SegmentedField label="Gender" required options={GENDER_OPTIONS} error={errorOf('gender')} {...register('gender')} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <SelectField
          label="Blood group"
          placeholder="Not known"
          options={BLOOD_GROUP_OPTIONS}
          className="sm:col-span-5 lg:col-span-3"
          error={errorOf('bloodGroup')}
          {...register('bloodGroup')}
        />
        <TextField
          label="Emergency contact"
          type="tel"
          inputMode="numeric"
          maxLength={20}
          placeholder="10-digit mobile"
          onInput={digitsOnlyInput}
          className="sm:col-span-7 lg:col-span-4"
          error={errorOf('emergencyContactPhone')}
          {...register('emergencyContactPhone')}
        />
        <TextField
          label="Address"
          required
          maxLength={50}
          labelRight={`${addressValue.length}/50`}
          placeholder="House, street or area (max 50 chars)"
          className="sm:col-span-12 lg:col-span-5"
          error={errorOf('address')}
          {...register('address')}
        />
      </div>

      {patient && (
        <SelectField
          label="Status"
          options={statusOptions('patient')}
          className="sm:max-w-xs"
          error={errorOf('status')}
          {...register('status')}
        />
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" icon={Save} loading={form.saving}>{patient ? 'Save changes' : 'Register patient'}</Button>
      </div>
    </form>
  );
}
