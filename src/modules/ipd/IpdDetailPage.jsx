import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity, ArrowLeftRight, BedDouble, CalendarRange, FileText, IndianRupee,
  LogOut, Plus, Printer, Trash2, UserRound,
} from 'lucide-react';
import { ipdApi } from '../../api/endpoints';
import { useApiMutation, useItem } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import { usePrint } from '../../context/PrintContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import PageHeader from '../../components/layout/PageHeader';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { QueryState } from '../../components/ui/States';
import DetailList from '../../components/ui/DetailList';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import PatientLink from '../../components/data/PatientLink';
import ActivityTimeline from '../../components/data/ActivityTimeline';
import { formatDate, formatDateTime, formatMoney, labelize } from '../../utils/format';
import AddChargesModal from './AddChargesModal';
import CollectIpdPaymentModal from './CollectIpdPaymentModal';
import DischargeModal from './DischargeModal';
import TransferBedModal from './TransferBedModal';
import { AdmissionRecordPrint, DischargeSummaryPrint } from './IpdPrints';

const UNIT_SHORT = { PER_HOUR: 'hr', PER_DAY: 'day', PER_UNIT: 'unit', FIXED: null };

const CATEGORY_TONE = {
  SERVICE: 'bg-sky-50 text-sky-700 border-sky-200',
  TEST: 'bg-violet-50 text-violet-700 border-violet-200',
  MEDICATION: 'bg-amber-50 text-amber-800 border-amber-200',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function IpdDetailPage() {
  const { id } = useParams();
  const query = useItem(ipdApi, id);
  return <QueryState query={query}>{(admission) => <IpdDetail admission={admission} />}</QueryState>;
}

function IpdDetail({ admission }) {
  const { can } = useAuth();
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;
  const discharged = admission.status === 'DISCHARGED';
  const canEditCharges = can('IPD', 'WRITE') && !discharged;
  const [addingCharges, setAddingCharges] = useState(false);

  const roomTotal = Number(admission.roomChargesTotal ?? admission.estimatedCharges ?? 0);
  const serviceTotal = Number(admission.serviceChargesTotal ?? 0);
  const subtotal = Number(admission.subtotalAmount ?? (roomTotal + serviceTotal));
  const netPayable = Number(admission.netPayableAmount ?? subtotal);
  const paidAmount = Number(admission.paidAmount ?? 0);
  const balanceDue = Math.max(0, Number(admission.balanceDue ?? (netPayable - paidAmount)));
  const paid = admission.paymentStatus === 'PAID';
  const charges = admission.charges || [];
  const stays = admission.stays || [];
  const payments = admission.payments || [];

  return (
    <>
      <PageHeader
        title={admission.patientName}
        breadcrumbs={[{ label: 'IPD', to: '/ipd' }, { label: admission.ipdCode }]}
        subtitle={(
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{admission.ipdCode}</span>
            <StatusBadge domain="ipd" value={admission.status} />
            {paid && (
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                Paid · {labelize(admission.paymentMethod || 'CASH')}
              </span>
            )}
          </span>
        )}
        actions={<IpdActions admission={admission} currency={currency} />}
      />

      {/* Top KPI Summary Strip */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          icon={BedDouble}
          tone="bg-brand-50 text-brand-700"
          label={discharged ? 'Last bed' : 'Current bed'}
          value={`Rm ${admission.roomNumber} · Bed ${admission.bedNumber}`}
          sub={`${admission.roomType}${admission.floorName ? ` · ${admission.floorName}` : ''} · ${formatMoney(admission.dailyCharge, currency)}/day`}
        />
        <KpiCard
          icon={CalendarRange}
          tone="bg-sky-50 text-sky-700"
          label={discharged ? 'Total stay' : 'Stay so far'}
          value={`${admission.stayDays} day${admission.stayDays === 1 ? '' : 's'}`}
          sub={`Room: ${formatMoney(roomTotal, currency)} (${stays.length} stay${stays.length === 1 ? '' : 's'})`}
        />
        <KpiCard
          icon={Activity}
          tone="bg-violet-50 text-violet-700"
          label="Services & tests"
          value={formatMoney(serviceTotal, currency)}
          sub={`${charges.length} itemized charge${charges.length === 1 ? '' : 's'}`}
        />
        <KpiCard
          icon={IndianRupee}
          tone={paid ? 'bg-emerald-50 text-emerald-700' : balanceDue > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}
          label={paid ? 'Final paid bill' : 'Balance due'}
          value={paid ? formatMoney(netPayable, currency) : formatMoney(balanceDue, currency)}
          sub={paid
            ? (Number(admission.discountAmount || 0) > 0
              ? `After ${formatMoney(admission.discountAmount, currency)} discount`
              : 'Settled in full')
            : `Bill ${formatMoney(subtotal, currency)} · Paid ${formatMoney(paidAmount, currency)}`}
        />
      </div>

      {/* Top Row: Admission details (same width as Services) + Patient (fixed equal row height) */}
      <div className="mb-5 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card className="h-full">
            <CardHeader title="Admission details" />
            <CardBody><AdmissionDetails admission={admission} /></CardBody>
          </Card>
        </div>
        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader title="Patient" />
            <CardBody><PatientDetails admission={admission} /></CardBody>
          </Card>
        </div>
      </div>

      {/* Main 2-column balanced workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {discharged && (
            <Card>
              <CardHeader title="Discharge summary" />
              <CardBody><DischargeDetails admission={admission} /></CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title={`Services, tests & extra charges (${charges.length})`}
              subtitle="Hourly / daily equipment and date-wise tests or treatment expenses"
              actions={canEditCharges && <Button size="sm" icon={Plus} onClick={() => setAddingCharges(true)}>Add services / tests</Button>}
            />
            <CardBody className="p-0">
              <ChargesLedger admission={admission} currency={currency} canEdit={canEditCharges} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Room & bed stay history (${stays.length})`}
              subtitle="Daily rate locks on assignment; shifting charges one room per calendar day"
            />
            <CardBody className="p-0">
              <StayHistory stays={stays} total={roomTotal} currency={currency} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Payments received (${payments.length})`}
              subtitle="Interim advances collected during stay and final discharge settlement"
            />
            <CardBody className="p-0">
              <PaymentsHistory payments={payments} paidAmount={paidAmount} currency={currency} />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <Card>
            <CardHeader title="Financial summary" />
            <CardBody><BillBreakdown admission={admission} currency={currency} /></CardBody>
          </Card>

          <Card>
            <CardHeader title="Activity timeline" />
            <CardBody className="h-[470px] overflow-y-auto">
              <ActivityTimeline params={{ entityType: 'IPD_ADMISSION', entityId: admission.id }} />
            </CardBody>
          </Card>
        </div>
      </div>

      <AddChargesModal admission={admission} open={addingCharges} onClose={() => setAddingCharges(false)} currency={currency} />
    </>
  );
}

function KpiCard({ icon: Icon, tone, label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1 truncate text-base font-semibold tabular-nums text-slate-900">{value}</p>
          {sub && <p className="mt-0.5 truncate text-xs text-slate-500">{sub}</p>}
        </div>
        <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
    </div>
  );
}

function ChargesLedger({ admission, currency, canEdit }) {
  const charges = admission.charges || [];
  const [filterCat, setFilterCat] = useState('ALL');
  const [removing, setRemoving] = useState(null);
  const removeMutation = useApiMutation((chargeId) => ipdApi.removeCharge(admission.id, chargeId), {
    success: 'Charge removed',
    invalidate: [ipdApi.key, 'activity'],
    onSuccess: () => setRemoving(null),
  });

  const categories = useMemo(() => {
    const present = new Set(charges.map((c) => c.category));
    return ['ALL', ...['SERVICE', 'TEST', 'MEDICATION', 'OTHER'].filter((c) => present.has(c))];
  }, [charges]);

  const visible = useMemo(
    () => (filterCat === 'ALL' ? charges : charges.filter((c) => c.category === filterCat)),
    [charges, filterCat],
  );

  const visibleTotal = useMemo(
    () => visible.reduce((sum, c) => sum + Number(c.totalAmount || 0), 0),
    [visible],
  );

  if (!charges.length) {
    return (
      <div className="px-5 py-6 text-center text-sm text-slate-500">
        No services, tests, or extra charges recorded yet.
      </div>
    );
  }

  return (
    <>
      {categories.length > 2 && (
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-4 py-2.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                filterCat === cat
                  ? 'bg-brand-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? `All (${charges.length})` : labelize(cat)}
            </button>
          ))}
        </div>
      )}

      {/* Desktop / tablet: scrollable table with clamped columns so adding 20+ items never stretches UI */}
      <div className="hidden max-h-80 overflow-y-auto sm:block">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-xs uppercase tracking-wide text-slate-500 backdrop-blur-xs">
            <tr>
              <th className="w-24 px-4 py-2.5">Date</th>
              <th className="px-3 py-2.5">Item</th>
              <th className="w-20 px-3 py-2.5 text-right">Qty</th>
              <th className="w-24 px-3 py-2.5 text-right">Rate</th>
              <th className="w-28 px-4 py-2.5 text-right">Amount</th>
              {canEdit && <th className="w-12 pr-3 py-2.5 text-right" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((charge) => (
              <tr key={charge.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-600">{formatDate(charge.chargeDate)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate font-medium text-slate-900" title={charge.description}>{charge.description}</span>
                    <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${CATEGORY_TONE[charge.category] || CATEGORY_TONE.OTHER}`}>
                      {labelize(charge.category)}
                    </span>
                  </div>
                  {charge.notes && <p className="mt-0.5 truncate text-xs text-slate-500" title={charge.notes}>{charge.notes}</p>}
                </td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-700">
                  {UNIT_SHORT[charge.billingUnit]
                    ? `${Number(charge.quantity)} ${UNIT_SHORT[charge.billingUnit]}`
                    : <span className="text-slate-400">—</span>}
                </td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-600">{formatMoney(charge.unitPrice, currency)}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap font-semibold tabular-nums text-slate-900">{formatMoney(charge.totalAmount, currency)}</td>
                {canEdit && (
                  <td className="pr-3 py-2 text-right">
                    <Button size="sm" variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => setRemoving(charge)} aria-label={`Remove ${charge.description}`}>
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: compact stacked cards */}
      <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto sm:hidden">
        {visible.map((charge) => (
          <div key={charge.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-slate-900">{charge.description}</span>
                <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${CATEGORY_TONE[charge.category] || CATEGORY_TONE.OTHER}`}>
                  {labelize(charge.category)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {UNIT_SHORT[charge.billingUnit]
                  ? `${formatDate(charge.chargeDate)} · ${Number(charge.quantity)} ${UNIT_SHORT[charge.billingUnit]} × ${formatMoney(charge.unitPrice, currency)}`
                  : `${formatDate(charge.chargeDate)} · One-time`}
              </p>
              {charge.notes && <p className="text-xs text-slate-400">{charge.notes}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <span className="text-sm font-semibold tabular-nums text-slate-900">{formatMoney(charge.totalAmount, currency)}</span>
              {canEdit && (
                <Button size="sm" variant="ghost" className="text-rose-700 hover:bg-rose-50" onClick={() => setRemoving(charge)} aria-label={`Remove ${charge.description}`}>
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {filterCat === 'ALL' ? 'Total services & tests' : `${labelize(filterCat)} subtotal`}
        </span>
        <span className="font-semibold tabular-nums text-slate-900">{formatMoney(visibleTotal, currency)}</span>
      </div>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && removeMutation.mutate(removing.id)}
        loading={removeMutation.isPending}
        title="Remove charge"
        message={removing ? `Remove "${removing.description}" (${formatMoney(removing.totalAmount, currency)}) from this admission?` : ''}
        confirmLabel="Remove"
      />
    </>
  );
}

function StayHistory({ stays, total, currency }) {
  if (!stays.length) {
    return <p className="px-5 py-4 text-sm text-slate-500">No stay segments recorded.</p>;
  }
  return (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Room / bed</th>
              <th className="px-3 py-2.5">Period</th>
              <th className="px-3 py-2.5 text-right">Days</th>
              <th className="px-3 py-2.5 text-right">Rate/day</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stays.map((stay) => (
              <tr key={stay.id} className="align-top hover:bg-slate-50/50">
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                    <span>Room {stay.roomNumber} · Bed {stay.bedNumber}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-600">{stay.roomType}</span>
                    {stay.floorName && <span className="text-xs font-normal text-slate-500">{stay.floorName}</span>}
                    {stay.current && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Current</span>}
                  </div>
                  {stay.transferNote && <p className="mt-0.5 text-xs text-slate-500">{stay.transferNote}</p>}
                </td>
                <td className="px-3 py-2.5 text-xs text-slate-600">
                  <div>{formatDateTime(stay.startedAt)}</div>
                  <div className="text-slate-400">to {stay.endedAt ? formatDateTime(stay.endedAt) : 'Ongoing'}</div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {stay.days === 0 ? <span className="text-xs text-slate-400">0 (shifted)</span> : stay.days}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{formatMoney(stay.dailyRate, currency)}</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">{formatMoney(stay.amount, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 sm:hidden">
        {stays.map((stay) => (
          <div key={stay.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                <span>Room {stay.roomNumber} · Bed {stay.bedNumber}</span>
                {stay.current && <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">Current</span>}
              </div>
              <p className="text-xs text-slate-500">
                {formatDate(stay.startedAt)} → {stay.endedAt ? formatDate(stay.endedAt) : 'Now'}
              </p>
              <p className="text-xs text-slate-500">
                {stay.days} day{stay.days === 1 ? '' : 's'} × {formatMoney(stay.dailyRate, currency)}
              </p>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatMoney(stay.amount, currency)}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total room charges</span>
        <span className="font-semibold tabular-nums text-slate-900">{formatMoney(total, currency)}</span>
      </div>
    </>
  );
}

function PatientDetails({ admission }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <UserRound className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <PatientLink
            id={admission.patientId}
            name={admission.patientName}
            deleted={admission.patientDeleted}
            className="block truncate font-semibold text-brand-700 hover:underline"
          />
          <p className="text-xs font-mono text-slate-500">{admission.patientCode}</p>
        </div>
      </div>
      <DetailList columns={1} items={[
        { label: 'Mobile', value: admission.patientPhone || '—' },
        { label: 'Gender / age', value: [labelize(admission.patientGender), admission.patientAgeText].filter(Boolean).join(' · ') || '—' },
      ]} />
    </div>
  );
}

function PaymentsHistory({ payments, paidAmount, currency }) {
  if (!payments.length) {
    return <p className="px-5 py-4 text-sm text-slate-500">No payments recorded yet.</p>;
  }
  return (
    <>
      <div className="hidden max-h-72 overflow-y-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Txn No.</th>
              <th className="px-3 py-2.5">Date & time</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">Method / Ref</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/50">
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800">{p.transactionCode}</td>
                <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600">{formatDateTime(p.paidAt)}</td>
                <td className="px-3 py-2.5"><StatusBadge domain="transactionSource" value={p.sourceType} /></td>
                <td className="px-3 py-2.5 text-xs text-slate-700">
                  <span className="font-medium">{labelize(p.paymentMethod)}</span>
                  {p.paymentReference && <span className="text-slate-500"> · {p.paymentReference}</span>}
                  {p.notes && <p className="truncate text-slate-400" title={p.notes}>{p.notes}</p>}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-emerald-700">{formatMoney(p.amount, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-slate-100 sm:hidden">
        {payments.map((p) => (
          <div key={p.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-slate-900">{p.transactionCode}</span>
                <StatusBadge domain="transactionSource" value={p.sourceType} />
              </div>
              <p className="text-xs text-slate-500">{formatDateTime(p.paidAt)} · {labelize(p.paymentMethod)}</p>
              {p.paymentReference && <p className="text-xs text-slate-400">Ref: {p.paymentReference}</p>}
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">{formatMoney(p.amount, currency)}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total paid</span>
        <span className="font-semibold tabular-nums text-emerald-700">{formatMoney(paidAmount, currency)}</span>
      </div>
    </>
  );
}

function BillBreakdown({ admission, currency }) {
  const roomTotal = Number(admission.roomChargesTotal ?? admission.estimatedCharges ?? 0);
  const serviceTotal = Number(admission.serviceChargesTotal ?? 0);
  const subtotal = Number(admission.subtotalAmount ?? (roomTotal + serviceTotal));
  const discount = Number(admission.discountAmount ?? 0);
  const netPayable = Number(admission.netPayableAmount ?? (subtotal - discount));
  const paidAmount = Number(admission.paidAmount ?? 0);
  const balanceDue = Math.max(0, Number(admission.balanceDue ?? (netPayable - paidAmount)));
  const paid = admission.paymentStatus === 'PAID';
  const discountPct = subtotal > 0 && discount > 0 ? ((discount / subtotal) * 100).toFixed(1).replace(/\.0$/, '') : null;

  return (
    <div className="space-y-2.5 text-sm">
      <div className="flex justify-between text-slate-600">
        <span>Room stays ({admission.stayDays} day{admission.stayDays === 1 ? '' : 's'})</span>
        <span className="tabular-nums font-medium text-slate-900">{formatMoney(roomTotal, currency)}</span>
      </div>
      <div className="flex justify-between text-slate-600">
        <span>Services & tests</span>
        <span className="tabular-nums font-medium text-slate-900">{formatMoney(serviceTotal, currency)}</span>
      </div>
      <div className="flex justify-between border-t border-slate-100 pt-2 font-medium text-slate-800">
        <span>Gross total</span>
        <span className="tabular-nums">{formatMoney(subtotal, currency)}</span>
      </div>
      {paid && discount > 0 && (
        <div className="flex justify-between gap-2 text-xs text-emerald-700">
          <span>Discount{discountPct ? ` (${discountPct}%)` : ''}{admission.discountReason ? ` · ${admission.discountReason}` : ''}</span>
          <span className="shrink-0 tabular-nums font-medium">− {formatMoney(discount, currency)}</span>
        </div>
      )}
      <div className="flex justify-between text-emerald-700">
        <span>Paid so far</span>
        <span className="tabular-nums font-semibold">{formatMoney(paidAmount, currency)}</span>
      </div>
      <div className={`flex items-center justify-between rounded-lg border px-3 py-2 ${paid ? 'border-emerald-200 bg-emerald-50/70' : balanceDue > 0 ? 'border-amber-200 bg-amber-50/60' : 'border-emerald-200 bg-emerald-50/70'}`}>
        <div>
          <p className="text-xs font-medium text-slate-600">{paid ? 'Settled total' : 'Balance due'}</p>
          {paid && (
            <p className="text-[11px] text-emerald-800">
              {[labelize(admission.paymentMethod || 'CASH'), admission.paymentReference].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        <span className="text-base font-bold tabular-nums text-slate-900">
          {formatMoney(paid ? netPayable : balanceDue, currency)}
        </span>
      </div>
    </div>
  );
}

function AdmissionDetails({ admission }) {
  const items = [
    { label: 'Admitted on', value: formatDateTime(admission.admittedAt) },
    { label: 'Discharged on', value: admission.dischargedAt ? formatDateTime(admission.dischargedAt) : 'Still admitted' },
    { label: 'Doctor', value: admission.doctorName },
    { label: 'Recorded by', value: `${admission.createdBy || 'system'} · ${formatDateTime(admission.createdAt)}` },
    { label: 'Reason', value: admission.reason, wide: !admission.notes },
  ];
  if (admission.notes) {
    items.push({ label: 'Notes', value: <span className="whitespace-pre-line">{admission.notes}</span> });
  }
  return <DetailList columns={2} items={items} />;
}

function DischargeDetails({ admission }) {
  return (
    <DetailList items={[
      { label: 'Discharged on', value: formatDateTime(admission.dischargedAt) },
      { label: 'Condition', value: labelize(admission.dischargeCondition) },
      { label: 'Summary', value: <span className="whitespace-pre-line">{admission.dischargeSummary}</span>, wide: true },
    ]} />
  );
}

function IpdActions({ admission, currency }) {
  const { can, canDo } = useAuth();
  const print = usePrint();
  const [discharging, setDischarging] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const canWrite = can('IPD', 'WRITE');
  const canCollect = can('REVENUE', 'WRITE');
  const admitted = admission.status === 'ADMITTED';
  const balanceDue = Number(admission.balanceDue ?? 0);
  const printRecord = () => print({ type: 'ADMISSION_FORM', content: <AdmissionRecordPrint admission={admission} currency={currency} /> });
  const printSummary = () => print({ type: 'DISCHARGE_SUMMARY', content: <DischargeSummaryPrint admission={admission} currency={currency} /> });

  return (
    <>
      {admitted && <Button variant="secondary" icon={Printer} onClick={printRecord}>Admission record</Button>}
      {!admitted && <Button icon={FileText} onClick={printSummary}>Discharge summary</Button>}
      {canCollect && admitted && balanceDue > 0 && (
        <Button variant="secondary" icon={IndianRupee} onClick={() => setCollecting(true)}>Collect payment</Button>
      )}
      {canWrite && admitted && <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setTransferring(true)}>Shift bed</Button>}
      {canWrite && admitted && canDo('IPD_DISCHARGE') && <Button icon={LogOut} onClick={() => setDischarging(true)}>Discharge</Button>}
      <CollectIpdPaymentModal admission={admission} open={collecting} onClose={() => setCollecting(false)} currency={currency} />
      <TransferBedModal admission={admission} open={transferring} onClose={() => setTransferring(false)} currency={currency} />
      <DischargeModal admission={admission} open={discharging} onClose={() => setDischarging(false)} currency={currency} />
    </>
  );
}
