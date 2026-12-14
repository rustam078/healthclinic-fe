import { useState } from 'react';
import { Ban, CalendarClock, Check, Clock } from 'lucide-react';
import { walkInsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { FormGrid, TextField } from '../../components/form/Fields';
import DateField from '../../components/form/DateField';
import { isoDate } from '../../utils/format';
import { maxBookingDate } from './bookingSchema';

const PRESETS = [
  { type: 'IMMEDIATE', label: 'Immediate' },
  { type: 'WAIT_10_MIN', label: '10 min' },
  { type: 'WAIT_20_MIN', label: '20 min' },
  { type: 'WAIT_30_MIN', label: '30 min' },
  { type: 'WAIT_60_MIN', label: '1 hr' },
  { type: 'TOMORROW', label: 'Tomorrow' },
];

/** Doctor's 1-tap response modal for a guest / walk-in visit (presets or custom minutes / date & time). */
export default function WalkInRespondModal({ walkIn, onClose }) {
  return (
    <Modal
      open={Boolean(walkIn)}
      onClose={onClose}
      title={walkIn ? `Respond · ${walkIn.guestName}` : 'Respond'}
      description={walkIn?.purpose ? `Purpose: ${walkIn.purpose}` : undefined}
    >
      {walkIn && <RespondBody walkIn={walkIn} onDone={onClose} />}
    </Modal>
  );
}

function RespondBody({ walkIn, onDone }) {
  const [customOpen, setCustomOpen] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [expectedDate, setExpectedDate] = useState(isoDate());
  const [expectedTime, setExpectedTime] = useState('');
  const [note, setNote] = useState(walkIn.doctorNote || '');
  const [customError, setCustomError] = useState('');

  const mutation = useApiMutation((body) => walkInsApi.respond(walkIn.id, body), {
    success: 'Response sent to staff',
    invalidate: [walkInsApi.key, 'activity', 'dashboard'],
    onSuccess: onDone,
  });

  const sendPreset = (responseType) => {
    mutation.mutate({
      status: 'ACCEPTED',
      responseType,
      doctorNote: note.trim() || null,
    });
  };

  const sendCustom = (status) => {
    setCustomError('');
    if (status === 'DECLINED') {
      mutation.mutate({ status: 'DECLINED', doctorNote: note.trim() || null });
      return;
    }
    const trimmedMins = String(minutes).trim();
    if (trimmedMins) {
      const parsed = Number(trimmedMins);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 480) {
        setCustomError('Enter whole minutes between 0 and 480');
        return;
      }
      mutation.mutate({
        status,
        responseType: 'CUSTOM',
        estimatedWaitMinutes: parsed,
        doctorNote: note.trim() || null,
      });
      return;
    }
    if (!expectedDate && !expectedTime) {
      if (status === 'DEFERRED') {
        mutation.mutate({ status: 'DEFERRED', doctorNote: note.trim() || null });
        return;
      }
      setCustomError('Enter wait minutes or pick a date / time');
      return;
    }
    const targetDate = expectedDate || isoDate();
    if (targetDate < isoDate()) {
      setCustomError('Expected date cannot be in the past');
      return;
    }
    if (expectedTime && new Date(`${targetDate}T${expectedTime}`).getTime() < Date.now()) {
      setCustomError('Expected time cannot be in the past');
      return;
    }
    mutation.mutate({
      status,
      responseType: 'CUSTOM',
      expectedDate: targetDate,
      expectedTime: expectedTime || null,
      doctorNote: note.trim() || null,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Response</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((preset) => (
            <button
              key={preset.type}
              type="button"
              disabled={mutation.isPending}
              onClick={() => sendPreset(preset.type)}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50"
            >
              <Clock className="size-4 text-brand-700" aria-hidden />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <TextField
        label="Note"
        placeholder="Message for staff or guest"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setCustomOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800"
        >
          <CalendarClock className="size-4" aria-hidden />
          {customOpen ? 'Hide custom time / date' : 'Custom time, date or defer…'}
        </button>
        <Button
          size="sm"
          variant="danger"
          icon={Ban}
          loading={mutation.isPending}
          onClick={() => sendCustom('DECLINED')}
        >
          Decline
        </Button>
      </div>

      {customOpen && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <TextField
            label="Wait time (minutes)"
            type="number"
            min="0"
            max="480"
            inputMode="numeric"
            placeholder="e.g. 45 (leave blank to pick date/time below)"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
          <FormGrid>
            <DateField
              label="Or specific date"
              min={isoDate()}
              max={maxBookingDate()}
              value={expectedDate}
              disabled={Boolean(String(minutes).trim())}
              onChange={(val) => setExpectedDate(val)}
            />
            <TextField
              label="At time"
              type="time"
              min={expectedDate === isoDate() ? new Date().toTimeString().slice(0, 5) : undefined}
              value={expectedTime}
              disabled={Boolean(String(minutes).trim())}
              onChange={(e) => setExpectedTime(e.target.value)}
            />
          </FormGrid>
          {customError && <p className="text-xs text-rose-600">{customError}</p>}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button size="sm" variant="secondary" loading={mutation.isPending} onClick={() => sendCustom('DEFERRED')}>
              Defer
            </Button>
            <Button size="sm" icon={Check} loading={mutation.isPending} onClick={() => sendCustom('ACCEPTED')}>
              Confirm custom time
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
