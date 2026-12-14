import { formatDate, formatDateTime, formatMoney, labelize } from '../../utils/format';
import { DoctorSignature, useClinicDoctor } from '../appointment/prescription/PrescriptionSheet';

function CompactSection({ title, children }) {
  return (
    <section className="mb-3 break-inside-avoid">
      <h2 className="mb-1.5 border-b border-slate-200 pb-0.5 text-[10px] font-semibold tracking-wider text-slate-600 uppercase">{title}</h2>
      {children}
    </section>
  );
}

function MetaItem({ label, value, wide = false }) {
  return (
    <div className={wide ? 'col-span-full' : undefined}>
      <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{label}: </span>
      <span className="text-xs text-slate-900">{value ?? '—'}</span>
    </div>
  );
}

function PatientAndStayHeader({ admission }) {
  return (
    <CompactSection title="Patient & Admission">
      <div className="grid grid-cols-3 gap-x-4 gap-y-1 rounded-md border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs">
        <MetaItem label="Name" value={<strong>{admission.patientName}</strong>} />
        <MetaItem label="Patient ID" value={<span className="font-mono">{admission.patientCode}</span>} />
        <MetaItem label="IPD No." value={<span className="font-mono font-semibold">{admission.ipdCode}</span>} />
        <MetaItem label="Age / Gender" value={[admission.patientAgeText, labelize(admission.patientGender)].filter(Boolean).join(' · ')} />
        <MetaItem label="Mobile" value={admission.patientPhone} />
        <MetaItem label="Doctor" value={admission.doctorName} />
        <MetaItem label="Admitted" value={formatDateTime(admission.admittedAt)} />
        <MetaItem label={admission.dischargedAt ? 'Discharged' : 'Status'} value={admission.dischargedAt ? formatDateTime(admission.dischargedAt) : 'Still admitted'} />
        <MetaItem label="Room / Bed" value={`Rm ${admission.roomNumber} · Bed ${admission.bedNumber} (${admission.roomType}${admission.floorName ? ` · ${admission.floorName}` : ''})`} />
        <MetaItem label="Reason" value={admission.reason} wide />
      </div>
    </CompactSection>
  );
}

function DischargeClinicalBlock({ admission }) {
  return (
    <CompactSection title="Clinical Summary at Discharge">
      <div className="grid grid-cols-3 gap-x-4 gap-y-1 px-1 text-xs">
        <MetaItem label="Condition" value={<strong>{labelize(admission.dischargeCondition)}</strong>} />
        <MetaItem label="Total Stay" value={`${admission.stayDays} day${admission.stayDays === 1 ? '' : 's'}`} />
        <MetaItem label="Payment Status" value={admission.paymentStatus === 'PAID' ? `PAID (${labelize(admission.paymentMethod || 'CASH')})` : '—'} />
        <div className="col-span-full mt-1 border-t border-slate-100 pt-1">
          <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">Summary: </span>
          <span className="whitespace-pre-line text-xs text-slate-900">{admission.dischargeSummary}</span>
        </div>
      </div>
    </CompactSection>
  );
}

