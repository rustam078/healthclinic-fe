import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Save } from 'lucide-react';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useBedOptions } from '../../hooks/useLookups';
import { TextField } from '../../components/form/Fields';
import SearchSelect from '../../components/form/SearchSelect';
import PatientPicker from '../../components/form/PatientPicker';
import Button from '../../components/ui/Button';
import { admissionSchema, toAdmissionForm } from './ipdSchema';

/** Admit a patient, or edit an active admission (patient, bed, admitted date/time, reason). */
export default function AdmissionForm({ admission, patient: initialPatient, lockPatient = false, initialValues, mutation, onCancel }) {
  const [patient, setPatient] = useState(initialPatient || null);
  const form = useEntityForm({
    schema: admissionSchema,
    defaultValues: toAdmissionForm(admission, { ...initialValues, ...(initialPatient?.id && { patientId: String(initialPatient.id) }) }),
    mutation,
  });
  const { register, errorOf, setValue, control } = form;
  const beds = useBedOptions(admission?.bedId);
  const choosePatient = (value) => {
    setPatient(value);
    setValue('patientId', value ? String(value.id) : '', { shouldValidate: Boolean(value) });
  };

  return (
    <form onSubmit={form.submit} noValidate className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-6">
          <PatientPicker
            selected={patient}
            onSelect={choosePatient}
            error={errorOf('patientId')}
            required
            disabled={Boolean(admission) || lockPatient}
          />
        </div>
        <div className="sm:col-span-6">
          <Controller
            name="bedId"
            control={control}
            render={({ field }) => (
              <SearchSelect
                label="Room / bed"
                required
                loading={beds.isLoading}
                placeholder="Search or select room / bed"
                searchPlaceholder="Search floor, room, ICU, general, bed…"
                groups={beds.options}
                value={field.value}
                onChange={field.onChange}
                error={errorOf('bedId')}
                hint={beds.empty ? <NoBeds /> : undefined}
              />
            )}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <TextField
          label="Admitted on"
          type="datetime-local"
          required
          className="sm:col-span-4"
          error={errorOf('admittedAt')}
          {...register('admittedAt')}
        />
        <TextField
          label="Reason for admission"
          required
          placeholder="Primary diagnosis or reason to admit"
          className="sm:col-span-8"
          error={errorOf('reason')}
          {...register('reason')}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.saving}>{admission ? 'Save changes' : 'Admit patient'}</Button>
      </div>
    </form>
  );
}

function NoBeds() {
  return <span className="text-amber-700">No free beds. Free or add beds in <Link to="/ipd?tab=beds" className="underline">Beds</Link>.</span>;
}
