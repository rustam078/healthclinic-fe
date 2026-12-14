import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BedDouble, Building2, Layers, Sparkles } from 'lucide-react';
import { formatMoney } from '../../utils/format';
import { statusInfo } from '../../utils/status';

/** Distinct color palettes cycled per floor so each building level has its own visual identity. */
export const FLOOR_THEMES = [
  {
    name: 'teal',
    accent: '#0d9488',
    surface: 'bg-teal-50/90 border-teal-200 text-teal-950',
    activeSurface: 'bg-teal-600 border-teal-700 text-white',
    badge: 'bg-teal-600 text-white',
    activeBadge: 'bg-white text-teal-800',
    headerBg: 'bg-gradient-to-r from-teal-50 via-white to-white border-teal-200',
    pill: 'bg-teal-100 text-teal-800',
  },
  {
    name: 'sky',
    accent: '#0284c7',
    surface: 'bg-sky-50/90 border-sky-200 text-sky-950',
    activeSurface: 'bg-sky-600 border-sky-700 text-white',
    badge: 'bg-sky-600 text-white',
    activeBadge: 'bg-white text-sky-800',
    headerBg: 'bg-gradient-to-r from-sky-50 via-white to-white border-sky-200',
    pill: 'bg-sky-100 text-sky-800',
  },
  {
    name: 'indigo',
    accent: '#4f46e5',
    surface: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
    activeSurface: 'bg-indigo-600 border-indigo-700 text-white',
    badge: 'bg-indigo-600 text-white',
    activeBadge: 'bg-white text-indigo-800',
    headerBg: 'bg-gradient-to-r from-indigo-50 via-white to-white border-indigo-200',
    pill: 'bg-indigo-100 text-indigo-800',
  },
  {
    name: 'amber',
    accent: '#d97706',
    surface: 'bg-amber-50/90 border-amber-200 text-amber-950',
    activeSurface: 'bg-amber-600 border-amber-700 text-white',
    badge: 'bg-amber-600 text-white',
    activeBadge: 'bg-white text-amber-800',
    headerBg: 'bg-gradient-to-r from-amber-50 via-white to-white border-amber-200',
    pill: 'bg-amber-100 text-amber-800',
  },
  {
    name: 'rose',
    accent: '#e11d48',
    surface: 'bg-rose-50/90 border-rose-200 text-rose-950',
    activeSurface: 'bg-rose-600 border-rose-700 text-white',
    badge: 'bg-rose-600 text-white',
    activeBadge: 'bg-white text-rose-800',
    headerBg: 'bg-gradient-to-r from-rose-50 via-white to-white border-rose-200',
    pill: 'bg-rose-100 text-rose-800',
  },
  {
    name: 'violet',
    accent: '#7c3aed',
    surface: 'bg-violet-50/90 border-violet-200 text-violet-950',
    activeSurface: 'bg-violet-600 border-violet-700 text-white',
    badge: 'bg-violet-600 text-white',
    activeBadge: 'bg-white text-violet-800',
    headerBg: 'bg-gradient-to-r from-violet-50 via-white to-white border-violet-200',
    pill: 'bg-violet-100 text-violet-800',
  },
];

export function floorTheme(index) {
  return FLOOR_THEMES[index % FLOOR_THEMES.length];
}

const BED_CARD_STYLE = {
  AVAILABLE: 'border-emerald-300 border-b-emerald-500 bg-emerald-50/80 hover:bg-emerald-50 text-emerald-950',
  OCCUPIED: 'border-sky-300 border-b-sky-500 bg-sky-50/85 hover:bg-sky-50 text-sky-950',
  RESERVED: 'border-amber-300 border-b-amber-500 bg-amber-50/85 hover:bg-amber-50 text-amber-950',
  MAINTENANCE: 'border-slate-300 border-b-slate-400 bg-slate-100 hover:bg-slate-200/70 text-slate-700',
};

