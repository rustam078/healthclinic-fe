import { ArrowLeftRight } from 'lucide-react';
import { Controller } from 'react-hook-form';
import { bedsApi, ipdApi, roomsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useBedOptions } from '../../hooks/useLookups';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import SearchSelect from '../../components/form/SearchSelect';
import { TextField } from '../../components/form/Fields';
import { formatMoney, isoDateTime, labelize } from '../../utils/format';
import { transferSchema } from './ipdSchema';

/** Shifts an admitted patient to a different room/bed and snapshots the new daily rate from transfer time. */
export default function TransferBedModal({ admission, open, onClose, currency }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Shift bed · ${admission.patientName}`}
      description={`${admission.ipdCode} · Currently in Room ${admission.roomNumber}, Bed ${admission.bedNumber} (${labelize(admission.roomType)} · ${formatMoney(admission.dailyCharge, currency)}/day)`}
      size="lg"
    >
      {open && <TransferBedForm admission={admission} onClose={onClose} />}
    </Modal>
  );
}

function TransferBedForm({ admission, onClose }) {
  const beds = useBedOptions();
  const currentStayStart = admission.stays?.[admission.stays.length - 1]?.startedAt || admission.admittedAt;
  const mutation = useApiMutation((body) => ipdApi.post(admission.id, 'transfer', body), {
    success: 'Patient shifted to new bed',
    invalidate: [ipdApi.key, bedsApi.key, roomsApi.key, 'activity', 'dashboard'],
    onSuccess: onClose,
  });
  const form = useEntityForm({
    schema: transferSchema(admission.bedId, currentStayStart),
    defaultValues: { bedId: '', transferredAt: isoDateTime(), note: '' },
    mutation,
  });
  const { register, control, errorOf } = form;

  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <Controller
            name="bedId"
            control={control}
            render={({ field }) => (
              <SearchSelect
                label="New room / bed"
                required
                loading={beds.isLoading}
                placeholder="Search available room or bed"
                searchPlaceholder="Search ICU, general, room, bed…"
                groups={beds.options}
                value={field.value}
                onChange={field.onChange}
                error={errorOf('bedId')}
                hint={beds.empty ? 'No free beds currently available.' : undefined}
              />
            )}
          />
        </div>
        <TextField
          label="Shifted on"
          type="datetime-local"
          required
          className="sm:col-span-5"
          error={errorOf('transferredAt')}
          {...register('transferredAt')}
        />
      </div>

      <TextField
        label="Reason / transfer note"
        placeholder="e.g. Condition improved, shifted from ICU to General"
        error={errorOf('note')}
        {...register('note')}
      />

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" icon={ArrowLeftRight} loading={form.saving} disabled={beds.empty}>Shift bed</Button>
      </div>
    </form>
  );
}
