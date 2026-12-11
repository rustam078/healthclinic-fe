import { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ipdApi, ipdServicesApi } from '../../api/endpoints';
import { useApiMutation, useList } from '../../hooks/useResource';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import DateField from '../../components/form/DateField';
import MultiSearchSelect from '../../components/form/MultiSearchSelect';
import SearchSelect from '../../components/form/SearchSelect';
import { BILLING_UNIT_OPTIONS, CHARGE_CATEGORY_OPTIONS } from '../../utils/options';
import { formatMoney, isoDate, labelize } from '../../utils/format';

const UNIT_LABEL = { PER_HOUR: '/hr', PER_DAY: '/day', PER_UNIT: '/unit', FIXED: '' };
const QTY_LABEL = { PER_HOUR: 'Hrs', PER_DAY: 'Days', PER_UNIT: 'Units' };
const CUSTOM_UNIT_OPTIONS = BILLING_UNIT_OPTIONS.map((opt) => ({
  ...opt,
  label: opt.value === 'FIXED' ? 'One-time' : opt.value === 'PER_UNIT' ? 'Per unit' : opt.label,
}));

/** Multi-select IPD catalog services (compact portal dropdown) plus date-wise ad-hoc tests and extra costs. */
export default function AddChargesModal({ admission, open, onClose, currency }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add services & tests · ${admission.patientName}`}
      description={`${admission.ipdCode} · Room ${admission.roomNumber}, Bed ${admission.bedNumber}`}
      size="xl"
    >
      {open && <AddChargesForm admission={admission} onClose={onClose} currency={currency} />}
    </Modal>
  );
}

function AddChargesForm({ admission, onClose, currency }) {
  const servicesQuery = useList(ipdServicesApi, { status: 'ACTIVE', size: 100 });
  const catalog = servicesQuery.data?.content || [];

  const [chargeDate, setChargeDate] = useState(() => isoDate());
  const [selected, setSelected] = useState({});
  const [customRows, setCustomRows] = useState([]);
  const [error, setError] = useState('');

  const mutation = useApiMutation((body) => ipdApi.addChargesBatch(admission.id, body), {
    success: 'Charges added',
    invalidate: [ipdApi.key, 'activity'],
    onSuccess: onClose,
  });

  const catalogOptions = useMemo(
    () => catalog.map((item) => ({
      value: String(item.id),
      label: item.name,
      sublabel: labelize(item.category),
      badge: `${formatMoney(item.unitPrice, currency)}${UNIT_LABEL[item.billingUnit] || ''}`,
      searchText: `${item.name} ${item.category} ${item.billingUnit}`,
    })),
    [catalog, currency],
  );

  const selectedIds = useMemo(() => Object.keys(selected), [selected]);
  const selectedServices = useMemo(
    () => selectedIds.map((id) => catalog.find((s) => String(s.id) === String(id))).filter(Boolean),
    [selectedIds, catalog],
  );

  const toggleService = (id) => {
    setError('');
    const key = String(id);
    setSelected((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = { qty: '1', notes: '' };
      return next;
    });
  };

  const updateSelectedQty = (id, qty) => {
    setError('');
    setSelected((prev) => ({ ...prev, [String(id)]: { ...prev[String(id)], qty } }));
  };

  const addCustomRow = () => {
    setError('');
    setCustomRows((prev) => [
      ...prev,
      { key: Date.now() + Math.random(), description: '', category: 'TEST', billingUnit: 'FIXED', unitPrice: '', quantity: '1', notes: '' },
    ]);
  };

  const updateCustomRow = (idx, field, value) => {
    setError('');
    setCustomRows((prev) => prev.map((row, i) => {
      if (i !== idx) return row;
      if (field === 'billingUnit' && value === 'FIXED') {
        return { ...row, billingUnit: value, quantity: '1' };
      }
      return { ...row, [field]: value };
    }));
  };

  const removeCustomRow = (idx) => {
    setCustomRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const { previewItems, previewTotal } = useMemo(() => {
    const items = [];
    selectedServices.forEach((svc) => {
      const entry = selected[String(svc.id)];
      if (!entry) return;
      const qty = svc.billingUnit === 'FIXED' ? 1 : Number(entry.qty);
      items.push({
        type: 'catalog',
        serviceItemId: svc.id,
        quantity: Number.isFinite(qty) ? qty : 0,
        unitPrice: Number(svc.unitPrice || 0),
        notes: entry.notes,
      });
    });
    customRows.forEach((row) => {
      const unit = row.billingUnit || 'FIXED';
      const qty = unit === 'FIXED' ? 1 : Number(row.quantity);
      const price = Number(row.unitPrice);
      items.push({
        type: 'custom',
        description: row.description.trim(),
        category: row.category || 'TEST',
        billingUnit: unit,
        quantity: Number.isFinite(qty) ? qty : 0,
        unitPrice: Number.isFinite(price) ? price : NaN,
        rawPrice: row.unitPrice,
        notes: row.notes,
      });
    });
    const total = items.reduce((sum, item) => (
      item.quantity > 0 && Number.isFinite(item.unitPrice) && item.unitPrice >= 0
        ? sum + item.quantity * item.unitPrice
        : sum
    ), 0);
    return { previewItems: items, previewTotal: total };
  }, [selectedServices, selected, customRows]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!chargeDate) {
      setError('Select a date for the charges.');
      return;
    }
    if (previewItems.length === 0) {
      setError('Select at least one service or add a test / extra item.');
      return;
    }
    const payloadItems = [];
    for (const item of previewItems) {
      if (item.type === 'catalog') {
        if (!(item.quantity > 0)) {
          setError('Enter a quantity greater than zero for every selected service.');
          return;
        }
        payloadItems.push({ serviceItemId: item.serviceItemId, quantity: item.quantity, notes: item.notes || undefined });
      } else {
        if (!item.description) {
          setError('Enter a description for every test or extra charge row (or remove empty rows).');
          return;
        }
        if (item.rawPrice === '' || !Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
          setError(`Enter a valid price for "${item.description}".`);
          return;
        }
        if (!(item.quantity > 0)) {
          setError(`Quantity must be greater than zero for "${item.description}".`);
          return;
        }
        payloadItems.push({
          description: item.description,
          category: item.category,
          billingUnit: item.billingUnit,
          quantity: item.billingUnit === 'FIXED' ? 1 : item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes || undefined,
        });
      }
    }
    mutation.mutate({ chargeDate, items: payloadItems });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <DateField
            label="Charge date"
            required
            value={chargeDate}
            min={admission.admittedAt?.slice(0, 10)}
            onChange={(v) => { setError(''); setChargeDate(v); }}
          />
        </div>
        <div className="sm:col-span-7">
          <MultiSearchSelect
            label="Catalog services"
            loading={servicesQuery.isPending}
            placeholder="Select hospital services…"
            searchPlaceholder="Search oxygen, nebulizer, ventilator…"
            options={catalogOptions}
            selectedValues={selectedIds}
            onToggle={toggleService}
          />
        </div>
      </div>

      {selectedServices.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Selected services ({selectedServices.length})
            </span>
            <button
              type="button"
              onClick={() => setSelected({})}
              className="text-xs font-medium text-slate-500 hover:text-rose-600"
            >
              Clear all
            </button>
          </div>
          <div className="max-h-48 divide-y divide-slate-200/70 overflow-y-auto">
            {selectedServices.map((item) => {
              const isFixed = item.billingUnit === 'FIXED';
              const qtyVal = selected[String(item.id)]?.qty ?? '1';
              const lineTotal = isFixed
                ? Number(item.unitPrice || 0)
                : (Number(qtyVal) > 0 ? Number(qtyVal) * Number(item.unitPrice || 0) : 0);
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {isFixed
                        ? `${formatMoney(item.unitPrice, currency)} · One-time`
                        : `${formatMoney(item.unitPrice, currency)}${UNIT_LABEL[item.billingUnit] || ''}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isFixed ? (
                      <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        One-time
                      </span>
                    ) : (
                      <label className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span>{QTY_LABEL[item.billingUnit] || 'Qty'}</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={qtyVal}
                          onChange={(e) => updateSelectedQty(item.id, e.target.value)}
                          className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                      </label>
                    )}
                    <span className="w-20 text-right text-sm font-semibold tabular-nums text-slate-900">
                      {formatMoney(lineTotal, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleService(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-slate-200 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tests & custom extra costs</h4>
          <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={addCustomRow}>Add test / extra cost</Button>
        </div>
        {customRows.length === 0 ? (
          <p className="text-xs text-slate-500">Use "Add test / extra cost" for lab tests, scans, medications, or ad-hoc expenses.</p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto pr-0.5">
            {customRows.map((row, idx) => {
              const isFixed = (row.billingUnit || 'FIXED') === 'FIXED';
              const qtyPlaceholder = QTY_LABEL[row.billingUnit] || 'Qty';
              return (
                <div key={row.key} className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-12 sm:items-center">
                  <input
                    type="text"
                    value={row.description}
                    onChange={(e) => updateCustomRow(idx, 'description', e.target.value)}
                    placeholder="Test / cost description (e.g. X-Ray, Staff charge)"
                    maxLength={160}
                    className={`h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 ${isFixed ? 'sm:col-span-4' : 'sm:col-span-3'}`}
                  />
                  <div className={isFixed ? 'sm:col-span-3' : 'sm:col-span-2'}>
                    <SearchSelect
                      searchable={false}
                      options={CHARGE_CATEGORY_OPTIONS}
                      value={row.category}
                      onChange={(val) => updateCustomRow(idx, 'category', val)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <SearchSelect
                      searchable={false}
                      options={CUSTOM_UNIT_OPTIONS}
                      value={row.billingUnit || 'FIXED'}
                      onChange={(val) => updateCustomRow(idx, 'billingUnit', val)}
                    />
                  </div>
                  {!isFixed && (
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.quantity}
                      onChange={(e) => updateCustomRow(idx, 'quantity', e.target.value)}
                      placeholder={qtyPlaceholder}
                      title={qtyPlaceholder}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:col-span-2"
                    />
                  )}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={row.unitPrice}
                    onChange={(e) => updateCustomRow(idx, 'unitPrice', e.target.value)}
                    placeholder={isFixed ? 'Price' : 'Rate'}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:col-span-2"
                  />
                  <div className="flex justify-end sm:col-span-1">
                    <Button type="button" size="sm" variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => removeCustomRow(idx)} aria-label="Remove row">
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-slate-600">
          Adding <span className="font-semibold text-slate-900">{previewItems.length}</span> item{previewItems.length === 1 ? '' : 's'} · Total{' '}
          <span className="font-semibold tabular-nums text-slate-900">{formatMoney(previewTotal, currency)}</span>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" icon={Plus} loading={mutation.isPending}>Save charges</Button>
        </div>
      </div>
    </form>
  );
}
