import { useMemo, useState } from 'react';
import { BedDouble, Building2, ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { bedsApi, floorsApi, roomTypesApi, roomsApi } from '../../api/endpoints';
import { useList } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { Card } from '../../components/ui/Card';
import { EmptyState, QueryState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import ActionMenu from '../../components/ui/ActionMenu';
import SearchBar from '../../components/data/SearchBar';
import { formatMoney } from '../../utils/format';
import { useMasterCrud } from './useMasterCrud';
import BuildingSetupModal from './BuildingSetupModal';
import {
  BedFormModal, FloorFormModal, FloorRoomsBatchModal, RoomFormModal,
} from './BuildingModals';

/** Generic Hospital Building -> Collapsible Floors -> Room List -> Selected Room Beds configurator. */
export default function RoomsSection() {
  const { can } = useAuth();
  const canWrite = can('SETTINGS', 'WRITE');

  const floorsQuery = useList(floorsApi, { size: 100 });
  const roomsQuery = useList(roomsApi, { size: 200 });
  const typesQuery = useList(roomTypesApi, { size: 100 });

  const floorsCrud = useMasterCrud(floorsApi, { noun: 'Floor', invalidate: [roomsApi.key, bedsApi.key] });
  const roomsCrud = useMasterCrud(roomsApi, { noun: 'Room', invalidate: [floorsApi.key, bedsApi.key] });
  const bedsCrud = useMasterCrud(bedsApi, { noun: 'Bed', invalidate: [floorsApi.key, roomsApi.key] });

  const [expandedFloorId, setExpandedFloorId] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [search, setSearch] = useState('');
  const [setupState, setSetupState] = useState({ open: false, tab: 'floors' });
  const [batchFloor, setBatchFloor] = useState(null);

  const floors = floorsQuery.data?.content || [];
  const allRooms = roomsQuery.data?.content || [];
  const roomTypes = typesQuery.data?.content || [];
  const existingNumbers = useMemo(() => new Set(floors.map((f) => f.floorNumber)), [floors]);
  const queryText = search.trim().toLowerCase();

  const floorList = useMemo(() => floors.map((floor) => {
    const floorRooms = allRooms.filter((r) => r.floorId === floor.id);
    const matchingRooms = queryText
      ? floorRooms.filter((r) => `${r.roomNumber} ${r.roomType} ${floor.name}`.toLowerCase().includes(queryText))
      : floorRooms;
    return { ...floor, totalRoomCount: floorRooms.length, rooms: matchingRooms };
  }), [floors, allRooms, queryText]);

  const totalBeds = allRooms.reduce((sum, r) => sum + (r.beds?.length || 0), 0);

  const handleSearchChange = (value) => {
    setSearch(value);
    const q = value.trim().toLowerCase();
    if (!q) return;
    const firstMatch = floors.find((floor) => allRooms.some(
      (r) => r.floorId === floor.id && `${r.roomNumber} ${r.roomType} ${floor.name}`.toLowerCase().includes(q),
    ));
    if (firstMatch) {
      setExpandedFloorId(firstMatch.id);
      setSelectedRoomId(null);
    }
  };

  const toggleFloor = (floorId) => {
    setExpandedFloorId((prev) => (prev === floorId ? null : floorId));
    setSelectedRoomId(null);
  };

  const openBatchForFloor = (floor) => {
    setExpandedFloorId(floor.id);
    setBatchFloor(floor);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar
            value={search}
            onChange={handleSearchChange}
            placeholder="Search room, floor or type…"
            className="w-full sm:w-64"
          />
          <span className="text-xs font-medium text-slate-500">
            {floors.length} floor{floors.length === 1 ? '' : 's'} · {allRooms.length} room{allRooms.length === 1 ? '' : 's'} · {totalBeds} bed{totalBeds === 1 ? '' : 's'}
          </span>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={Building2}
              onClick={() => setSetupState({ open: true, tab: 'floors' })}
            >
              Building setup
            </Button>
            <Button size="sm" icon={Plus} onClick={floorsCrud.openNew}>Add floor</Button>
          </div>
        )}
      </div>

      <QueryState
        query={floorsQuery}
        isEmpty={(page) => page.content.length === 0}
        empty={
          <Card>
            <EmptyState
              icon={Building2}
              title="No building floors yet"
              message="Set up your hospital floors and room types to start adding rooms and beds."
              action={canWrite && (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button icon={Building2} onClick={() => setSetupState({ open: true, tab: 'floors' })}>Building setup</Button>
                  <Button variant="secondary" icon={Plus} onClick={floorsCrud.openNew}>Add floor</Button>
                </div>
              )}
            />
          </Card>
        }
      >
        {() => (
          <div className="space-y-2.5">
            {floorList.map((floor) => {
              const isExpanded = expandedFloorId === floor.id;
              return (
                <FloorAccordionItem
                  key={floor.id}
                  floor={floor}
                  expanded={isExpanded}
                  hasSearch={Boolean(queryText)}
                  selectedRoomId={isExpanded ? selectedRoomId : null}
                  onToggle={() => toggleFloor(floor.id)}
                  onSelectRoom={(roomId) => setSelectedRoomId((prev) => (prev === roomId ? null : roomId))}
                  onAddRooms={() => openBatchForFloor(floor)}
                  canWrite={canWrite}
                  floorsCrud={floorsCrud}
                  roomsCrud={roomsCrud}
                  bedsCrud={bedsCrud}
                />
              );
            })}
          </div>
        )}
      </QueryState>

      <BuildingSetupModal
        open={setupState.open}
        initialTab={setupState.tab}
        existingNumbers={existingNumbers}
        onClose={() => setSetupState((prev) => ({ ...prev, open: false }))}
      />
      <FloorFormModal floor={floorsCrud.editing} onClose={floorsCrud.close} />
      <FloorRoomsBatchModal
        floor={batchFloor}
        roomTypes={roomTypes}
        onOpenRoomTypes={() => setSetupState({ open: true, tab: 'types' })}
        onClose={() => setBatchFloor(null)}
      />
      <RoomFormModal room={roomsCrud.editing} floors={floors} roomTypes={roomTypes} onClose={roomsCrud.close} />
      <BedFormModal bed={bedsCrud.editing} onClose={bedsCrud.close} />
      {floorsCrud.deleteDialog}
      {roomsCrud.deleteDialog}
      {bedsCrud.deleteDialog}
    </div>
  );
}

