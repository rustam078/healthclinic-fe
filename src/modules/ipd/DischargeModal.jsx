import { useMemo, useRef, useState } from 'react';
import { Controller } from 'react-hook-form';
import { LogOut, Printer } from 'lucide-react';
import { bedsApi, ipdApi, roomsApi, transactionsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { usePrint } from '../../context/PrintContext';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import SearchSelect from '../../components/form/SearchSelect';
import { FormGrid, TextAreaField, TextField } from '../../components/form/Fields';
import { DISCHARGE_CONDITION_OPTIONS, PAYMENT_METHOD_OPTIONS } from '../../utils/options';
import { formatMoney, isoDateTime } from '../../utils/format';
import { dischargeSchema } from './ipdSchema';
import { DischargeSummaryPrint } from './IpdPrints';

function computeRoomTotal(admission, dischargedAt) {
  const stays = admission.stays || [];
  const endDateStr = (dischargedAt || '').slice(0, 10);
  if (!stays.length) {
    const start = admission.admittedAt?.slice(0, 10);
    const days = start && endDateStr ? Math.max(1, Math.round((new Date(endDateStr) - new Date(start)) / 86400000)) : (admission.stayDays || 1);
    return days * Number(admission.dailyCharge || 0);
  }
  const daysArr = stays.map((stay) => {
    const start = stay.startedAt?.slice(0, 10);
    const segEnd = (stay.endedAt || dischargedAt || '').slice(0, 10) || start;
    if (!start || !segEnd) return 0;
    return Math.max(0, Math.round((new Date(segEnd) - new Date(start)) / 86400000));
  });
  if (daysArr.reduce((a, b) => a + b, 0) === 0 && endDateStr) {
    daysArr[daysArr.length - 1] = 1;
  }
  return stays.reduce((sum, stay, idx) => sum + daysArr[idx] * Number(stay.dailyRate || 0), 0);
}

/** Discharge workflow: clinical summary + single-field discount (₹/% toggle, defaults to ₹) + paid settlement. */
export default function DischargeModal({ admission, open, onClose, currency }) {
  return (
    <Modal open={open} onClose={onClose} title={`Discharge & settle bill · ${admission.patientName}`} description={`${admission.ipdCode} · Room ${admission.roomNumber}, Bed ${admission.bedNumber}`} size="xl">
      {open && <DischargeForm admission={admission} onClose={onClose} currency={currency} />}
    </Modal>
  );
}

function DischargeForm({ admission, onClose, currency }) {
  const print = usePrint();
  const printAfterSave = useRef(false);
  const minAt = admission.stays?.[admission.stays.length - 1]?.startedAt || admission.admittedAt;
  const currencyLabel = currency || '₹';

  const [discountMode, setDiscountMode] = useState('AMOUNT');
  const [discountInput, setDiscountInput] = useState('');
  const [discountError, setDiscountError] = useState('');

  const mutation = useApiMutation((body) => ipdApi.post(admission.id, 'discharge', body), {
    success: 'Patient discharged & bill marked paid',
    invalidate: [ipdApi.key, bedsApi.key, roomsApi.key, transactionsApi.key, 'activity', 'dashboard'],
    onSuccess: (dischargedDto) => {
      onClose();
      if (printAfterSave.current && dischargedDto) {
        print({
          type: 'DISCHARGE_SUMMARY',
          content: <DischargeSummaryPrint admission={dischargedDto} currency={currency} />,
        });
      }
    },
  });

  const form = useEntityForm({
    schema: dischargeSchema(minAt),
    defaultValues: {
      dischargedAt: isoDateTime(),
      dischargeCondition: 'RECOVERED',
      dischargeSummary: '',
      discountAmount: '',
      paymentMethod: 'CASH',
      paymentReference: '',
    },
    transform: (values) => ({
      ...values,
      discountAmount: values.discountAmount === '' || values.discountAmount == null ? 0 : Number(values.discountAmount),
    }),
    mutation,
  });
  const { register, control, errorOf, watch, setValue } = form;
  const dischargedAt = watch('dischargedAt');

  const roomTotal = useMemo(() => computeRoomTotal(admission, dischargedAt), [admission, dischargedAt]);
  const serviceTotal = Number(admission.serviceChargesTotal || 0);
  const subtotal = roomTotal + serviceTotal;
  const alreadyPaid = Number(admission.paidAmount || 0);
  const maxDiscount = Math.max(0, subtotal - alreadyPaid);

  const computedDiscountAmount = useMemo(() => {
    if (discountInput === '') return 0;
    const raw = Number(discountInput);
    if (!Number.isFinite(raw) || raw < 0) return 0;
    if (discountMode === 'PERCENT') {
      return Number(((Math.min(100, raw) / 100) * subtotal).toFixed(2));
    }
    return raw;
  }, [discountInput, discountMode, subtotal]);

  const netPayable = Math.max(alreadyPaid, subtotal - computedDiscountAmount);
  const dueAtDischarge = Math.max(0, subtotal - computedDiscountAmount - alreadyPaid);
  const equivLabel = discountInput === ''
    ? null
    : discountMode === 'AMOUNT'
      ? (subtotal > 0 ? `${Math.min(100, Number(((computedDiscountAmount / subtotal) * 100).toFixed(2)))}%` : null)
      : formatMoney(computedDiscountAmount, currency);

  const handleDiscountInput = (val) => {
    setDiscountError('');
    setDiscountInput(val);
    if (val === '') {
      setValue('discountAmount', '', { shouldValidate: true });
      return;
    }
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) {
      setValue('discountAmount', val, { shouldValidate: true });
      return;
    }
    const nextAmt = discountMode === 'PERCENT'
      ? Number(((Math.min(100, num) / 100) * subtotal).toFixed(2))
      : num;
    setValue('discountAmount', String(nextAmt), { shouldValidate: true });
  };

  const switchMode = (nextMode) => {
    if (nextMode === discountMode) return;
    setDiscountError('');
    if (discountInput === '') {
      setDiscountMode(nextMode);
      return;
    }
    if (nextMode === 'PERCENT') {
      const pct = subtotal > 0 ? Math.min(100, Number(((computedDiscountAmount / subtotal) * 100).toFixed(2))) : 0;
      setDiscountInput(String(pct));
    } else {
      setDiscountInput(String(computedDiscountAmount));
    }
    setDiscountMode(nextMode);
  };

  const submitWithPrint = (shouldPrint) => (e) => {
    if (subtotal < alreadyPaid) {
      e.preventDefault();
      setDiscountError(`Total bill (${formatMoney(subtotal, currency)}) cannot be less than already paid (${formatMoney(alreadyPaid, currency)})`);
      return;
    }
    if (discountMode === 'PERCENT' && Number(discountInput) > 100) {
      e.preventDefault();
      setDiscountError('Discount percentage cannot exceed 100%');
      return;
    }
    if (computedDiscountAmount > maxDiscount) {
      e.preventDefault();
      setDiscountError(alreadyPaid > 0
        ? `Max discount allowed is ${formatMoney(maxDiscount, currency)} (${formatMoney(alreadyPaid, currency)} already paid)`
        : `Discount cannot exceed gross total (${formatMoney(subtotal, currency)})`);
      return;
    }
    printAfterSave.current = shouldPrint;
    form.submit(e);
  };

  return (
    <form onSubmit={submitWithPrint(false)} noValidate className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className={`grid grid-cols-2 gap-3 text-sm sm:items-end ${alreadyPaid > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}>
          <div>
            <p className="text-xs text-slate-500">Room & bed</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatMoney(roomTotal, currency)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Services & tests</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatMoney(serviceTotal, currency)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Gross total</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatMoney(subtotal, currency)}</p>
          </div>
          {alreadyPaid > 0 && (
            <div>
              <p className="text-xs text-slate-500">Paid so far</p>
              <p className="mt-1 font-semibold tabular-nums text-emerald-700">{formatMoney(alreadyPaid, currency)}</p>
            </div>
          )}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">
                Discount{equivLabel ? ` (${equivLabel})` : ''}
              </label>
              <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => switchMode('AMOUNT')}
                  className={`rounded px-1.5 py-0.5 transition ${discountMode === 'AMOUNT' ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {currencyLabel}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('PERCENT')}
                  className={`rounded px-1.5 py-0.5 transition ${discountMode === 'PERCENT' ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  %
                </button>
              </div>
            </div>
            <input
              type="number"
              min="0"
              step="any"
              value={discountInput}
              onChange={(e) => handleDiscountInput(e.target.value)}
              placeholder={discountMode === 'PERCENT' ? '0 %' : `0 ${currencyLabel}`}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
        </div>

        {(discountError || errorOf('discountAmount')) && (
          <p className="mt-2 text-xs font-medium text-rose-700">{discountError || errorOf('discountAmount')}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
          <div>
            <span className="text-xs font-medium text-emerald-900">
              {alreadyPaid > 0
                ? (dueAtDischarge > 0 ? `Due at discharge (Net bill ${formatMoney(netPayable, currency)})` : 'Settled in full by interim payments')
                : 'Net payable · Marked Paid on discharge'}
            </span>
          </div>
          <span className="text-lg font-bold tabular-nums text-emerald-900">{formatMoney(dueAtDischarge, currency)}</span>
        </div>
      </div>

      <FormGrid>
        <TextField label="Discharged on" type="datetime-local" required error={errorOf('dischargedAt')} {...register('dischargedAt')} />
        <Controller
          name="dischargeCondition"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Condition at discharge" required searchable={false} options={DISCHARGE_CONDITION_OPTIONS} value={field.value} onChange={field.onChange} error={errorOf('dischargeCondition')} />
          )}
        />
        <Controller
          name="paymentMethod"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Payment method" required searchable={false} options={PAYMENT_METHOD_OPTIONS} value={field.value} onChange={field.onChange} error={errorOf('paymentMethod')} />
          )}
        />
        <TextField label="Payment reference (optional)" placeholder="UPI / Transaction / Receipt ID" error={errorOf('paymentReference')} {...register('paymentReference')} />
        <TextAreaField label="Discharge summary" required rows={3} className="sm:col-span-2" placeholder="Diagnosis, treatment given and condition at discharge" error={errorOf('dischargeSummary')} {...register('dischargeSummary')} />
      </FormGrid>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="button" variant="secondary" icon={Printer} loading={form.saving} onClick={submitWithPrint(true)}>Discharge & print</Button>
        <Button type="submit" icon={LogOut} loading={form.saving}>Discharge patient</Button>
      </div>
    </form>
  );
}
