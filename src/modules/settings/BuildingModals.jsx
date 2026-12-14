import { useMemo, useState } from 'react';
import { Controller } from 'react-hook-form';
import { z } from 'zod';
import { Plus, Save, Trash2 } from 'lucide-react';
import { bedsApi, floorsApi, roomsApi } from '../../api/endpoints';
import { useApiMutation, useSave } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import SearchSelect from '../../components/form/SearchSelect';
import { CheckboxField, FormGrid, TextField } from '../../components/form/Fields';
import { intRange, money, optionalText, requiredChoice, requiredText } from '../../utils/validation';
import { formatMoney } from '../../utils/format';

const floorSchema = z.object({
  floorNumber: intRange('Floor number', -10, 200),
  name: requiredText('Floor name', 60),
  notes: optionalText('Notes', 160),
  active: z.boolean(),
});

const roomSchema = z.object({
  floorId: requiredChoice('Floor'),
  roomTypeId: requiredChoice('Room type'),
  roomNumber: requiredText('Room number', 30),
  dailyCharge: money('Daily charge'),
  active: z.boolean(),
});

const bedSchema = z.object({ bedNumber: requiredText('Bed number', 20) });

export function defaultFloorName(floorNumber) {
  if (!Number.isInteger(floorNumber)) return '';
  if (floorNumber === 0) return 'Ground Floor';
  if (floorNumber < 0) return `Basement ${Math.abs(floorNumber)}`;
  const mod100 = floorNumber % 100;
  const suffix = mod100 >= 11 && mod100 <= 13
    ? 'th'
    : ({ 1: 'st', 2: 'nd', 3: 'rd' }[floorNumber % 10] || 'th');
  return `${floorNumber}${suffix} Floor`;
}

/** Add or edit a single floor. */
export function FloorFormModal({ floor, onClose }) {
  const open = Boolean(floor);
  return (
    <Modal open={open} onClose={onClose} title={floor?.id ? `Edit ${floor.name}` : 'Add floor'} size="md">
      {open && <FloorForm key={floor?.id ?? 'new'} floor={floor?.id ? floor : null} onDone={onClose} />}
    </Modal>
  );
}

function FloorForm({ floor, onDone }) {
  const mutation = useSave(floorsApi, floor?.id, { invalidate: [roomsApi.key, bedsApi.key], onSuccess: onDone });
  const form = useEntityForm({
    schema: floorSchema,
    defaultValues: {
      floorNumber: floor?.floorNumber ?? '',
      name: floor?.name || '',
      notes: floor?.notes || '',
      active: floor?.active ?? true,
    },
    mutation,
  });
  const { register, errorOf, setValue, watch } = form;
  const currentName = watch('name');

  const handleNumberChange = (e) => {
    const val = e.target.value;
    if (!floor && val !== '' && !currentName) {
      const n = Number(val);
      if (Number.isInteger(n)) setValue('name', defaultFloorName(n));
    }
  };

  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <FormGrid>
        <TextField
          label="Floor number"
          required
          type="number"
          min="-10"
          max="200"
          placeholder="0 for Ground, 1, 2…"
          error={errorOf('floorNumber')}
          {...register('floorNumber', { onChange: handleNumberChange })}
        />
        <TextField
          label="Floor name"
          required
          placeholder="e.g. Ground Floor, 1st Floor"
          error={errorOf('name')}
          {...register('name')}
        />
        <TextField
          label="Notes / wings"
          placeholder="Optional (e.g. ICU & Pediatric Ward)"
          className="sm:col-span-2"
          error={errorOf('notes')}
          {...register('notes')}
        />
      </FormGrid>
      <CheckboxField label="Active" {...register('active')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.saving}>Save floor</Button>
      </div>
    </form>
  );
}

/** Add one or multiple rooms (with per-room type, bed count, and daily price) onto a floor in one save. */
export function FloorRoomsBatchModal({ floor, roomTypes, onOpenRoomTypes, onClose }) {
  const open = Boolean(floor);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={floor ? `Add rooms · ${floor.name} (Floor ${floor.floorNumber})` : ''}
      size="xl"
    >
      {open && (
        <FloorRoomsBatchForm
          key={floor.id}
          floor={floor}
          roomTypes={roomTypes}
          onOpenRoomTypes={onOpenRoomTypes}
          onDone={onClose}
        />
      )}
    </Modal>
  );
}

