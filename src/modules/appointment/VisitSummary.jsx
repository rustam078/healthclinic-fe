import { useQuery } from '@tanstack/react-query';
import { appointmentsApi } from '../../api/endpoints';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatDate, formatMoney } from '../../utils/format';

/**
 * What this booking will be: consultation (fee from settings) or free follow-up within the validity days
 * of the patient's last completed consultation. The server makes the final decision when booking.
 */
export default function VisitSummary({ patientId, date }) {
  const { data: settings } = useClinicSettings();
  const preview = useQuery({
    queryKey: [appointmentsApi.key, 'preview', patientId, date],
    queryFn: () => appointmentsApi.preview({ patientId, date }),
    enabled: Boolean(date),
  });
  const visit = preview.data;
  if (!visit) return null;
  const free = visit.type === 'FOLLOW_UP';

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" aria-live="polite">
      <StatusBadge domain="visit" value={visit.type} />
      <span className="font-semibold text-slate-900">{free ? 'Free' : formatMoney(visit.fee, settings?.currencySymbol)}</span>
      <span className="text-xs text-slate-500">
        {free ? `Follow-up valid till ${formatDate(visit.followUpValidUntil)}`
          : `Follow-ups free till ${formatDate(visit.followUpValidUntil)}`}
      </span>
    </div>
  );
}
