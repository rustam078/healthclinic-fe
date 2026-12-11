import { useQuery } from '@tanstack/react-query';
import { bedsApi } from '../api/endpoints';
import { useClinicSettings } from './useClinicSettings';
import { formatMoney, labelize } from '../utils/format';

/** Beds that can take a new admission, grouped by room; the current bed of an admission stays listed. */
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

function groupByRoom(beds, currency) {
  const groups = new Map();
  beds.forEach((bed) => {
    const rate = formatMoney(bed.dailyCharge, currency);
    const roomLabel = `Room ${bed.roomNumber} · ${labelize(bed.roomType)} · ${rate}/day`;
    if (!groups.has(roomLabel)) groups.set(roomLabel, []);
    const reserved = bed.status === 'RESERVED';
    groups.get(roomLabel).push({
      value: String(bed.id),
      label: `Bed ${bed.bedNumber}`,
      displayLabel: `Room ${bed.roomNumber} · Bed ${bed.bedNumber} (${labelize(bed.roomType)} · ${rate}/day)`,
      badge: reserved ? 'Reserved' : bed.status === 'OCCUPIED' ? 'Current' : 'Available',
      badgeClass: reserved
        ? 'bg-amber-100 text-amber-800'
        : bed.status === 'OCCUPIED'
          ? 'bg-sky-100 text-sky-800'
          : 'bg-emerald-100 text-emerald-800',
      searchText: `${bed.roomNumber} ${bed.roomType} ${labelize(bed.roomType)} bed ${bed.bedNumber} ${rate}`,
    });
  });
  return [...groups].map(([label, options]) => ({ label, options }));
}
