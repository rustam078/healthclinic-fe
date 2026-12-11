import { useEffect, useMemo, useState } from 'react';
import { IndianRupee } from 'lucide-react';
import { ipdApi, transactionsApi } from '../../api/endpoints';
import { useApiMutation, useList } from '../../hooks/useResource';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import SearchSelect from '../../components/form/SearchSelect';
import { TextField } from '../../components/form/Fields';
import { PAYMENT_METHOD_OPTIONS } from '../../utils/options';
import { formatMoney, isoDateTime } from '../../utils/format';

/**
 * Collect an interim IPD payment against an admitted patient.
 * Pass `admission` to lock to one patient (from IpdDetailPage), or omit it (from RevenuePage)
 * to search and select from all currently admitted patients by name, mobile, patient ID, or IPD no.
 */
export default function CollectIpdPaymentModal({ open, onClose, admission = null, currency }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={admission ? `Collect payment · ${admission.patientName}` : 'Collect IPD payment'}
      description={admission ? `${admission.ipdCode} · Room ${admission.roomNumber}, Bed ${admission.bedNumber}` : 'Search an admitted patient by name, mobile, patient ID, or IPD no.'}
      size="lg"
    >
      {open && <CollectPaymentForm admission={admission} onClose={onClose} currency={currency} />}
    </Modal>
  );
}

function CollectPaymentForm({ admission, onClose, currency }) {
  const admittedQuery = useList(ipdApi, { status: 'ADMITTED', size: 200 }, { enabled: !admission });
  const admittedList = admittedQuery.data?.content || [];

  const [selectedId, setSelectedId] = useState(admission ? String(admission.id) : '');
  const [amountStr, setAmountStr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [paidAt, setPaidAt] = useState(() => isoDateTime());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (admission) setSelectedId(String(admission.id));
  }, [admission]);

  const target = useMemo(() => {
    if (admission) return admission;
    return admittedList.find((item) => String(item.id) === String(selectedId)) || null;
  }, [admission, admittedList, selectedId]);

  const options = useMemo(
    () => admittedList.map((item) => {
      const bal = Number(item.balanceDue ?? Math.max(0, Number(item.subtotalAmount || 0) - Number(item.paidAmount || 0)));
      return {
        value: String(item.id),
        label: item.patientName,
        sublabel: `${item.patientPhone || '—'} · ${item.patientCode} · ${item.ipdCode} · Rm ${item.roomNumber}`,
        badge: `Due ${formatMoney(bal, currency)}`,
        badgeClass: bal > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800',
        searchText: `${item.patientName} ${item.patientPhone || ''} ${item.patientCode} ${item.ipdCode} room ${item.roomNumber}`,
      };
    }),
    [admittedList, currency],
  );

  const mutation = useApiMutation(
    (payload) => ipdApi.collectPayment(target.id, payload),
    {
      success: (updated) => `Payment recorded for ${updated.patientName}`,
      invalidate: [ipdApi.key, transactionsApi.key, 'activity', 'dashboard'],
      onSuccess: onClose,
    },
  );

  const roomTotal = Number(target?.roomChargesTotal ?? target?.estimatedCharges ?? 0);
  const serviceTotal = Number(target?.serviceChargesTotal ?? 0);
  const subtotal = Number(target?.subtotalAmount ?? (roomTotal + serviceTotal));
  const paidSoFar = Number(target?.paidAmount ?? 0);
  const balanceDue = Math.max(0, Number(target?.balanceDue ?? (subtotal - paidSoFar)));

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!target) {
      setError('Select an admitted patient first.');
      return;
    }
    if (balanceDue <= 0) {
      setError('This admission has no pending bill balance right now.');
      return;
    }
    const amt = Number(amountStr);
    if (!amountStr || !Number.isFinite(amt) || amt <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }
    if (amt > balanceDue) {
      setError(`Payment cannot exceed current remaining balance (${formatMoney(balanceDue, currency)}).`);
      return;
    }
    if (paidAt && target.admittedAt && paidAt < target.admittedAt.slice(0, 16)) {
      setError('Payment date & time cannot be before admission time.');
      return;
    }
    mutation.mutate({
      amount: amt,
      paymentMethod,
      paymentReference: paymentReference.trim() || undefined,
      paidAt: paidAt || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {!admission && (
        <SearchSelect
          label="Admitted patient"
          required
          loading={admittedQuery.isPending}
          placeholder="Search name, mobile, patient ID, or IPD no."
          searchPlaceholder="Type name, 10-digit mobile, PAT-, IPD-…"
          options={options}
          value={selectedId}
          onChange={(val) => {
            setSelectedId(val);
            setAmountStr('');
            setError('');
          }}
          hint={!admittedQuery.isPending && options.length === 0 ? 'No patients are currently admitted.' : undefined}
        />
      )}

      {target && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500">Current bill</p>
              <p className="mt-0.5 font-semibold tabular-nums text-slate-900">{formatMoney(subtotal, currency)}</p>
              <p className="text-[11px] text-slate-500">Rm {formatMoney(roomTotal, currency)} + Svc {formatMoney(serviceTotal, currency)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Paid so far</p>
              <p className="mt-0.5 font-semibold tabular-nums text-emerald-700">{formatMoney(paidSoFar, currency)}</p>
            </div>
            <div className="col-span-2 sm:text-right">
              <p className="text-xs text-slate-500">Balance due (Max payable)</p>
              <p className={`mt-0.5 text-base font-bold tabular-nums ${balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {formatMoney(balanceDue, currency)}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-6">
          <div className="mb-1 flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700">
              Amount ({currency || '₹'})<span className="ml-0.5 text-rose-600">*</span>
            </label>
            {target && balanceDue > 0 && (
              <button
                type="button"
                onClick={() => { setAmountStr(String(balanceDue)); setError(''); }}
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                Full due ({formatMoney(balanceDue, currency)})
              </button>
            )}
          </div>
          <input
            type="number"
            min="0"
            step="any"
            value={amountStr}
            onChange={(e) => { setAmountStr(e.target.value); setError(''); }}
            disabled={!target || balanceDue <= 0}
            placeholder={target ? `Up to ${balanceDue}` : 'Select patient first'}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50"
          />
        </div>
        <div className="sm:col-span-6">
          <SearchSelect
            label="Payment method"
            required
            searchable={false}
            options={PAYMENT_METHOD_OPTIONS}
            value={paymentMethod}
            onChange={setPaymentMethod}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <TextField
          label="Paid on"
          type="datetime-local"
          className="sm:col-span-5"
          value={paidAt}
          onChange={(e) => { setPaidAt(e.target.value); setError(''); }}
        />
        <TextField
          label="Reference / Txn ID"
          placeholder="UPI / Card / Receipt no."
          maxLength={100}
          className="sm:col-span-7"
          value={paymentReference}
          onChange={(e) => setPaymentReference(e.target.value)}
        />
      </div>

      <TextField
        label="Notes (optional)"
        placeholder="e.g. Advance paid by attendant"
        maxLength={255}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" icon={IndianRupee} loading={mutation.isPending} disabled={!target || balanceDue <= 0}>
          Record payment
        </Button>
      </div>
    </form>
  );
}