function StayBlock({ admission, currency }) {
  const stays = admission.stays || [];
  const total = admission.roomChargesTotal ?? admission.estimatedCharges;
  if (!stays.length) {
    return (
      <CompactSection title="Room & bed stay breakdown">
        <div className="grid grid-cols-3 gap-x-4 text-xs">
          <MetaItem label="Days" value={admission.stayDays} />
          <MetaItem label="Rate/day" value={formatMoney(admission.dailyCharge, currency)} />
          <MetaItem label="Room total" value={<strong>{formatMoney(total, currency)}</strong>} />
        </div>
      </CompactSection>
    );
  }
  return (
    <CompactSection title="Room & bed stay breakdown">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-[11px] text-slate-600">
            <th className="py-1 pr-2">Room / bed</th>
            <th className="py-1 pr-2">From</th>
            <th className="py-1 pr-2">To</th>
            <th className="py-1 pr-2 text-right">Days</th>
            <th className="py-1 pr-2 text-right">Rate/day</th>
            <th className="py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {stays.map((stay) => (
            <tr key={stay.id} className="border-b border-slate-100">
              <td className="py-1 pr-2">Rm {stay.roomNumber} · Bed {stay.bedNumber} ({stay.roomType})</td>
              <td className="py-1 pr-2">{formatDateTime(stay.startedAt)}</td>
              <td className="py-1 pr-2">{stay.endedAt ? formatDateTime(stay.endedAt) : 'Ongoing'}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{stay.days}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{formatMoney(stay.dailyRate, currency)}</td>
              <td className="py-1 text-right tabular-nums">{formatMoney(stay.amount, currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td colSpan={3} className="pt-1.5">Total stay: {admission.stayDays} day{admission.stayDays === 1 ? '' : 's'}</td>
            <td colSpan={3} className="pt-1.5 text-right tabular-nums">Room total: {formatMoney(total, currency)}</td>
          </tr>
        </tfoot>
      </table>
    </CompactSection>
  );
}

const PRINT_UNIT = { PER_HOUR: 'hr', PER_DAY: 'day', PER_UNIT: 'unit', FIXED: null };

function ChargesBlock({ admission, currency }) {
  const charges = admission.charges || [];
  if (!charges.length) return null;
  return (
    <CompactSection title="Services, tests & extra charges">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-[11px] text-slate-600">
            <th className="py-1 pr-2">Date</th>
            <th className="py-1 pr-2">Description</th>
            <th className="py-1 pr-2 text-right">Qty</th>
            <th className="py-1 pr-2 text-right">Rate</th>
            <th className="py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {charges.map((c) => {
            const unit = PRINT_UNIT[c.billingUnit];
            return (
              <tr key={c.id} className="border-b border-slate-100">
                <td className="py-1 pr-2 whitespace-nowrap">{formatDate(c.chargeDate)}</td>
                <td className="py-1 pr-2">{c.description} ({labelize(c.category)})</td>
                <td className="py-1 pr-2 text-right tabular-nums">{unit ? `${Number(c.quantity)} ${unit}` : '—'}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{formatMoney(c.unitPrice, currency)}</td>
                <td className="py-1 text-right tabular-nums">{formatMoney(c.totalAmount, currency)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td colSpan={3} className="pt-1.5">Items: {charges.length}</td>
            <td colSpan={2} className="pt-1.5 text-right tabular-nums">Services total: {formatMoney(admission.serviceChargesTotal ?? 0, currency)}</td>
          </tr>
        </tfoot>
      </table>
    </CompactSection>
  );
}

function BillingSummaryBlock({ admission, currency }) {
  const roomTotal = Number(admission.roomChargesTotal ?? admission.estimatedCharges ?? 0);
  const serviceTotal = Number(admission.serviceChargesTotal ?? 0);
  const subtotal = Number(admission.subtotalAmount ?? (roomTotal + serviceTotal));
  const discount = Number(admission.discountAmount ?? 0);
  const netPayable = Number(admission.netPayableAmount ?? (subtotal - discount));
  const paidAmount = Number(admission.paidAmount ?? (admission.paymentStatus === 'PAID' ? netPayable : 0));
  const payments = admission.payments || [];
  const paid = admission.paymentStatus === 'PAID';
  const discountPct = subtotal > 0 && discount > 0 ? ((discount / subtotal) * 100).toFixed(2).replace(/\.00$/, '') : null;

  return (
    <CompactSection title="Billing & payment summary">
      <div className="space-y-1 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-600">Room & bed charges ({admission.stayDays} day{admission.stayDays === 1 ? '' : 's'})</span>
          <span className="tabular-nums">{formatMoney(roomTotal, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Services, tests & extra charges</span>
          <span className="tabular-nums">{formatMoney(serviceTotal, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-1 font-medium">
          <span>Gross total</span>
          <span className="tabular-nums">{formatMoney(subtotal, currency)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discount{discountPct ? ` (${discountPct}%)` : ''}</span>
            <span className="tabular-nums">− {formatMoney(discount, currency)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-300 pt-1 text-sm font-bold">
          <span>{paid ? 'Net payable (PAID)' : 'Estimated net payable'}</span>
          <span className="tabular-nums">{formatMoney(netPayable, currency)}</span>
        </div>
        {payments.length > 0 && (
          <div className="mt-1.5 border-t border-dashed border-slate-200 pt-1 text-[11px] text-slate-600">
            <p className="mb-0.5 font-semibold text-slate-700">Payments received ({formatMoney(paidAmount, currency)})</p>
            {payments.map((p) => (
              <div key={p.id} className="flex justify-between gap-2">
                <span>
                  {p.transactionCode} · {formatDateTime(p.paidAt)} · {labelize(p.sourceType)} ({labelize(p.paymentMethod)}{p.paymentReference ? ` · ${p.paymentReference}` : ''})
                </span>
                <span className="tabular-nums font-medium">{formatMoney(p.amount, currency)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </CompactSection>
  );
}

export function AdmissionRecordPrint({ admission, currency }) {
  return (
    <>
      <PatientAndStayHeader admission={admission} />
      <StayBlock admission={admission} currency={currency} />
      <ChargesBlock admission={admission} currency={currency} />
    </>
  );
}

export function DischargeSummaryPrint({ admission, currency }) {
  const doctor = useClinicDoctor();
  return (
    <>
      <PatientAndStayHeader admission={admission} />
      <DischargeClinicalBlock admission={admission} />
      <StayBlock admission={admission} currency={currency} />
      <ChargesBlock admission={admission} currency={currency} />
      <BillingSummaryBlock admission={admission} currency={currency} />
      <div className="mt-5 flex justify-end">
        <DoctorSignature doctor={doctor} />
      </div>
    </>
  );
}
