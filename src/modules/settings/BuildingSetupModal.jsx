import { useMemo, useState } from 'react';
import { z } from 'zod';
import { Building2, Check, Pencil, Plus, Save, Tag, Trash2, X } from 'lucide-react';
import { bedsApi, floorsApi, roomTypesApi, roomsApi } from '../../api/endpoints';
import { useApiMutation, useList, useSave } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import ActionMenu from '../../components/ui/ActionMenu';
import { QueryState } from '../../components/ui/States';
import { CheckboxField, FormGrid, TextField } from '../../components/form/Fields';
import { money, optionalText, requiredText } from '../../utils/validation';
import { formatMoney } from '../../utils/format';
import { useMasterCrud } from './useMasterCrud';
import { defaultFloorName } from './BuildingModals';

const typeSchema = z.object({
  name: requiredText('Room type name', 60),
  defaultDailyCharge: money('Default daily charge'),
  description: optionalText('Description', 160),
  active: z.boolean(),
});

/** Unified modal for building floor generation and custom room type management. */
export default function BuildingSetupModal({ open, initialTab = 'floors', existingNumbers, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Building setup" size="lg">
      {open && <BuildingSetupContent initialTab={initialTab} existingNumbers={existingNumbers} onClose={onClose} />}
    </Modal>
  );
}

function BuildingSetupContent({ initialTab, existingNumbers, onClose }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Building setup sections" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'floors'}
          onClick={() => setTab('floors')}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'floors'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="size-4" aria-hidden />
          <span>Building floors</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'types'}
          onClick={() => setTab('types')}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'types'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Tag className="size-4" aria-hidden />
          <span>Room types</span>
        </button>
      </div>

      {tab === 'floors'
        ? <FloorsGeneratorTab existingNumbers={existingNumbers} onDone={onClose} />
        : <RoomTypesTab />}
    </div>
  );
}