function FloorAccordionItem({
  floor,
  expanded,
  hasSearch,
  selectedRoomId,
  onToggle,
  onSelectRoom,
  onAddRooms,
  canWrite,
  floorsCrud,
  roomsCrud,
  bedsCrud,
}) {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const selectedRoom = floor.rooms.find((r) => r.id === selectedRoomId) || null;
  const roomCountLabel = hasSearch
    ? `${floor.rooms.length} of ${floor.totalRoomCount} room${floor.totalRoomCount === 1 ? '' : 's'}`
    : `${floor.roomCount ?? 0} room${floor.roomCount === 1 ? '' : 's'}`;

  return (
    <section
      className={`overflow-hidden rounded-xl border transition-colors ${
        expanded ? 'border-brand-300 bg-white shadow-xs' : 'border-slate-200 bg-white'
      }`}
    >
      <div className={`flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 ${expanded ? 'border-b border-slate-100 bg-slate-50/70' : 'hover:bg-slate-50/60'}`}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          {expanded
            ? <ChevronDown className="size-4 shrink-0 text-brand-700" aria-hidden />
            : <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />}
          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80">
            Floor {floor.floorNumber}
          </span>
          <span className="truncate text-sm font-semibold text-slate-900">
            {floor.name}{floor.active ? '' : ' (inactive)'}
          </span>
          <span className="hidden text-xs text-slate-500 sm:inline">
            · {roomCountLabel} · {floor.bedCount ?? 0} bed{floor.bedCount === 1 ? '' : 's'}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:hidden">
            {floor.roomCount ?? 0}R · {floor.bedCount ?? 0}B
          </span>
          {canWrite && (
            <>
              <Button size="sm" variant="secondary" icon={Plus} onClick={onAddRooms}>
                <span className="hidden sm:inline">Add rooms</span>
                <span className="sm:hidden">Rooms</span>
              </Button>
              <ActionMenu
                label={`Actions for ${floor.name}`}
                items={[
                  { label: 'Edit floor', icon: Pencil, onClick: () => floorsCrud.openEdit(floor) },
                  { label: 'Delete floor', icon: Trash2, danger: true, onClick: () => floorsCrud.askDelete(floor) },
                ]}
              />
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-3 sm:p-4">
          {floor.rooms.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center text-sm text-slate-500">
              {hasSearch
                ? 'No rooms on this floor match your search.'
                : <>No rooms on {floor.name} yet. {canWrite && <button type="button" onClick={onAddRooms} className="font-medium text-brand-700 hover:underline">Add rooms</button>}</>}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
              <div className="space-y-2 lg:col-span-5">
                {floor.rooms.map((room) => {
                  const isSelected = selectedRoom?.id === room.id;
                  return (
                    <div
                      key={room.id}
                      className={`overflow-hidden rounded-xl border transition ${
                        isSelected
                          ? 'border-brand-500 bg-brand-50/50 ring-1 ring-brand-200'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectRoom(room.id)}
                          aria-expanded={isSelected}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-900">
                                Room {room.roomNumber}{room.active ? '' : ' (inactive)'}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-xs text-slate-500">
                              {room.roomType} · {formatMoney(room.dailyCharge, currency)}/day
                            </div>
                          </div>
                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                            isSelected
                              ? 'bg-brand-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            <BedDouble className="size-3" aria-hidden />
                            {room.beds.length}
                          </span>
                        </button>

                        {canWrite && (
                          <ActionMenu
                            label={`Actions for Room ${room.roomNumber}`}
                            items={[
                              { label: 'Edit room', icon: Pencil, onClick: () => roomsCrud.openEdit(room) },
                              { label: 'Delete room', icon: Trash2, danger: true, onClick: () => roomsCrud.askDelete(room) },
                            ]}
                          />
                        )}
                      </div>

                      {isSelected && (
                        <div className="border-t border-brand-100 bg-white p-3 lg:hidden">
                          <RoomBedsPanel
                            room={room}
                            currency={currency}
                            canWrite={canWrite}
                            bedsCrud={bedsCrud}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden lg:sticky lg:top-4 lg:col-span-7 lg:block">
                {selectedRoom ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                    <RoomBedsPanel
                      room={selectedRoom}
                      currency={currency}
                      canWrite={canWrite}
                      bedsCrud={bedsCrud}
                    />
                  </div>
                ) : (
                  <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-6 text-center">
                    <BedDouble className="mb-2 size-6 text-slate-300" aria-hidden />
                    <p className="text-sm font-medium text-slate-600">Select a room to view and manage its beds</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function RoomBedsPanel({ room, currency, canWrite, bedsCrud, compact = false }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!compact ? (
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Room {room.roomNumber} · Beds ({room.beds.length})
            </h4>
            <p className="text-xs text-slate-500">
              {room.roomType} · {formatMoney(room.dailyCharge, currency)}/day
            </p>
          </div>
        ) : (
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Beds ({room.beds.length})
          </span>
        )}
        {canWrite && (
          <Button
            size="sm"
            variant="secondary"
            icon={Plus}
            onClick={() => bedsCrud.openEdit({ roomId: room.id })}
          >
            Add bed
          </Button>
        )}
      </div>

      {room.beds.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-sm text-slate-500">
          No beds in this room yet.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {room.beds.map((bed) => (
            <li
              key={bed.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <span className="flex min-w-0 items-center gap-2 text-sm text-slate-800">
                <BedDouble className="size-3.5 shrink-0 text-slate-400" aria-hidden />
                <span className="truncate font-medium">Bed {bed.bedNumber}</span>
                <StatusBadge domain="bed" value={bed.status} />
              </span>
              {canWrite && (
                <ActionMenu
                  label={`Actions for Bed ${bed.bedNumber}`}
                  items={[
                    { label: 'Rename bed', icon: Pencil, onClick: () => bedsCrud.openEdit(bed) },
                    bed.status !== 'OCCUPIED'
                      ? { label: 'Delete bed', icon: Trash2, danger: true, onClick: () => bedsCrud.askDelete(bed) }
                      : null,
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
