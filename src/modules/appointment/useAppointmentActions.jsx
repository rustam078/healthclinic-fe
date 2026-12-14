import { useState } from 'react';
import { appointmentsApi, deleteRequestsApi, transactionsApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import { isoDate } from '../../utils/format';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

/**
 * Appointment queue actions (priority, missed/no-show for past waiting bookings, delete/request deletion)
 * gated by role permissions in Settings -> Permissions.
 */
export function useAppointmentActions({ onDeleted } = {}) {
  const { can, canDo } = useAuth();
  const isApprover = canDo('APPOINTMENT_APPROVE_DELETE');
  const [deleting, setDeleting] = useState(null);
  const [markingNoShow, setMarkingNoShow] = useState(null);

  const remove = useApiMutation((row) => appointmentsApi.requestDelete(row.id), {
    success: (body) => body.message,
    invalidate: [appointmentsApi.key, deleteRequestsApi.key, transactionsApi.key, 'activity', 'dashboard'],
    onSuccess: () => { setDeleting(null); onDeleted?.(); },
  });
  const markNoShow = useApiMutation((row) => appointmentsApi.markNoShow(row.id), {
    success: (updated) => `Marked missed: Token ${updated.tokenNumber} · ${updated.patientName}`,
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
    onSuccess: () => setMarkingNoShow(null),
  });
  const requestPriority = useApiMutation((row) => appointmentsApi.requestPriority(row.id), {
    success: (updated) => `Priority requested for Token ${updated.tokenNumber} · ${updated.patientName}`,
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
  });
  const acknowledgePriority = useApiMutation((row) => appointmentsApi.acknowledgePriority(row.id), {
    success: (updated) => `Priority acknowledged for Token ${updated.tokenNumber} · ${updated.patientName}`,
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
  });
  const cancelPriority = useApiMutation((row) => appointmentsApi.cancelPriority(row.id), {
    success: 'Priority cancelled',
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
  });

  const canAct = (row) => can('APPOINTMENT', 'WRITE') && row?.status === 'SCHEDULED';
  /** May open the prescription pad to write (the doctor, while waiting or admitted); completed ones open read-only. */
  const canWrite = (row) => can('APPOINTMENT', 'WRITE') && ['SCHEDULED', 'ADMITTED'].includes(row?.status) && canDo('APPOINTMENT_COMPLETE');
  const canViewRx = (row) => ['COMPLETED', 'ADMITTED'].includes(row?.status) && (canDo('PRESCRIPTION_VIEW') || canDo('APPOINTMENT_COMPLETE'));
  const canPrioritize = (row) => canAct(row) && canDo('APPOINTMENT_PRIORITIZE') && !row.deletePending && !row.priorityStatus;
  const canAckPriority = (row) => canAct(row) && canDo('APPOINTMENT_PRIORITY_ACK') && row?.priorityStatus === 'REQUESTED';
  const canCancelPriority = (row) => canAct(row) && canDo('APPOINTMENT_PRIORITIZE') && Boolean(row?.priorityStatus);
  const canMarkNoShow = (row) => canAct(row)
    && (canDo('APPOINTMENT_BOOK') || canDo('APPOINTMENT_COMPLETE'))
    && Boolean(row?.appointmentDate && row.appointmentDate < isoDate())
    && !row.deletePending;

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting)} loading={remove.isPending} danger
        title={isApprover ? 'Delete this appointment?' : 'Request deletion?'}
        message={isApprover ? 'The booking will be permanently removed from the list.' : 'The booking moves to the Requests tab until an authorised user approves or rejects it.'}
        confirmLabel={isApprover ? 'Delete appointment' : 'Send request'}
      />
      <ConfirmDialog
        open={Boolean(markingNoShow)} onClose={() => setMarkingNoShow(null)} onConfirm={() => markNoShow.mutate(markingNoShow)} loading={markNoShow.isPending}
        title="Mark this past appointment as missed?"
        message={markingNoShow
          ? `${markingNoShow.patientName} (Token ${markingNoShow.tokenNumber}) will be marked Missed (No-show) so they can book a fresh visit.`
          : ''}
        confirmLabel="Mark missed"
      />
    </>
  );

  return {
    canWrite,
    canViewRx,
    canDelete: (row) => canAct(row) && !row.deletePending,
    canMarkNoShow,
    canPrioritize,
    canAckPriority,
    canCancelPriority,
    requestPriority,
    acknowledgePriority,
    cancelPriority,
    askMarkNoShow: setMarkingNoShow,
    askDelete: setDeleting,
    deleteLabel: isApprover ? 'Delete' : 'Request deletion',
    dialogs,
  };
}
