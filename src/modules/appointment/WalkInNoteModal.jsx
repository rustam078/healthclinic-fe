import { useState } from 'react';
import { Save } from 'lucide-react';
import { walkInsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { TextAreaField } from '../../components/form/Fields';
import { formatVisitDuration } from './walkInUtils';

/** Doctor note modal: editable before Done, read-only view once Completed. */
export default function WalkInNoteModal({ walkIn, canEdit, onClose }) {
  return (
    <Modal
      open={Boolean(walkIn)}
      onClose={onClose}
      size="sm"
      title={walkIn ? `Message · ${walkIn.guestName}` : 'Message'}
      description={walkIn?.requestCode}
    >
      {walkIn && <NoteBody walkIn={walkIn} canEdit={canEdit} onClose={onClose} />}
    </Modal>
  );
}

function NoteBody({ walkIn, canEdit, onClose }) {
  const [note, setNote] = useState(walkIn.doctorNote || '');
  const mutation = useApiMutation(() => walkInsApi.updateNote(walkIn.id, note.trim() || null), {
    success: 'Note saved',
    invalidate: [walkInsApi.key, 'activity'],
    onSuccess: onClose,
  });
  const visit = walkIn.status === 'COMPLETED' ? formatVisitDuration(walkIn.checkedInAt, walkIn.completedAt) : null;

  if (!canEdit) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-800">
          {walkIn.doctorNote || <span className="text-slate-500 italic">No message recorded for this visit.</span>}
        </div>
        {visit && (
          <p className="text-xs text-slate-500">
            Visit time: <strong className="text-slate-700">{visit.duration}</strong> ({visit.range})
          </p>
        )}
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
      className="space-y-4"
    >
      <TextAreaField
        label="Doctor note"
        rows={4}
        autoFocus
        maxLength={500}
        placeholder="Write visit notes or remarks before marking Done…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" icon={Save} loading={mutation.isPending}>Save note</Button>
      </div>
    </form>
  );
}
