import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, CalendarRange, IndianRupee, Plus, Printer, Stethoscope, Wallet } from 'lucide-react';
import { transactionsApi } from '../../api/endpoints';
import { useFilters } from '../../hooks/useFilters';
import { useList } from '../../hooks/useResource';
import { useLiveList } from '../../hooks/useLiveList';
import { useAuth } from '../../context/AuthContext';
import { usePrint } from '../../context/PrintContext';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import PageHeader from '../../components/layout/PageHeader';
import StatCard, { StatGrid } from '../../components/report/StatCard';
import ResourceList from '../../components/data/ResourceList';
import PatientLink from '../../components/data/PatientLink';
import { FilterSelect, REVENUE_DATE_PRESETS } from '../../components/data/Filters';
import QueueToolbar from '../appointment/QueueToolbar';
import StatusBadge from '../../components/ui/StatusBadge';
import Button from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/States';
import { PrintFields, PrintSection, PrintTable } from '../../components/print/DocumentTemplate';
import {
  PAYMENT_METHOD_OPTIONS, TRANSACTION_SOURCE_OPTIONS, TRANSACTION_STATUS_OPTIONS,
} from '../../utils/options';
import { formatDate, formatDateTime, formatMoney, isoDate, labelize } from '../../utils/format';
import CollectIpdPaymentModal from '../ipd/CollectIpdPaymentModal';

const DEFAULTS = {
  search: '',
  type: '',
  paymentMethod: '',
  status: 'COMPLETED',
  from: isoDate(),
  to: isoDate(),
};

