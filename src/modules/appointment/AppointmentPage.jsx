import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CalendarDays, CalendarPlus, Inbox, UserPlus } from 'lucide-react';
import { deleteRequestsApi, walkInsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useList } from '../../hooks/useResource';
import { useLiveList } from '../../hooks/useLiveList';
import PageHeader from '../../components/layout/PageHeader';
import Tabs, { useTab } from '../../components/ui/Tabs';
import ErrorBoundary from '../../components/ui/ErrorBoundary';
import Button from '../../components/ui/Button';
import { isoDate } from '../../utils/format';
import AppointmentList from './AppointmentList';
import DeleteRequestList from './DeleteRequestList';
import AppointmentReport from './AppointmentReport';
import WalkInList from './WalkInList';
import WalkInModal from './WalkInModal';

const TABS = [
  { id: 'appointments', label: 'Queue', icon: CalendarDays },
  { id: 'walk-ins', label: 'Walk-ins', icon: UserPlus },
  { id: 'requests', label: 'Requests', icon: Inbox },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

const ACTIVE_WALK_IN = new Set(['PENDING', 'ACCEPTED', 'CHECKED_IN', 'DEFERRED']);

/** Appointment module: today's queue, guest walk-ins, delete requests and reports as tabs of one page. */
export default function AppointmentPage() {
  const { can, canDo } = useAuth();
  const canBook = can('APPOINTMENT', 'WRITE') && canDo('APPOINTMENT_BOOK');
  const canCreateGuest = can('APPOINTMENT', 'WRITE') && canDo('WALK_IN_CREATE');
  const [tab, setTab] = useTab(TABS);
  const [queueCount, setQueueCount] = useState();
  const [guestOpen, setGuestOpen] = useState(false);
  const live = useLiveList();
  const today = isoDate();
  const walkIns = useList(walkInsApi, { from: today, to: today, size: 100 }, live);
  const activeWalkInCount = (walkIns.data?.content || []).filter((w) => ACTIVE_WALK_IN.has(w.status)).length;
  const pending = useQuery({
    queryKey: [deleteRequestsApi.key, 'pending-count'],
    queryFn: () => deleteRequestsApi.list({ status: 'PENDING', size: 1 }),
  });
  const counts = {
    appointments: { count: queueCount, tone: 'info' },
    'walk-ins': { count: activeWalkInCount || undefined, tone: 'warning' },
    requests: { count: pending.data?.totalElements },
  };
  const tabs = TABS.map((item) => ({ ...item, ...counts[item.id] }));

  return (
    <>
      <PageHeader
        title="Appointments"
        actions={(canBook || canCreateGuest) && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {canCreateGuest && <Button variant="secondary" icon={UserPlus} onClick={() => setGuestOpen(true)} className="w-full sm:w-auto">Guest visit</Button>}
            {canBook && <Button icon={CalendarPlus} to="/appointments/new" className="w-full sm:w-auto">Book appointment</Button>}
          </div>
        )}
      />
      <div className="space-y-4">
        <Tabs tabs={tabs} active={tab} onChange={setTab} label="Appointment sections" />
        <ErrorBoundary resetKey={tab}>
          {tab === 'appointments' && <AppointmentList onCount={setQueueCount} />}
          {tab === 'walk-ins' && <WalkInList onNewGuest={() => setGuestOpen(true)} />}
          {tab === 'requests' && <DeleteRequestList />}
          {tab === 'reports' && <AppointmentReport />}
        </ErrorBoundary>
      </div>
      <WalkInModal open={guestOpen} onClose={() => setGuestOpen(false)} />
    </>
  );
}
