import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { z } from 'zod';
import { Activity, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { ipdServicesApi } from '../../api/endpoints';
import { useList, useSave } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { EmptyState, QueryState } from '../../components/ui/States';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import SearchSelect from '../../components/form/SearchSelect';
import { CheckboxField, FormGrid, TextField } from '../../components/form/Fields';
import { money, requiredChoice, requiredText } from '../../utils/validation';
import { BILLING_UNIT_OPTIONS, CHARGE_CATEGORY_OPTIONS } from '../../utils/options';
import { formatMoney, labelize } from '../../utils/format';
import { useMasterCrud } from './useMasterCrud';

const serviceSchema = z.object({
  name: requiredText('Service name', 120),
  category: requiredChoice('Category'),
  billingUnit: requiredChoice('Billing unit'),
  unitPrice: money('Rate'),
  active: z.boolean(),
});

const UNIT_SHORT = { PER_HOUR: '/hr', PER_DAY: '/day', PER_UNIT: '/unit', FIXED: '' };
const UNIT_LABEL = { PER_HOUR: 'Per hour', PER_DAY: 'Per day', PER_UNIT: 'Per unit', FIXED: 'One-time' };

/** Master catalog of billable IPD services (Oxygen/hr, Ventilator/day, Nebulizer, etc.). */
export default function IpdServicesSection() {
  const { can } = useAuth();
  const canWrite = can('SETTINGS', 'WRITE');
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const [search, setSearch] = useState('');
  const query = useList(ipdServicesApi, { size: 100, search });
  const crud = useMasterCrud(ipdServicesApi, { noun: 'IPD service' });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter IPD services…"
          className="h-9 w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        />
        {canWrite && <Button icon={Plus} onClick={crud.openNew}>Add service</Button>}
      </div>

      <QueryState
        query={query}
        isEmpty={(page) => page.content.length === 0}
        empty={<Card><EmptyState icon={Activity} title="No IPD services configured" message="Add hourly, daily, per-unit, or one-time services such as Oxygen support or Ventilator." /></Card>}
      >
        {(page) => (
          <Card>
            <CardHeader title="IPD service catalog" subtitle="Select these while managing an admitted patient to record hourly, daily, per-unit, or one-time charges" />
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/60 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5">Service</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Billing basis</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                      <th className="px-4 py-2.5">Status</th>
                      {canWrite && <th className="px-4 py-2.5 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {page.content.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{labelize(item.category)}</td>
                        <td className="px-4 py-2.5 text-slate-600">{UNIT_LABEL[item.billingUnit] || labelize(item.billingUnit)}</td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums text-slate-900">
                          {formatMoney(item.unitPrice, currency)}<span className="text-xs font-normal text-slate-500">{UNIT_SHORT[item.billingUnit] || ''}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${item.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                            {item.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        {canWrite && (
                          <td className="px-4 py-2.5 text-right">
                            <span className="inline-flex gap-1">
                              <Button size="sm" variant="ghost" onClick={() => crud.openEdit(item)} aria-label={`Edit ${item.name}`}><Pencil className="size-4" /></Button>
                              <Button size="sm" variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => crud.askDelete(item)} aria-label={`Remove ${item.name}`}><Trash2 className="size-4" /></Button>
                            </span>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        )}
      </QueryState>

      <Modal open={Boolean(crud.editing)} onClose={crud.close} title={crud.editing?.id ? `Edit ${crud.editing.name}` : 'Add IPD service'}>
        {crud.editing && <ServiceForm item={crud.editing.id ? crud.editing : null} onDone={crud.close} />}
      </Modal>
      {crud.deleteDialog}
    </div>
  );
}

function ServiceForm({ item, onDone }) {
  const mutation = useSave(ipdServicesApi, item?.id, { onSuccess: onDone });
  const form = useEntityForm({
    schema: serviceSchema,
    defaultValues: {
      name: item?.name || '',
      category: item?.category || 'SERVICE',
      billingUnit: item?.billingUnit || 'PER_HOUR',
      unitPrice: item?.unitPrice ?? '',
      active: item?.active ?? true,
    },
    mutation,
  });
  const { register, control, errorOf } = form;
  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <FormGrid>
        <TextField label="Service name" required placeholder="e.g. Oxygen Support" className="sm:col-span-2" error={errorOf('name')} {...register('name')} />
        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Category" required searchable={false} options={CHARGE_CATEGORY_OPTIONS} value={field.value} onChange={field.onChange} error={errorOf('category')} />
          )}
        />
        <Controller
          name="billingUnit"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Billing basis" required searchable={false} options={BILLING_UNIT_OPTIONS} value={field.value} onChange={field.onChange} error={errorOf('billingUnit')} />
          )}
        />
        <TextField label="Unit rate" required type="number" min="0" step="any" placeholder="e.g. 150" error={errorOf('unitPrice')} {...register('unitPrice')} />
      </FormGrid>
      <CheckboxField label="Active" hint="Inactive services remain in past bills but cannot be selected for new charges" {...register('active')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.saving}>Save</Button>
      </div>
    </form>
  );
}
