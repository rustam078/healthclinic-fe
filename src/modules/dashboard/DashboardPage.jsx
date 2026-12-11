import { useQuery } from '@tanstack/react-query';
import {
  Activity, BedDouble, CalendarDays, CalendarPlus, Inbox, IndianRupee, UserPlus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { dashboardApi } from '../../api/endpoints';
import { useFilters } from '../../hooks/useFilters';
import { useLiveList } from '../../hooks/useLiveList';
import { useAuth } from '../../context/AuthContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { ErrorState, Skeleton } from '../../components/ui/States';
import Button from '../../components/ui/Button';
import StatCard, { StatGrid } from '../../components/report/StatCard';
import { DonutChart, SpiderChart } from '../../components/report/charts';
import { formatMoney } from '../../utils/format';
import { periodLabel, resolvePeriod } from './dashboardPeriod';
import PeriodPicker from './PeriodPicker';
import {
  AdmissionRow, BedMeter, ListCard, PatientRow, ScheduleRow, ViewAll, WalkInRow,
} from './DashboardWidgets';
import ReportSelector from './ReportSelector';

const STATUS_DONUT_META = [
  { key: 'SCHEDULED', name: 'Waiting', color: '#0284c7' },
  { key: 'COMPLETED', name: 'Completed', color: '#059669' },
  { key: 'ADMITTED', name: 'Admitted', color: '#d97706' },
  { key: 'NO_SHOW', name: 'Missed', color: '#64748b' },
];

const SOURCE_DONUT_META = [
  { key: 'APPOINTMENT', name: 'OPD Fee', color: '#7c3aed' },
  { key: 'IPD_INTERIM', name: 'IPD Interim', color: '#0284c7' },
  { key: 'IPD_DISCHARGE', name: 'IPD Final', color: '#059669' },
];

/** Modern, role-aware clinic overview with period filtering, donut/spider analytics, and roomy operational lists. */
export default function DashboardPage() {
  const { user, can, canDo } = useAuth();
  const [filters, setFilters] = useFilters({ period: 'today', from: '', to: '' });
  const range = resolvePeriod(filters);
  const query = useQuery({
    queryKey: [dashboardApi.key, range],
    queryFn: () => dashboardApi.get(range),
    ...useLiveList(),
  });
  const canBook = can('APPOINTMENT', 'WRITE') && canDo('APPOINTMENT_BOOK');
  const label = periodLabel(filters.period, range);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome, ${user.fullName} · ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date())}`}
        actions={(
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {canBook && <Button variant="secondary" icon={CalendarPlus} to="/appointments/new">Book appointment</Button>}
            <PeriodPicker filters={filters} setFilters={setFilters} range={range} />
          </div>
        )}
      />

      {query.isPending && <Card className="mt-4"><Skeleton rows={8} /></Card>}
      {query.isError && <Card className="mt-4"><ErrorState error={query.error} onRetry={query.refetch} /></Card>}
      {query.data && (
        <div className={query.isFetching && !query.isPending ? 'opacity-75 transition-opacity' : ''}>
          <Overview data={query.data} range={range} periodName={label} />
        </div>
      )}
    </>
  );
}

function Overview({ data, range, periodName }) {
  const { can } = useAuth();
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const canAppt = can('APPOINTMENT');
  const canRevenue = can('REVENUE');
  const canIpd = can('IPD');
  const canPatient = can('PATIENT');
  const analyticsCols = [canAppt, canRevenue, canAppt || canIpd || canPatient].filter(Boolean).length;

  return (
    <div className="mt-4 space-y-5">
      <HeadlineCards data={data} periodName={periodName} />

      {analyticsCols > 0 && (
        <div className={`grid grid-cols-1 gap-5 ${analyticsCols === 3 ? 'lg:grid-cols-3' : analyticsCols === 2 ? 'lg:grid-cols-2' : ''}`}>
          {canAppt && <AppointmentMixCard data={data} periodName={periodName} />}
          {canRevenue && <RevenueMixCard data={data} periodName={periodName} />}
          {(canAppt || canIpd || canPatient) && <ActivitySpiderCard data={data} periodName={periodName} canIpd={canIpd} />}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {canAppt && (
          <ListCard
            title="Today's queue"
            subtitle={`${data.counts.TODAY_WAITING || 0} waiting · ${data.counts.TODAY_COMPLETED || 0} completed`}
            action={<ViewAll to="/appointments" />}
            items={data.todaySchedule}
            empty="No appointments today"
            render={(a) => <ScheduleRow appointment={a} />}
          />
        )}
        {canAppt && (
          <ListCard
            title="Today's walk-ins"
            subtitle={`${data.counts.PENDING_WALK_INS || 0} awaiting doctor · ${data.counts.TODAY_WALK_INS_ACTIVE || 0} active`}
            action={<ViewAll to="/appointments?tab=walk-ins" />}
            items={data.todayWalkIns}
            empty="No guest walk-ins today"
            render={(w) => <WalkInRow walkIn={w} />}
          />
        )}
        {canIpd && (
          <ListCard
            title="Current admissions"
            subtitle={`${data.beds.AVAILABLE || 0} of ${data.beds.TOTAL || 0} beds free`}
            action={<ViewAll to="/ipd" />}
            items={data.currentAdmissions}
            empty="No patients currently admitted"
            render={(a) => <AdmissionRow admission={a} currency={currency} showBalance={canRevenue} />}
          />
        )}
        {canPatient && (
          <ListCard
            title="Recently registered"
            subtitle={`${data.counts.NEW_PATIENTS_IN_PERIOD || 0} new in ${periodName.toLowerCase()}`}
            action={<ViewAll to="/patients" />}
            items={data.recentPatients}
            empty="No patients registered yet"
            render={(p) => <PatientRow patient={p} />}
          />
        )}
      </div>

      <ReportSelector from={range.from} to={range.to} revenue={data.revenue} />
    </div>
  );
}

function HeadlineCards({ data, periodName }) {
  const navigate = useNavigate();
  const { can, canDo } = useAuth();
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const { counts, beds, revenue } = data;
  const cards = [];

  if (can('APPOINTMENT')) {
    const periodTotal = data.appointmentStatus?.TOTAL || 0;
    const isToday = data.from === data.to;
    cards.push(
      <StatCard
        key="appts"
        label={isToday ? "Today's queue" : `Appointments (${periodName})`}
        value={isToday ? (counts.TODAY_APPOINTMENTS || 0) : periodTotal}
        hint={`${counts.TODAY_WAITING || 0} waiting · ${counts.TODAY_COMPLETED || 0} done · ${counts.UPCOMING_APPOINTMENTS || 0} upcoming`}
        icon={CalendarDays}
        accent="brand"
        onClick={() => navigate('/appointments')}
      />,
    );
  }

  if (can('REVENUE') && revenue) {
    const cash = formatMoney(revenue.byMethod?.CASH || 0, currency);
    cards.push(
      <StatCard
        key="revenue"
        label={`Revenue (${periodName})`}
        value={formatMoney(revenue.totalCollected || 0, currency)}
        hint={`${revenue.transactionCount || 0} payment${revenue.transactionCount === 1 ? '' : 's'} · Cash ${cash}`}
        icon={IndianRupee}
        accent="good"
        onClick={() => navigate(`/revenue?from=${data.from}&to=${data.to}`)}
      />,
    );
  }

  if (can('IPD')) {
    cards.push(
      <StatCard
        key="ipd"
        label="Currently admitted"
        value={counts.CURRENTLY_ADMITTED || 0}
        hint={`${beds.AVAILABLE || 0} of ${beds.TOTAL || 0} beds free · ${counts.ADMISSIONS_IN_PERIOD || 0} in / ${counts.DISCHARGES_IN_PERIOD || 0} out`}
        icon={BedDouble}
        accent="info"
        onClick={() => navigate('/ipd')}
      />,
    );
  }

  if (can('APPOINTMENT') && canDo('APPOINTMENT_APPROVE_DELETE') && (counts.PENDING_DELETE_REQUESTS || 0) > 0) {
    cards.push(
      <StatCard
        key="requests"
        label="Delete requests"
        value={counts.PENDING_DELETE_REQUESTS}
        hint="Waiting for approval"
        icon={Inbox}
        accent="warning"
        onClick={() => navigate('/appointments?tab=requests')}
      />,
    );
  } else if (can('APPOINTMENT')) {
    cards.push(
      <StatCard
        key="walkins"
        label="Today's walk-ins"
        value={counts.TODAY_WALK_INS_ACTIVE || 0}
        hint={`${counts.PENDING_WALK_INS || 0} awaiting doctor · ${counts.PRIORITY_REQUESTS || 0} priority`}
        icon={UserPlus}
        accent={(counts.PENDING_WALK_INS || 0) > 0 ? 'warning' : 'neutral'}
        onClick={() => navigate('/appointments?tab=walk-ins')}
      />,
    );
  } else if (can('PATIENT')) {
    cards.push(
      <StatCard
        key="patients"
        label={`New patients (${periodName})`}
        value={counts.NEW_PATIENTS_IN_PERIOD || 0}
        hint="Registered in period"
        icon={UserPlus}
        accent="neutral"
        onClick={() => navigate('/patients')}
      />,
    );
  }

  return <StatGrid columns={4}>{cards}</StatGrid>;
}

function AppointmentMixCard({ data, periodName }) {
  const statusMap = data.appointmentStatus || {};
  const typeMap = data.appointmentType || {};
  const chartData = STATUS_DONUT_META.map((item) => ({ ...item, value: statusMap[item.key] || 0 }));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Appointments" subtitle={periodName} icon={CalendarDays} />
      <CardBody className="flex flex-1 flex-col justify-between gap-4">
        <DonutChart data={chartData} centerLabel="Visits" emptyText="No appointments in this period" />
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs">
          <span className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-800">
            Consultations: <strong className="tabular-nums">{typeMap.CONSULTATION || 0}</strong>
          </span>
          <span className="rounded-full bg-teal-50 px-2.5 py-1 font-medium text-teal-800">
            Follow-ups: <strong className="tabular-nums">{typeMap.FOLLOW_UP || 0}</strong>
          </span>
        </div>
      </CardBody>
    </Card>
  );
}

function RevenueMixCard({ data, periodName }) {
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const revenue = data.revenue;
  const bySource = revenue?.bySource || {};
  const byMethod = revenue?.byMethod || {};
  const total = Number(revenue?.totalCollected || 0);
  const due = Number(revenue?.ipdBalanceDue || 0);
  const chartData = SOURCE_DONUT_META.map((item) => ({ ...item, value: Number(bySource[item.key] || 0) }));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Revenue & collections"
        subtitle={periodName}
        icon={IndianRupee}
        actions={due > 0 && (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 tabular-nums">
            IPD due {formatMoney(due, currency)}
          </span>
        )}
      />
      <CardBody className="flex flex-1 flex-col justify-between gap-4">
        <DonutChart
          data={chartData}
          centerLabel="Collected"
          centerValue={formatMoney(total, currency)}
          valueFormatter={(v) => formatMoney(v, currency)}
          emptyText="No payments collected in this period"
        />
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'].map((method) => {
            const amt = Number(byMethod[method] || 0);
            if (!amt && method !== 'CASH' && method !== 'UPI') return null;
            return (
              <span key={method} className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700 tabular-nums">
                {method === 'BANK_TRANSFER' ? 'Bank' : method}: <strong className="text-slate-900">{formatMoney(amt, currency)}</strong>
              </span>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}

function ActivitySpiderCard({ data, periodName, canIpd }) {
  const { counts, appointmentType = {}, beds = {} } = data;
  const radarData = [
    { subject: 'Consults', value: Number(appointmentType.CONSULTATION || 0) },
    { subject: 'Follow-ups', value: Number(appointmentType.FOLLOW_UP || 0) },
    { subject: 'Walk-ins', value: Number(counts.WALK_INS_IN_PERIOD ?? counts.TODAY_WALK_INS_TOTAL ?? 0) },
    { subject: 'Admissions', value: Number(counts.ADMISSIONS_IN_PERIOD || 0) },
    { subject: 'Discharges', value: Number(counts.DISCHARGES_IN_PERIOD || 0) },
    { subject: 'New patients', value: Number(counts.NEW_PATIENTS_IN_PERIOD || 0) },
  ];

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Clinic activity radar" subtitle={periodName} icon={Activity} />
      <CardBody className="flex flex-1 flex-col justify-between gap-3">
        <SpiderChart data={radarData} height={200} />
        {canIpd && <BedMeter beds={beds} />}
      </CardBody>
    </Card>
  );
}