/** Revenue & payment ledger across OPD consultation fees, IPD interim payments, and discharge settlements. */
export default function RevenuePage() {
  const { can } = useAuth();
  const print = usePrint();
  const canCollect = can('REVENUE', 'WRITE');
  const { data: settings } = useClinicSettings();
  const currency = settings?.currencySymbol;

  const [filters, setFilters] = useFilters(DEFAULTS);
  const [collecting, setCollecting] = useState(false);

  const live = useLiveList();
  const query = useList(transactionsApi, filters, live);
  const summaryQuery = useQuery({
    queryKey: [transactionsApi.key, 'summary', filters],
    queryFn: () => transactionsApi.summary(filters),
    ...live,
  });

  const summary = summaryQuery.data;
  const totalCollected = Number(summary?.totalCollected || 0);
  const bySource = summary?.bySource || {};
  const byMethod = summary?.byMethod || {};
  const opdTotal = Number(bySource.APPOINTMENT || 0);
  const ipdTotal = Number(bySource.IPD_INTERIM || 0) + Number(bySource.IPD_DISCHARGE || 0);

  const toolbar = (
    <QueueToolbar
      filters={filters}
      setFilters={setFilters}
      presets={REVENUE_DATE_PRESETS}
      searchPlaceholder="Search patient, mobile, TXN…"
    >
      <FilterSelect label="Type" value={filters.type} onChange={(type) => setFilters({ type })} options={TRANSACTION_SOURCE_OPTIONS} />
      <FilterSelect label="Method" value={filters.paymentMethod} onChange={(paymentMethod) => setFilters({ paymentMethod })} options={PAYMENT_METHOD_OPTIONS} />
      <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters({ status })} options={TRANSACTION_STATUS_OPTIONS} />
    </QueueToolbar>
  );

  const columns = [
    {
      key: 'transactionCode', header: 'Txn No.', primary: true, className: 'whitespace-nowrap',
      render: (row) => <span className="font-mono text-xs font-semibold text-slate-800">{row.transactionCode}</span>,
    },
    {
      key: 'paidAt', header: 'Date & time', className: 'whitespace-nowrap text-xs text-slate-600',
      render: (row) => formatDateTime(row.paidAt),
    },
    {
      key: 'patient', header: 'Patient',
      render: (row) => (
        <div className="min-w-0">
          <PatientLink id={row.patientId} name={row.patientName} deleted={row.patientDeleted} />
          <p className="text-xs text-slate-500">{row.patientCode}{row.patientPhone ? ` · ${row.patientPhone}` : ''}</p>
        </div>
      ),
    },
    {
      key: 'sourceType', header: 'Type', className: 'whitespace-nowrap',
      render: (row) => <StatusBadge domain="transactionSource" value={row.sourceType} />,
    },
    {
      key: 'referenceCode', header: 'For', className: 'whitespace-nowrap',
      render: (row) => {
        if (row.admissionId) {
          return <Link to={`/ipd/${row.admissionId}`} className="font-mono text-xs font-medium text-brand-700 hover:underline">{row.referenceCode}</Link>;
        }
        if (row.appointmentId) {
          return <Link to={`/appointments/${row.appointmentId}/prescription`} className="font-mono text-xs font-medium text-brand-700 hover:underline">{row.referenceCode}</Link>;
        }
        return <span className="font-mono text-xs text-slate-500">{row.referenceCode}</span>;
      },
    },
    {
      key: 'paymentMethod', header: 'Method / Ref',
      render: (row) => (
        <div className="text-xs">
          <span className="font-medium text-slate-800">{labelize(row.paymentMethod)}</span>
          {row.paymentReference && <p className="text-slate-500">{row.paymentReference}</p>}
          {row.notes && <p className="max-w-[14rem] truncate text-slate-400" title={row.notes}>{row.notes}</p>}
        </div>
      ),
    },
    {
      key: 'amount', header: 'Amount', className: 'whitespace-nowrap text-right',
      render: (row) => (
        <span className={`font-semibold tabular-nums ${row.status === 'VOIDED' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
          {formatMoney(row.amount, currency)}
        </span>
      ),
    },
    {
      key: 'status', header: 'Status', className: 'whitespace-nowrap',
      render: (row) => <StatusBadge domain="transactionStatus" value={row.status} />,
    },
  ];

  const printRevenue = () => {
    const rows = query.data?.content || [];
    print({
      type: 'REPORT',
      title: 'Revenue & Transactions Statement',
      content: (
        <>
          <PrintSection title="Period">
            <p className="text-sm">{filters.from ? `${formatDate(filters.from)} – ${formatDate(filters.to || filters.from)}` : 'All dates'}</p>
          </PrintSection>
          <PrintSection title="Summary">
            <PrintFields columns={3} items={[
              { label: 'Total collected', value: formatMoney(totalCollected, currency) },
              { label: 'Transactions', value: summary?.transactionCount ?? 0 },
              { label: 'OPD fees', value: formatMoney(opdTotal, currency) },
              { label: 'IPD collections', value: formatMoney(ipdTotal, currency) },
              { label: 'Cash', value: formatMoney(byMethod.CASH || 0, currency) },
              { label: 'UPI / Card / Bank', value: formatMoney(Number(byMethod.UPI || 0) + Number(byMethod.CARD || 0) + Number(byMethod.BANK_TRANSFER || 0), currency) },
            ]} />
          </PrintSection>
          <PrintSection title="Transactions">
            {rows.length === 0 ? <p className="text-xs text-slate-500">No transactions.</p> : (
              <PrintTable
                rows={rows}
                columns={[
                  { key: 'transactionCode', header: 'Txn' },
                  { key: 'd', header: 'Date', render: (r) => formatDateTime(r.paidAt) },
                  { key: 'patientName', header: 'Patient' },
                  { key: 'referenceCode', header: 'Ref' },
                  { key: 't', header: 'Type', render: (r) => labelize(r.sourceType) },
                  { key: 'm', header: 'Method', render: (r) => labelize(r.paymentMethod) },
                  { key: 'a', header: 'Amount', render: (r) => `${formatMoney(r.amount, currency)}${r.status === 'VOIDED' ? ' (Void)' : ''}` },
                ]}
              />
            )}
          </PrintSection>
        </>
      ),
    });
  };

  const methodSummaryText = [
    `Cash ${formatMoney(byMethod.CASH || 0, currency)}`,
    `UPI ${formatMoney(byMethod.UPI || 0, currency)}`,
    `Card ${formatMoney(byMethod.CARD || 0, currency)}`,
  ].join(' · ');

  return (
    <>
      <PageHeader
        title="Revenue & payments"
        actions={(
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="secondary" icon={Printer} onClick={printRevenue} disabled={!query.data}>Print report</Button>
            {canCollect && <Button icon={Plus} onClick={() => setCollecting(true)}>Collect IPD payment</Button>}
          </div>
        )}
      />

      <div className="mb-5">
        <StatGrid columns={4}>
          <StatCard
            label="Total collected"
            value={formatMoney(totalCollected, currency)}
            hint={`${summary?.transactionCount ?? 0} paid transaction${summary?.transactionCount === 1 ? '' : 's'}`}
            icon={IndianRupee}
            accent="good"
          />
          <StatCard
            label="OPD consultations"
            value={formatMoney(opdTotal, currency)}
            hint="Automatic on paid bookings"
            icon={Stethoscope}
            accent="brand"
          />
          <StatCard
            label="IPD collections"
            value={formatMoney(ipdTotal, currency)}
            hint={`Interim ${formatMoney(bySource.IPD_INTERIM || 0, currency)} · Final ${formatMoney(bySource.IPD_DISCHARGE || 0, currency)}`}
            icon={BedDouble}
            accent="info"
          />
          <StatCard
            label="By payment mode"
            value={formatMoney(byMethod.CASH || 0, currency)}
            hint={methodSummaryText}
            icon={Wallet}
          />
        </StatGrid>
      </div>

      <ResourceList
        query={query}
        columns={columns}
        toolbar={toolbar}
        empty={(
          <EmptyState
            icon={CalendarRange}
            title="No payments found"
            message="Paid OPD consultations and IPD payments matching your filters will appear here."
            action={canCollect && <Button icon={Plus} onClick={() => setCollecting(true)}>Collect IPD payment</Button>}
          />
        )}
        caption="Revenue transactions"
        className="min-h-[26rem] lg:min-h-[calc(100dvh-21rem)] xl:min-h-[calc(100dvh-19.5rem)]"
        onPageChange={(page) => setFilters({ page })}
      />

      <CollectIpdPaymentModal open={collecting} onClose={() => setCollecting(false)} currency={currency} />
    </>
  );
}