function FloorRoomsBatchForm({ floor, roomTypes, onOpenRoomTypes, onDone }) {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol || '₹';
  const activeTypes = useMemo(() => roomTypes.filter((t) => t.active), [roomTypes]);
  const defaultType = activeTypes[0] || roomTypes[0] || null;
  const typeById = useMemo(() => new Map(roomTypes.map((t) => [String(t.id), t])), [roomTypes]);
  const typeOptions = useMemo(
    () => activeTypes.map((t) => ({
      value: String(t.id),
      label: t.name,
      badge: `${formatMoney(t.defaultDailyCharge, currency)}/day`,
    })),
    [activeTypes, currency],
  );

  const blankRow = () => ({
    key: Date.now() + Math.random(),
    roomNumber: '',
    roomTypeId: defaultType ? String(defaultType.id) : '',
    bedCount: '1',
    dailyCharge: defaultType ? String(defaultType.defaultDailyCharge ?? 0) : '0',
    priceTouched: false,
    active: true,
  });

  const [rows, setRows] = useState(() => [blankRow()]);
  const [error, setError] = useState('');

  const mutation = useApiMutation((body) => floorsApi.addRoomsBatch(floor.id, body), {
    success: (created) => `Added ${created.length} room${created.length === 1 ? '' : 's'} to ${floor.name}`,
    invalidate: [floorsApi.key, roomsApi.key, bedsApi.key],
    onSuccess: onDone,
  });

  const updateRow = (idx, field, value) => {
    setError('');
    setRows((prev) => prev.map((row, i) => {
      if (i !== idx) return row;
      if (field === 'roomTypeId') {
        const chosen = typeById.get(String(value));
        return {
          ...row,
          roomTypeId: value,
          dailyCharge: !row.priceTouched && chosen ? String(chosen.defaultDailyCharge ?? 0) : row.dailyCharge,
        };
      }
      if (field === 'dailyCharge') {
        return { ...row, dailyCharge: value, priceTouched: true };
      }
      return { ...row, [field]: value };
    }));
  };

  const addRow = () => {
    setError('');
    setRows((prev) => [...prev, blankRow()]);
  };

  const removeRow = (idx) => {
    setError('');
    setRows((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const totalBeds = rows.reduce((sum, r) => {
    const n = Number(r.bedCount);
    return Number.isInteger(n) && n > 0 ? sum + n : sum;
  }, 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const seen = new Set();
    const payload = [];
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      const num = r.roomNumber.trim();
      if (!num) {
        setError(`Enter a room number for row ${i + 1}.`);
        return;
      }
      if (num.length > 30) {
        setError(`Room number "${num}" must be at most 30 characters.`);
        return;
      }
      const key = num.toLowerCase();
      if (seen.has(key)) {
        setError(`Duplicate room number "${num}" in list.`);
        return;
      }
      seen.add(key);
      if (!r.roomTypeId) {
        setError(`Select a room type for room "${num}".`);
        return;
      }
      const beds = Number(r.bedCount);
      if (!Number.isInteger(beds) || beds < 0 || beds > 50) {
        setError(`Beds for room "${num}" must be a whole number between 0 and 50.`);
        return;
      }
      const charge = Number(r.dailyCharge);
      if (r.dailyCharge === '' || !Number.isFinite(charge) || charge < 0) {
        setError(`Enter a valid daily charge (0 or more) for room "${num}".`);
        return;
      }
      payload.push({
        roomNumber: num,
        roomTypeId: Number(r.roomTypeId),
        bedCount: beds,
        dailyCharge: charge,
        active: Boolean(r.active),
      });
    }
    mutation.mutate({ rooms: payload });
  };

  if (typeOptions.length === 0) {
    return (
      <div className="space-y-4 text-sm text-slate-600">
        <p>No active room types configured.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onDone}>Close</Button>
          {onOpenRoomTypes && (
            <Button onClick={() => { onDone(); onOpenRoomTypes(); }}>Manage room types</Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="max-h-96 space-y-2.5 overflow-y-auto pr-0.5">
        {rows.map((row, idx) => (
          <div key={row.key} className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12 sm:items-end">
            <div className="col-span-2 sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">Room number *</label>
              <input
                type="text"
                value={row.roomNumber}
                onChange={(e) => updateRow(idx, 'roomNumber', e.target.value)}
                placeholder={floor.floorNumber === 0 ? 'e.g. G-101' : `e.g. ${floor.floorNumber}01`}
                maxLength={30}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <div className="col-span-2 sm:col-span-4">
              <SearchSelect
                label="Room type"
                required
                searchable={typeOptions.length > 6}
                options={typeOptions}
                value={row.roomTypeId}
                onChange={(val) => updateRow(idx, 'roomTypeId', val)}
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Beds *</label>
              <input
                type="number"
                min="0"
                max="50"
                value={row.bedCount}
                onChange={(e) => updateRow(idx, 'bedCount', e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Price / day ({currency}) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={row.dailyCharge}
                onChange={(e) => updateRow(idx, 'dailyCharge', e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <div className="col-span-2 flex items-center justify-end sm:col-span-1 sm:pb-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={rows.length === 1}
                className="text-rose-700 hover:bg-rose-50 disabled:opacity-30"
                onClick={() => removeRow(idx)}
                aria-label="Remove room row"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={addRow}>Add another room</Button>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm text-slate-600">
          Creating <strong className="text-slate-900">{rows.length}</strong> room{rows.length === 1 ? '' : 's'} ·{' '}
          <strong className="text-slate-900">{totalBeds}</strong> bed{totalBeds === 1 ? '' : 's'}
        </span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onDone}>Cancel</Button>
          <Button type="submit" icon={Save} loading={mutation.isPending}>Save rooms</Button>
        </div>
      </div>
    </form>
  );
}

/** Edit an existing room (change number, floor, room type, daily charge, or active state). */
export function RoomFormModal({ room, floors, roomTypes, onClose }) {
  const open = Boolean(room?.id);
  return (
    <Modal open={open} onClose={onClose} title={room?.id ? `Edit room ${room.roomNumber}` : 'Edit room'}>
      {open && <RoomForm key={room.id} room={room} floors={floors} roomTypes={roomTypes} onDone={onClose} />}
    </Modal>
  );
}

function RoomForm({ room, floors, roomTypes, onDone }) {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol || '₹';
  const mutation = useSave(roomsApi, room.id, { invalidate: [floorsApi.key, bedsApi.key], onSuccess: onDone });
  const form = useEntityForm({
    schema: roomSchema,
    defaultValues: {
      floorId: String(room.floorId || ''),
      roomTypeId: String(room.roomTypeId || ''),
      roomNumber: room.roomNumber || '',
      dailyCharge: room.dailyCharge ?? '',
      active: room.active ?? true,
    },
    mutation,
    transform: (values) => ({
      ...values,
      floorId: Number(values.floorId),
      roomTypeId: Number(values.roomTypeId),
    }),
  });
  const { register, control, errorOf } = form;
  const floorOptions = floors.map((f) => ({ value: String(f.id), label: `${f.name} (Floor ${f.floorNumber})` }));
  const typeOptions = roomTypes
    .filter((t) => t.active || String(t.id) === String(room.roomTypeId))
    .map((t) => ({ value: String(t.id), label: t.name, badge: `${formatMoney(t.defaultDailyCharge, currency)}/day` }));

  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <FormGrid>
        <Controller
          name="floorId"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Floor" required searchable={false} options={floorOptions} value={field.value} onChange={field.onChange} error={errorOf('floorId')} />
          )}
        />
        <Controller
          name="roomTypeId"
          control={control}
          render={({ field }) => (
            <SearchSelect label="Room type" required searchable={typeOptions.length > 6} options={typeOptions} value={field.value} onChange={field.onChange} error={errorOf('roomTypeId')} />
          )}
        />
        <TextField label="Room number" required error={errorOf('roomNumber')} {...register('roomNumber')} />
        <TextField label="Daily charge" required type="number" min="0" step="0.01" error={errorOf('dailyCharge')} {...register('dailyCharge')} />
      </FormGrid>
      <CheckboxField label="Active" {...register('active')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.saving}>Save changes</Button>
      </div>
    </form>
  );
}

/** Add or rename a single bed inside a room. */
export function BedFormModal({ bed, onClose }) {
  const open = Boolean(bed);
  return (
    <Modal open={open} onClose={onClose} title={bed?.id ? 'Rename bed' : 'Add bed'} size="sm">
      {open && <BedForm key={bed?.id ?? `new-${bed?.roomId}`} bed={bed} onDone={onClose} />}
    </Modal>
  );
}

function BedForm({ bed, onDone }) {
  const mutation = useSave(bedsApi, bed.id, { invalidate: [roomsApi.key, floorsApi.key], onSuccess: onDone });
  const form = useEntityForm({
    schema: bedSchema,
    defaultValues: { bedNumber: bed.bedNumber || '' },
    mutation,
    transform: (values) => ({ ...values, roomId: bed.roomId }),
  });
  return (
    <form onSubmit={form.submit} noValidate className="space-y-4">
      <TextField label="Bed number" required error={form.errorOf('bedNumber')} {...form.register('bedNumber')} data-autofocus />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" icon={Save} loading={form.saving}>Save</Button>
      </div>
    </form>
  );
}
