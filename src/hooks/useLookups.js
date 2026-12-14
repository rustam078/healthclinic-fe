import { useQuery } from '@tanstack/react-query';
import { bedsApi, roomTypesApi } from '../api/endpoints';
import { useClinicSettings } from './useClinicSettings';
import { formatMoney } from '../utils/format';

/** Beds that can take a new admission, grouped by floor and room; the current bed of an admission stays listed. */
export function useBedOptions(currentBedId) {
  const { data: settings } = useClinicSettings();
  const query = useQuery({
    queryKey: [bedsApi.key, 'options'],
    queryFn: () => bedsApi.list({ size: 200 }),
  });
  const beds = (query.data?.content || []).filter((bed) => ['AVAILABLE', 'RESERVED'].includes(bed.status) || bed.id === currentBedId);
  return {
    options: groupByRoom(beds, settings?.currencySymbol),
    beds,
    isLoading: query.isPending,
    empty: !query.isPending && beds.length === 0,
  };
}

/** Room type filter/select options loaded dynamically from configured room types. */
export function useRoomTypeOptions({ onlyActive = false } = {}) {
  const query = useQuery({
    queryKey: [roomTypesApi.key, onlyActive ? 'active' : 'all'],
    queryFn: () => roomTypesApi.list({ size: 100, ...(onlyActive ? { status: 'ACTIVE' } : {}) }),
  });
  const items = query.data?.content || [];
  return {
    items,
    options: items.map((item) => ({ value: String(item.id), label: item.name })),
    isLoading: query.isPending,
  };
}

function groupByRoom(beds, currency) {
  const groups = new Map();
  beds.forEach((bed) => {
    const rate = formatMoney(bed.dailyCharge, currency);
    const floorPrefix = bed.floorName ? `${bed.floorName} · ` : '';
    const roomLabel = `${floorPrefix}Room ${bed.roomNumber} · ${bed.roomType} · ${rate}/day`;
    if (!groups.has(roomLabel)) groups.set(roomLabel, []);
    const reserved = bed.status === 'RESERVED';
    groups.get(roomLabel).push({
      value: String(bed.id),
      label: `Bed ${bed.bedNumber}`,
      displayLabel: `${floorPrefix}Room ${bed.roomNumber} · Bed ${bed.bedNumber} (${bed.roomType} · ${rate}/day)`,
      badge: reserved ? 'Reserved' : bed.status === 'OCCUPIED' ? 'Current' : 'Available',
      badgeClass: reserved
        ? 'bg-amber-100 text-amber-800'
        : bed.status === 'OCCUPIED'
          ? 'bg-sky-100 text-sky-800'
          : 'bg-emerald-100 text-emerald-800',
      searchText: `${bed.floorName || ''} ${bed.roomNumber} ${bed.roomType} bed ${bed.bedNumber} ${rate}`,
    });
  });
  return [...groups].map(([label, options]) => ({ label, options }));
}