/** Interactive 3D floor stack (top floor down to Ground Floor 0) with clean silver floor-card shadows. */
export function Building3DStack({ floors, selectedFloorId, onSelectFloor }) {
  const stacked = [...floors].sort((a, b) => b.floorNumber - a.floorNumber);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Building2 className="size-4" aria-hidden />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Hospital Building</h3>
            <p className="text-[11px] text-slate-500">Click any floor level</p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {floors.length}F
        </span>
      </div>

      <div className="space-y-3">
        {stacked.map((floor) => {
          const theme = floor.theme;
          const active = floor.id === selectedFloorId;
          const total = floor.stats.total;
          const pct = (n) => (total > 0 ? `${(n / total) * 100}%` : '0%');

          return (
            <button
              key={floor.id}
              type="button"
              onClick={() => onSelectFloor(floor.id)}
              aria-pressed={active}
              className={`block w-full rounded-xl border px-3 py-2.5 text-left transition-all duration-200 focus:outline-none ${
                active
                  ? `${theme.activeSurface} -translate-y-0.5 translate-x-1 shadow-[0_5px_0_0_#94a3b8,0_12px_20px_-6px_rgba(15,23,42,0.22)]`
                  : `${theme.surface} shadow-[0_4px_0_0_#cbd5e1,0_6px_12px_-4px_rgba(15,23,42,0.10)] hover:-translate-y-0.5 hover:shadow-[0_5px_0_0_#94a3b8,0_10px_16px_-4px_rgba(15,23,42,0.14)]`
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex shrink-0 items-center justify-center rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                      active ? theme.activeBadge : theme.badge
                    }`}
                  >
                    F{floor.floorNumber}
                  </span>
                  <span className="truncate text-sm font-semibold">{floor.name}</span>
                </div>
                <span className={`shrink-0 text-xs font-semibold tabular-nums ${active ? 'text-white/95' : 'text-slate-700'}`}>
                  {floor.stats.available}/{total} free
                </span>
              </div>

              <div className={`mt-2 flex h-1.5 w-full overflow-hidden rounded-full ${active ? 'bg-black/20' : 'bg-white/80 ring-1 ring-black/5'}`}>
                {total > 0 && (
                  <>
                    <span style={{ width: pct(floor.stats.occupied) }} className="bg-sky-500 transition-all" />
                    <span style={{ width: pct(floor.stats.reserved) }} className="bg-amber-400 transition-all" />
                    <span style={{ width: pct(floor.stats.available) }} className="bg-emerald-500 transition-all" />
                    <span style={{ width: pct(floor.stats.maintenance) }} className="bg-slate-400 transition-all" />
                  </>
                )}
              </div>

              <div className={`mt-1.5 flex items-center justify-between text-[11px] ${active ? 'text-white/85' : 'text-slate-600'}`}>
                <span>{floor.rooms.length} room{floor.rooms.length === 1 ? '' : 's'}</span>
                <span>{floor.stats.occupied} occupied</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Clickable Recharts stacked bar chart of floor bed occupancy + room-type utilization bars. */
export function FloorOccupancyGraph({ floors, selectedFloorId, onSelectFloor }) {
  const chartData = floors.map((f) => ({
    id: f.id,
    label: `F${f.floorNumber} · ${f.name}`,
    shortLabel: `F${f.floorNumber}`,
    name: f.name,
    available: f.stats.available,
    occupied: f.stats.occupied,
    reserved: f.stats.reserved,
    maintenance: f.stats.maintenance,
    total: f.stats.total,
    accent: f.theme.accent,
  }));

  const byRoomType = new Map();
  floors.forEach((f) => {
    f.rooms.forEach((r) => {
      const entry = byRoomType.get(r.roomType) || { type: r.roomType, occupied: 0, total: 0 };
      entry.total += r.beds.length;
      entry.occupied += r.beds.filter((b) => b.status === 'OCCUPIED').length;
      byRoomType.set(r.roomType, entry);
    });
  });
  const typeRows = Array.from(byRoomType.values());

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Beds by floor</h3>
            <p className="text-xs text-slate-500">Click any floor bar to inspect its rooms below</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-xs bg-emerald-500" />Available</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-xs bg-sky-500" />Occupied</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-xs bg-amber-400" />Reserved</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-xs bg-slate-400" />Maintenance</span>
          </div>
        </div>
        <div className="h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              onClick={(state) => {
                const clicked = state?.activePayload?.[0]?.payload;
                if (clicked?.id) onSelectFloor(clicked.id);
              }}
            >
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                      <p className="mb-1.5 font-semibold text-slate-900">{d.label} ({d.total} beds)</p>
                      <div className="space-y-0.5 tabular-nums">
                        <p className="text-emerald-700">Available: <strong>{d.available}</strong></p>
                        <p className="text-sky-700">Occupied: <strong>{d.occupied}</strong></p>
                        <p className="text-amber-700">Reserved: <strong>{d.reserved}</strong></p>
                        <p className="text-slate-600">Maintenance: <strong>{d.maintenance}</strong></p>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar dataKey="occupied" stackId="beds" fill="#0ea5e9" maxBarSize={44} className="cursor-pointer">
                {chartData.map((entry) => (
                  <Cell key={entry.id} fillOpacity={entry.id === selectedFloorId ? 1 : 0.72} />
                ))}
              </Bar>
              <Bar dataKey="reserved" stackId="beds" fill="#f59e0b" maxBarSize={44} className="cursor-pointer">
                {chartData.map((entry) => (
                  <Cell key={entry.id} fillOpacity={entry.id === selectedFloorId ? 1 : 0.72} />
                ))}
              </Bar>
              <Bar dataKey="available" stackId="beds" fill="#10b981" maxBarSize={44} className="cursor-pointer">
                {chartData.map((entry) => (
                  <Cell key={entry.id} fillOpacity={entry.id === selectedFloorId ? 1 : 0.72} />
                ))}
              </Bar>
              <Bar dataKey="maintenance" stackId="beds" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={44} className="cursor-pointer">
                {chartData.map((entry) => (
                  <Cell key={entry.id} fillOpacity={entry.id === selectedFloorId ? 1 : 0.72} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Clickable color-coded floor quick pills below chart */}
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {floors.map((floor) => {
            const active = floor.id === selectedFloorId;
            return (
              <button
                key={floor.id}
                type="button"
                onClick={() => onSelectFloor(floor.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active ? floor.theme.activeSurface : `${floor.theme.surface} hover:shadow-xs`
                }`}
              >
                <span className="font-mono font-bold">F{floor.floorNumber}</span>
                <span>{floor.name}</span>
                <span className="opacity-80">({floor.stats.available}/{floor.stats.total})</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
        <div className="mb-3 flex items-center gap-2">
          <Layers className="size-4 text-brand-700" aria-hidden />
          <h3 className="text-sm font-semibold text-slate-900">Occupancy by room type</h3>
        </div>
        <div className="space-y-3">
          {typeRows.map((row) => {
            const pct = row.total > 0 ? Math.round((row.occupied / row.total) * 100) : 0;
            return (
              <div key={row.type} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{row.type}</span>
                  <span className="tabular-nums text-slate-500">{row.occupied}/{row.total} ({pct}%)</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-sky-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
          {typeRows.length === 0 && <p className="text-xs text-slate-500">No rooms configured yet.</p>}
        </div>
      </div>
    </div>
  );
}

/** Interactive floor room & bed map for the selected floor. */
export function FloorBedMap({ floor, statusFilter, search, currency, onSelectBed }) {
  const q = search.trim().toLowerCase();
  const rooms = floor.rooms
    .map((room) => {
      const roomMatches = q && `${room.roomNumber} ${room.roomType}`.toLowerCase().includes(q);
      const visibleBeds = room.beds.filter((bed) => {
        if (statusFilter !== 'ALL' && bed.status !== statusFilter) return false;
        if (!q || roomMatches) return true;
        return `${bed.bedNumber} ${bed.currentPatientName || ''} ${bed.currentIpdCode || ''}`.toLowerCase().includes(q);
      });
      return { ...room, visibleBeds };
    })
    .filter((room) => (statusFilter === 'ALL' && !q) || room.visibleBeds.length > 0);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className={`border-b px-4 py-3 ${floor.theme.headerBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className={`inline-flex items-center justify-center rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${floor.theme.badge}`}>
              Floor {floor.floorNumber}
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900">{floor.name}</h3>
              <p className="text-xs text-slate-500">
                {floor.rooms.length} room{floor.rooms.length === 1 ? '' : 's'} · {floor.stats.available} available · {floor.stats.occupied} occupied
              </p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${floor.theme.pill}`}>
            <Sparkles className="size-3.5" aria-hidden />
            {floor.stats.total > 0 ? `${Math.round((floor.stats.occupied / floor.stats.total) * 100)}% occupied` : 'Empty'}
          </span>
        </div>
      </div>

      <div className="p-4">
        {rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-10 text-center text-sm text-slate-500">
            {floor.rooms.length === 0
              ? `No active rooms on ${floor.name} yet.`
              : 'No beds match the selected filter on this floor.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {rooms.map((room) => (
              <div key={room.id} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">Room {room.roomNumber}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {room.roomType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{formatMoney(room.dailyCharge, currency)}/day</p>
                  </div>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-slate-500">
                    {room.visibleBeds.length} bed{room.visibleBeds.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="p-3">
                  {room.visibleBeds.length === 0 ? (
                    <p className="py-2 text-center text-xs text-slate-500">No beds in this room.</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {room.visibleBeds.map((bed) => <InteractiveBedCard key={bed.id} bed={bed} onSelect={onSelectBed} />)}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function InteractiveBedCard({ bed, onSelect }) {
  const { icon: Icon, label } = statusInfo('bed', bed.status);
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(bed)}
        className={`flex h-full w-full flex-col justify-between gap-1.5 rounded-xl border border-b-[3px] p-2.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 ${BED_CARD_STYLE[bed.status]}`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="flex items-center gap-1.5 text-xs font-bold">
            <BedDouble className="size-3.5 shrink-0 opacity-75" aria-hidden />
            <span>Bed {bed.bedNumber}</span>
          </span>
          <Icon className="size-3.5 shrink-0 opacity-75" aria-hidden />
        </div>
        <div className="min-w-0">
          {bed.currentPatientName ? (
            <>
              <p className="truncate text-xs font-semibold">{bed.currentPatientName}</p>
              <p className="truncate font-mono text-[10px] opacity-75">{bed.currentIpdCode}</p>
            </>
          ) : (
            <p className="text-[11px] font-medium opacity-80">{label}</p>
          )}
        </div>
      </button>
    </li>
  );
}