function FloorsGeneratorTab({ existingNumbers, onDone }) {
  const [totalFloors, setTotalFloors] = useState('3');
  const [includeGround, setIncludeGround] = useState(true);
  const [error, setError] = useState('');

  const mutation = useApiMutation((body) => floorsApi.createBuilding(body), {
    success: 'Building floors configured',
    invalidate: [floorsApi.key, roomsApi.key],
    onSuccess: onDone,
  });

  const preview = useMemo(() => {
    const count = Number(totalFloors);
    if (!Number.isInteger(count) || count < 1 || count > 50) return [];
    return Array.from({ length: count }, (_, idx) => {
      const floorNumber = includeGround ? idx : idx + 1;
      return {
        floorNumber,
        name: defaultFloorName(floorNumber),
        exists: existingNumbers.has(floorNumber),
      };
    });
  }, [totalFloors, includeGround, existingNumbers]);

  const newCount = preview.filter((f) => !f.exists).length;

  const handleSubmit = (e) => {
    e.preventDefault();
    const count = Number(totalFloors);
    if (!Number.isInteger(count) || count < 1 || count > 50) {
      setError('Enter total floors between 1 and 50.');
      return;
    }
    setError('');
    mutation.mutate({ totalFloors: count, includeGroundFloor: includeGround });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
        <TextField
          label="Total floors"
          required
          type="number"
          min="1"
          max="50"
          value={totalFloors}
          onChange={(e) => { setError(''); setTotalFloors(e.target.value); }}
        />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Starting level</span>
          <button
            type="button"
            role="switch"
            aria-checked={includeGround}
            onClick={() => setIncludeGround((v) => !v)}
            className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border px-3 text-sm transition ${
              includeGround
                ? 'border-brand-600 bg-brand-50/70 text-brand-900'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
            }`}
          >
            <span className="truncate font-medium">Include Ground Floor (0)</span>
            <span
              className={`inline-flex size-5 shrink-0 items-center justify-center rounded border transition ${
                includeGround
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-slate-300 bg-white'
              }`}
              aria-hidden
            >
              {includeGround && <Check className="size-3.5" />}
            </span>
          </button>
        </div>
      </div>

      {preview.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Building preview
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
              {newCount} new · {preview.length - newCount} existing
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {preview.map((f) => (
              <div
                key={f.floorNumber}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                  f.exists
                    ? 'border-slate-200 bg-white text-slate-500'
                    : 'border-brand-200 bg-brand-50/70 text-brand-900'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  <span className={`inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold ${
                    f.exists ? 'bg-slate-100 text-slate-600' : 'bg-brand-700 text-white'
                  }`}>
                    {f.floorNumber}
                  </span>
                  <span className="truncate">{f.name}</span>
                </span>
                <span className={`shrink-0 text-[10px] font-medium ${f.exists ? 'text-slate-400' : 'text-brand-700'}`}>
                  {f.exists ? 'Exists' : 'New'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Building2} loading={mutation.isPending}>Generate floors</Button>
      </div>
    </form>
  );
}

function RoomTypesTab() {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const query = useList(roomTypesApi, { size: 100 });
  const crud = useMasterCrud(roomTypesApi, { noun: 'Room type', invalidate: [roomsApi.key, bedsApi.key] });
  const [formOpen, setFormOpen] = useState(false);

  const openCreate = () => {
    crud.openNew();
    setFormOpen(true);
  };
  const openEdit = (item) => {
    crud.openEdit(item);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    crud.close();
  };

  return (
    <div className="space-y-4">
      {!formOpen && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">
            {query.data?.content?.length ?? 0} categories
          </span>
          <Button size="sm" icon={Plus} onClick={openCreate}>Add room type</Button>
        </div>
      )}

      {formOpen && crud.editing && (
        <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Tag className="size-4 text-brand-700" aria-hidden />
              {crud.editing.id ? `Edit "${crud.editing.name}"` : 'New room type'}
            </span>
            <button type="button" onClick={closeForm} aria-label="Close form" className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700">
              <X className="size-4" />
            </button>
          </div>
          <RoomTypeForm
            key={crud.editing.id ?? 'new'}
            item={crud.editing.id ? crud.editing : null}
            onDone={closeForm}
          />
        </div>
      )}

      <QueryState query={query} isEmpty={(page) => page.content.length === 0}>
        {(page) => (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Default rate/day</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {page.content.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums text-slate-900">
                      {formatMoney(item.defaultDailyCharge, currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${item.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                        {item.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <ActionMenu
                        label={`Actions for ${item.name}`}
                        items={[
                          { label: 'Edit', icon: Pencil, onClick: () => openEdit(item) },
                          { label: 'Delete', icon: Trash2, danger: true, onClick: () => crud.askDelete(item) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
      {crud.deleteDialog}
    </div>
  );
}

function RoomTypeForm({ item, onDone }) {
  const mutation = useSave(roomTypesApi, item?.id, { invalidate: [roomsApi.key, bedsApi.key], onSuccess: onDone });
  const form = useEntityForm({
    schema: typeSchema,
    defaultValues: {
      name: item?.name || '',
      defaultDailyCharge: item?.defaultDailyCharge ?? '',
      description: item?.description || '',
      active: item?.active ?? true,
    },
    mutation,
  });
  const { register, errorOf } = form;
  return (
    <form onSubmit={form.submit} noValidate className="space-y-3">
      <FormGrid>
        <TextField label="Type name" required placeholder="e.g. NICU, Deluxe" error={errorOf('name')} {...register('name')} />
        <TextField label="Default daily charge" required type="number" min="0" step="0.01" placeholder="0" error={errorOf('defaultDailyCharge')} {...register('defaultDailyCharge')} />
        <TextField label="Description" placeholder="Optional note" className="sm:col-span-2" error={errorOf('description')} {...register('description')} />
      </FormGrid>
      <CheckboxField label="Active" {...register('active')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" size="sm" onClick={onDone}>Cancel</Button>
        <Button type="submit" size="sm" icon={Save} loading={form.saving}>Save type</Button>
      </div>
    </form>
  );
}
