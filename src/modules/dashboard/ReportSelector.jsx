import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { appointmentsApi, ipdApi } from '../../api/endpoints';
import { useReport } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { SelectField } from '../../components/form/Fields';
import Button from '../../components/ui/Button';
import { CHART_KINDS, DonutChart, PALETTE, TrendChart, fillDays } from '../../components/report/charts';
import { formatMoney, labelize } from '../../utils/format';
import { summarise as summariseAppointments } from '../appointment/AppointmentReport';
import { summarise as summariseIpd } from '../ipd/IpdReport';

const REPORTS = [
  { id: 'appointment', label: 'Appointment report', module: 'APPOINTMENT', api: appointmentsApi, summarise: summariseAppointments, unit: 'appointments', link: '/appointments?tab=reports' },
  { id: 'revenue', label: 'Revenue report', module: 'REVENUE', link: '/revenue' },
  { id: 'ipd', label: 'IPD report', module: 'IPD', api: ipdApi, summarise: summariseIpd, unit: 'admissions', link: '/ipd?tab=reports' },
];

/** Period report snapshot supporting Appointment, Revenue, and IPD reports with Bar/Line/Area & Donut visuals. */
export default function ReportSelector({ from, to, revenue }) {
  const { can } = useAuth();
  const reports = REPORTS.filter((report) => can(report.module));
  const [selected, setSelected] = useState(reports[0]?.id || '');

  useEffect(() => {
    if (reports.length && !reports.some((r) => r.id === selected)) {
      setSelected(reports[0].id);
    }
  }, [reports, selected]);

  const report = reports.find((item) => item.id === selected);
  if (!report) return null;

  const fullLink = report.id === 'revenue'
    ? `${report.link}?from=${from}&to=${to}`
    : `${report.link}&from=${from}&to=${to}`;

  return (
    <Card>
      <CardHeader
        title="Reports"
        subtitle="Detailed figures and daily trends for the selected period"
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <SelectField
                aria-label="Choose report"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                options={reports.map((item) => ({ value: item.id, label: item.label }))}
              />
            </div>
            <Button variant="secondary" size="sm" to={fullLink} icon={ArrowRight}>Full report</Button>
          </div>
        )}
      />
      <CardBody>
        {report.id === 'revenue'
          ? <RevenueSnapshot revenue={revenue} from={from} to={to} />
          : <ModuleReportSnapshot key={report.id} report={report} from={from} to={to} />}
      </CardBody>
    </Card>
  );
}

function RevenueSnapshot({ revenue, from, to }) {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const multiDay = from !== to;
  const [kind, setKind] = useState('bar');

  const bySource = revenue?.bySource || {};
  const byMethod = revenue?.byMethod || {};
  const total = Number(revenue?.totalCollected || 0);
  const opdTotal = Number(bySource.APPOINTMENT || 0);
  const ipdTotal = Number(bySource.IPD_INTERIM || 0) + Number(bySource.IPD_DISCHARGE || 0);

  const figures = [
    { label: 'Total collected', value: formatMoney(total, currency) },
    { label: 'Paid transactions', value: revenue?.transactionCount ?? 0 },
    { label: 'OPD consultation fees', value: formatMoney(opdTotal, currency) },
    { label: 'IPD collections', value: formatMoney(ipdTotal, currency) },
    { label: 'Pending IPD balance', value: formatMoney(revenue?.ipdBalanceDue || 0, currency) },
  ];

  const methodData = Object.entries(byMethod).map(([key, val], idx) => ({
    key,
    name: labelize(key),
    value: Number(val || 0),
    color: PALETTE[idx % PALETTE.length],
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        {figures.map((figure) => (
          <div key={figure.label} className="rounded-lg bg-slate-50 px-3 py-2.5">
            <dt className="text-xs text-slate-500">{figure.label}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <div className="min-w-0">
        {multiDay ? (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-700">Revenue collected per day</p>
              <ChartSwitcher kind={kind} onChange={setKind} />
            </div>
            <TrendChart
              data={fillDays(revenue?.dailyTrend || {}, from, to)}
              unit=""
              height={260}
              kind={kind}
              valueFormatter={(v) => formatMoney(v, currency)}
            />
          </>
        ) : (
          <div className="flex h-full flex-col justify-center">
            <p className="mb-3 text-sm font-medium text-slate-700">Collection by payment method</p>
            <DonutChart
              data={methodData}
              centerLabel="Collected"
              centerValue={formatMoney(total, currency)}
              valueFormatter={(v) => formatMoney(v, currency)}
              height={210}
              emptyText="No completed collections in this day"
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ModuleReportSnapshot({ report, from, to }) {
  const [kind, setKind] = useState('bar');
  const query = useReport(report.api, { from, to, size: 1 });
  const { data: settings } = useClinicSettings();
  const multiDay = from !== to;

  if (query.isPending) return <Skeleton rows={4} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const { figures } = report.summarise(query.data, settings?.currencySymbol);

  const summary = query.data?.summary || {};
  const breakdownEntries = Object.entries(summary)
    .filter(([key]) => key !== 'TOTAL')
    .map(([key, value], idx) => ({
      key,
      name: labelize(key === 'SCHEDULED' ? 'WAITING' : key === 'NO_SHOW' ? 'MISSED' : key),
      value: Number(value || 0),
      color: PALETTE[idx % PALETTE.length],
    }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        {figures.map((figure) => (
          <div key={figure.label} className="rounded-lg bg-slate-50 px-3 py-2.5">
            <dt className="text-xs text-slate-500">{figure.label}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
      <div className="min-w-0">
        {multiDay ? (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-700">{report.unit === 'appointments' ? 'Appointments' : 'Admissions'} per day</p>
              <ChartSwitcher kind={kind} onChange={setKind} />
            </div>
            <TrendChart data={fillDays(query.data.trend, from, to)} unit={report.unit} height={260} kind={kind} />
          </>
        ) : (
          <div className="flex h-full flex-col justify-center">
            <p className="mb-3 text-sm font-medium text-slate-700">Status distribution</p>
            <DonutChart
              data={breakdownEntries}
              centerLabel={report.unit}
              height={210}
              emptyText={`No ${report.unit} on this date`}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ChartSwitcher({ kind, onChange }) {
  return (
    <div role="group" aria-label="Graph type" className="inline-flex rounded-lg bg-slate-100 p-1">
      {CHART_KINDS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={kind === option.id}
          onClick={() => onChange(option.id)}
          className={`rounded-md px-3 py-1 text-xs font-medium pointer-coarse:min-h-9 ${
            kind === option.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
