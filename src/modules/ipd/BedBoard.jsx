import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, BedDouble, Building2 } from 'lucide-react';
import { bedsApi, floorsApi, roomsApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useLiveList } from '../../hooks/useLiveList';
import { useStatusFlow } from '../../hooks/useStatusFlow';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { Card } from '../../components/ui/Card';
import { EmptyState, QueryState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import SearchBar from '../../components/data/SearchBar';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import {
  Building3DStack,
  FloorBedMap,
  FloorOccupancyGraph,
  floorTheme,
} from './BedBoardViews';

/** Interactive 3D Building & Occupancy Graph Bed Board grouped by hospital floor. */
export default function BedBoard() {
  const { data: settings } = useClinicSettings();
  const roomsQuery = useList(roomsApi, { size: 200, status: 'ACTIVE' }, useLiveList());
  const floorsQuery = useList(floorsApi, { size: 100, status: 'ACTIVE' }, useLiveList());

  const [viewMode, setViewMode] = useState('3d');
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);

  const rawRooms = roomsQuery.data?.content || [];
  const rawFloors = floorsQuery.data?.content || [];

  const floors = useMemo(() => {
    const roomsByFloor = new Map();
    rawRooms.forEach((room) => {
      const list = roomsByFloor.get(room.floorId) || [];
      list.push(room);
      roomsByFloor.set(room.floorId, list);
    });

    const baseFloors = rawFloors.length > 0
      ? rawFloors
      : Array.from(roomsByFloor.entries()).map(([id, rs]) => ({
        id,
        floorNumber: rs[0]?.floorNumber ?? 0,
        name: rs[0]?.floorName || 'Floor',
      }));

    return [...baseFloors]
      .sort((a, b) => a.floorNumber - b.floorNumber)
      .map((floor, idx) => {
        const rooms = roomsByFloor.get(floor.id) || [];
        const beds = rooms.flatMap((r) => r.beds || []);
        const count = (status) => beds.filter((b) => b.status === status).length;
        return {
          ...floor,
          rooms,
          theme: floorTheme(idx),
          stats: {
            total: beds.length,
            available: count('AVAILABLE'),
            occupied: count('OCCUPIED'),
            reserved: count('RESERVED'),
            maintenance: count('MAINTENANCE'),
          },
        };
      });
  }, [rawFloors, rawRooms]);

  const totals = useMemo(() => {
    const allBeds = rawRooms.flatMap((r) => r.beds || []);
    const count = (status) => allBeds.filter((b) => b.status === status).length;
    const totalBeds = allBeds.length;
    const occupied = count('OCCUPIED');
    return {
      floors: floors.length,
      rooms: rawRooms.length,
      beds: totalBeds,
      available: count('AVAILABLE'),
      occupied,
      reserved: count('RESERVED'),
      maintenance: count('MAINTENANCE'),
      occupancyPct: totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0,
    };
  }, [floors.length, rawRooms]);

  const activeFloor = useMemo(
    () => floors.find((f) => f.id === selectedFloorId) || floors[0] || null,
    [floors, selectedFloorId],
  );

  const handleSearchChange = (value) => {
    setSearch(value);
    const q = value.trim().toLowerCase();
    if (!q) return;
    const match = floors.find((f) => f.rooms.some((r) => (
      `${r.roomNumber} ${r.roomType} ${f.name}`.toLowerCase().includes(q)
      || r.beds.some((b) => `${b.bedNumber} ${b.currentPatientName || ''} ${b.currentIpdCode || ''}`.toLowerCase().includes(q))
    )));
    if (match) setSelectedFloorId(match.id);
  };

  return (
    <QueryState
      query={roomsQuery}
      isEmpty={() => floors.length === 0 && rawRooms.length === 0}
      empty={
        <Card>
          <EmptyState
            icon={BedDouble}
            title="No rooms set up"
            message="Set up building floors and rooms in Settings → Rooms & beds."
            action={<Button variant="secondary" to="/settings/rooms">Open settings</Button>}
          />
        </Card>
      }
    >
      {() => (
        <div className="space-y-4">
          {/* Compact Hospital Capacity Bar + Search + View Switcher */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <span>{totals.floors} floor{totals.floors === 1 ? '' : 's'}</span>
                  <span className="text-slate-300">·</span>
                  <span>{totals.rooms} room{totals.rooms === 1 ? '' : 's'}</span>
                  <span className="text-slate-300">·</span>
                  <span>{totals.beds} bed{totals.beds === 1 ? '' : 's'}</span>
                </div>

                {/* Live mini capacity distribution bar */}
                <div className="flex items-center gap-2">
                  <div className="flex h-2.5 w-32 overflow-hidden rounded-full bg-slate-100 sm:w-44" title={`${totals.occupancyPct}% occupied`}>
                    {totals.beds > 0 && (
                      <>
                        <span style={{ width: `${(totals.occupied / totals.beds) * 100}%` }} className="bg-sky-500 transition-all" />
                        <span style={{ width: `${(totals.reserved / totals.beds) * 100}%` }} className="bg-amber-400 transition-all" />
                        <span style={{ width: `${(totals.available / totals.beds) * 100}%` }} className="bg-emerald-500 transition-all" />
                        <span style={{ width: `${(totals.maintenance / totals.beds) * 100}%` }} className="bg-slate-400 transition-all" />
                      </>
                    )}
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-slate-600">{totals.occupancyPct}% occupied</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <SearchBar
                  value={search}
                  onChange={handleSearchChange}
                  placeholder="Search patient, room or bed…"
                  className="w-full sm:w-60"
                />
                <div className="inline-flex self-start rounded-xl bg-slate-100 p-1 sm:self-auto" role="group" aria-label="Bed board view">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      viewMode === '3d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="size-3.5" aria-hidden />
                    <span>3D Building</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('graph')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      viewMode === 'graph' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="size-3.5" aria-hidden />
                    <span>Floor Graph</span>
                  </button>
                </div>
              </div>
            </div>

            <StatusFilterRow
              totals={totals}
              statusFilter={statusFilter}
              onSelectStatus={setStatusFilter}
            />
          </div>

          {viewMode === '3d' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
              <div className="lg:sticky lg:top-4 lg:col-span-4">
                <Building3DStack
                  floors={floors}
                  selectedFloorId={activeFloor?.id}
                  onSelectFloor={setSelectedFloorId}
                />
              </div>
              <div className="lg:col-span-8">
                {activeFloor && (
                  <FloorBedMap
                    floor={activeFloor}
                    statusFilter={statusFilter}
                    search={search}
                    currency={settings?.currencySymbol}
                    onSelectBed={setSelectedBed}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <FloorOccupancyGraph
                floors={floors}
                selectedFloorId={activeFloor?.id}
                onSelectFloor={setSelectedFloorId}
              />
              {activeFloor && (
                <FloorBedMap
                  floor={activeFloor}
                  statusFilter={statusFilter}
                  search={search}
                  currency={settings?.currencySymbol}
                  onSelectBed={setSelectedBed}
                />
              )}
            </div>
          )}

          <BedActions bed={selectedBed} onClose={() => setSelectedBed(null)} />
        </div>
      )}
    </QueryState>
  );
}

function StatusFilterRow({ totals, statusFilter, onSelectStatus }) {
  const pills = [
    { id: 'ALL', label: 'All beds', count: totals.beds, dot: null },
    { id: 'AVAILABLE', label: 'Available', count: totals.available, dot: 'bg-emerald-500' },
    { id: 'OCCUPIED', label: 'Occupied', count: totals.occupied, dot: 'bg-sky-500' },
    { id: 'RESERVED', label: 'Reserved', count: totals.reserved, dot: 'bg-amber-400' },
    { id: 'MAINTENANCE', label: 'Maintenance', count: totals.maintenance, dot: 'bg-slate-400' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
      {pills.map((pill) => {
        const active = statusFilter === pill.id;
        return (
          <button
            key={pill.id}
            type="button"
            onClick={() => onSelectStatus(active && pill.id !== 'ALL' ? 'ALL' : pill.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              active
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            {pill.dot && <span className={`size-2 rounded-full ${pill.dot}`} aria-hidden />}
            <span>{pill.label}</span>
            <span className={`tabular-nums ${active ? 'text-white/80' : 'text-slate-500'}`}>({pill.count})</span>
          </button>
        );
      })}
    </div>
  );
}

const MANUAL = {
  AVAILABLE: { status: 'AVAILABLE', label: 'Mark available', message: 'Make this bed available for admission?', success: 'Bed is now available' },
  RESERVED: { status: 'RESERVED', label: 'Reserve bed', message: 'Reserve this bed for an expected admission?', success: 'Bed reserved' },
  MAINTENANCE: { status: 'MAINTENANCE', label: 'Mark under maintenance', message: 'Take this bed out of use for maintenance?', success: 'Bed marked under maintenance' },
};

/** Bed menu: open the current admission, admit a patient, or change the bed's manual status. */
function BedActions({ bed, onClose }) {
  const { can } = useAuth();
  const flow = useStatusFlow(bedsApi, { invalidate: [roomsApi.key, floorsApi.key], onDone: onClose });
  const canWrite = can('IPD', 'WRITE');
  const occupied = bed?.status === 'OCCUPIED';
  return (
    <>
      <Modal
        open={Boolean(bed) && !flow.isPending}
        onClose={onClose}
        title={bed ? `Bed ${bed.bedNumber} · Room ${bed.roomNumber}` : ''}
        size="sm"
      >
        {bed && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge domain="bed" value={bed.status} />
              {bed.floorName && <span className="text-xs text-slate-500">{bed.floorName} · {bed.roomType}</span>}
            </div>
            {occupied && (
              <p className="text-sm text-slate-700">
                Occupied by{' '}
                <Link to={`/ipd/${bed.currentIpdId}`} className="font-medium text-brand-700 hover:underline">
                  {bed.currentPatientName} ({bed.currentIpdCode})
                </Link>
              </p>
            )}
            <div className="flex flex-col gap-2">
              {canWrite && ['AVAILABLE', 'RESERVED'].includes(bed.status) && (
                <Button icon={BedDouble} to={`/ipd/admit?bedId=${bed.id}`}>Admit patient to this bed</Button>
              )}
              {canWrite && !occupied && Object.keys(MANUAL).filter((status) => status !== bed.status).map((status) => (
                <Button key={status} variant="secondary" onClick={() => flow.ask(bed, MANUAL[status])}>
                  {MANUAL[status].label}
                </Button>
              ))}
              {occupied && (
                <p className="text-xs text-slate-500">The bed becomes available when the patient is discharged or moved.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
      {flow.dialog}
    </>
  );
}
