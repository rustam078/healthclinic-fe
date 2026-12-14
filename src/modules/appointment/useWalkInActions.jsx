import { useState } from 'react';
import { walkInsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import WalkInRespondModal from './WalkInRespondModal';
import WalkInNoteModal from './WalkInNoteModal';

/** Shared Respond / Note / Done / Cancel actions + dialogs for both Queue strip and Walk-ins tab. */
export function useWalkInActions() {
  const { can, canDo } = useAuth();
  const [responding, setResponding] = useState(null);
  const [noteTarget, setNoteTarget] = useState(null);
  const [cancelling, setCancelling] = useState(null);

  const changeStatus = useApiMutation(({ id, status }) => walkInsApi.status(id, status), {
    success: (updated) => {
      if (updated?.status === 'CHECKED_IN') return 'Guest checked in';
      if (updated?.status === 'COMPLETED') return 'Guest visit completed';
      return 'Guest visit cancelled';
    },
    invalidate: [walkInsApi.key, 'activity', 'dashboard'],
    onSuccess: () => setCancelling(null),
  });

  const canWrite = can('APPOINTMENT', 'WRITE');
  const canDoctor = canWrite && canDo('WALK_IN_RESPOND');
  /** Once ACCEPTED or CHECKED_IN, the doctor cannot update the wait response (button is hidden). */
  const canRespond = (row) => canDoctor && ['PENDING', 'DEFERRED'].includes(row?.status);
  /** Doctor checks in the guest once free (or directly from DEFERRED). */
  const canCheckIn = (row) => canDoctor && ['ACCEPTED', 'DEFERRED'].includes(row?.status);
  /** Only the doctor can mark a checked-in walk-in guest visit Done (checkout). */
  const canComplete = (row) => canDoctor && row?.status === 'CHECKED_IN';
  /** Doctor can add/edit note while active; once Completed, doctor (or anyone with note) can view it. */
  const canNote = (row) => canComplete(row) || canCheckIn(row)
    || (row?.status === 'COMPLETED' && (canDo('WALK_IN_RESPOND') || Boolean(row?.doctorNote)));
  /** Staff may cancel only while PENDING (before doctor responds). */
  const canCancel = (row) => canWrite && canDo('WALK_IN_CREATE') && row?.status === 'PENDING';

  const dialogs = (
    <>
      <WalkInRespondModal walkIn={responding} onClose={() => setResponding(null)} />
      <WalkInNoteModal walkIn={noteTarget} canEdit={canComplete(noteTarget) || canCheckIn(noteTarget)} onClose={() => setNoteTarget(null)} />
      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => changeStatus.mutate({ id: cancelling.id, status: 'CANCELLED' })}
        loading={changeStatus.isPending}
        danger
        title="Cancel this guest visit?"
        message={cancelling ? `${cancelling.guestName}'s walk-in request will be marked cancelled.` : ''}
        confirmLabel="Cancel visit"
      />
    </>
  );

  return {
    canRespond,
    canCheckIn,
    canComplete,
    canNote,
    canCancel,
    openRespond: setResponding,
    openNote: setNoteTarget,
    checkIn: (row) => changeStatus.mutate({ id: row.id, status: 'CHECKED_IN' }),
    markDone: (row) => changeStatus.mutate({ id: row.id, status: 'COMPLETED' }),
    askCancel: setCancelling,
    updating: changeStatus.isPending,
    dialogs,
  };
}
