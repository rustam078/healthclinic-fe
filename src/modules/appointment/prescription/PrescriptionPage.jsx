import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, BedDouble, CheckCircle2, ChevronLeft, ChevronRight, CloudCheck, CloudOff,
  History, Loader2, Maximize2, Minimize2, Printer,
} from 'lucide-react';
import { appointmentsApi, ipdApi, prescriptionApi, templatesApi } from '../../../api/endpoints';
import { useApiMutation, useItem } from '../../../hooks/useResource';
import { useClinicSettings } from '../../../hooks/useClinicSettings';
import { usePrint } from '../../../context/PrintContext';
import { useAuth } from '../../../context/AuthContext';
import PageHeader from '../../../components/layout/PageHeader';
import DateField from '../../../components/form/DateField';
import StatusBadge from '../../../components/ui/StatusBadge';
import { QueryState } from '../../../components/ui/States';
import { RequireAction } from '../../../routes/Guards';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import Button from '../../../components/ui/Button';
import { addDays, formatDate, isoDate } from '../../../utils/format';
import InkCanvas from './InkCanvas';
import PadToolbar from './PadToolbar';
import PastPrescriptionsDrawer from './PastPrescriptionsDrawer';
import PrescriptionPrint from './PrescriptionPrint';
import PrescriptionContent, { PrescriptionDocument, WEIGHT_BOX, rxArea } from './PrescriptionSheet';
import { COLORS, SIZES, hasInk, parseStrokes } from './ink';
import { useInkHistory } from './useInkHistory';
import { useAutosave } from './useAutosave';

/** Prescription pad: the doctor writes on the clinic's Prescription template (Settings -> Templates). */
export default function PrescriptionPage() {
  const { id } = useParams();
  const { canDo } = useAuth();
  const allowed = canDo('PRESCRIPTION_VIEW') || canDo('APPOINTMENT_COMPLETE');
  const appointment = useItem(appointmentsApi, id);
  const template = useQuery({ queryKey: [templatesApi.key, 'PRESCRIPTION'], queryFn: () => templatesApi.get('PRESCRIPTION') });
  const prescription = useQuery({
    queryKey: [appointmentsApi.key, 'prescription', id],
    queryFn: () => prescriptionApi.get(id),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    enabled: allowed,
  });
  return (
    <RequireAction actions={['PRESCRIPTION_VIEW', 'APPOINTMENT_COMPLETE']} title="You don't have access to prescriptions">
      <QueryState query={appointment}>
        {(appt) => (
          <QueryState query={template}>
            {(tpl) => <QueryState query={prescription}>{(rx) => <Pad appointment={appt} template={tpl} prescription={rx} />}</QueryState>}
          </QueryState>
        )}
      </QueryState>
    </RequireAction>
  );
}

function Pad({ appointment, template, prescription }) {
  const navigate = useNavigate();
  const print = usePrint();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { data: settings } = useClinicSettings();
  const canAdmit = can('IPD', 'WRITE');
  const activeIpdQuery = useQuery({
    queryKey: [ipdApi.key, 'active-patient', appointment.patientId],
    queryFn: () => ipdApi.list({ patientId: appointment.patientId, status: 'ADMITTED', size: 1 }),
    enabled: Boolean(appointment.patientId) && can('IPD', 'READ'),
  });
  const activeIpd = activeIpdQuery.data?.content?.[0];
  const ink = useInkHistory({ rx: parseStrokes(prescription.strokes), wt: parseStrokes(prescription.weightStrokes) });
  const [followUpDate, setFollowUpDate] = useState(prescription.followUpDate || '');
  const pad = usePadTools();
  const [confirmClear, setConfirmClear] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [viewingPastId, setViewingPastId] = useState(null);
  const [switching, setSwitching] = useState(false);
  const historyQuery = useQuery({
    queryKey: [appointmentsApi.key, 'prescription-history', appointment.id],
    queryFn: () => prescriptionApi.history(appointment.id),
    enabled: Boolean(appointment.id),
  });
  const history = historyQuery.data || [];
  const viewingIndex = history.findIndex((item) => item.appointmentId === viewingPastId);
  const viewingPast = viewingIndex >= 0 ? history[viewingIndex] : null;
  const editable = prescription.editable;
  const body = { strokes: JSON.stringify(ink.state.rx), weightStrokes: JSON.stringify(ink.state.wt), followUpDate: followUpDate || null };
  const saveDraft = async (payload) => {
    const saved = await prescriptionApi.save(appointment.id, payload);
    queryClient.setQueryData([appointmentsApi.key, 'prescription', String(appointment.id)], saved);
    queryClient.invalidateQueries({ queryKey: [appointmentsApi.key, 'prescription-history'] });
    return saved;
  };
  const autosave = useAutosave(body, saveDraft, { enabled: editable && !viewingPast });

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setExpanded(false); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const inkProps = { tool: pad.tool, color: pad.color, size: pad.size, readOnly: !editable, allowFinger: pad.allowFinger, onPenDetected: pad.penDetected };
  const printNow = () => {
    if (viewingPast) {
      print({
        type: 'PRESCRIPTION', date: viewingPast.appointmentDate, document: PrescriptionDocument, documentProps: { validUntil: viewingPast.validUntil },
        content: <PrescriptionPrint template={template} appointment={viewingPast} strokes={parseStrokes(viewingPast.strokes)} weightStrokes={parseStrokes(viewingPast.weightStrokes)} followUpDate={viewingPast.followUpDate} validUntil={viewingPast.validUntil} />,
      });
      return;
    }
    print({
      type: 'PRESCRIPTION', date: appointment.appointmentDate, document: PrescriptionDocument, documentProps: { validUntil: prescription.validUntil },
      content: <PrescriptionPrint template={template} appointment={appointment} strokes={ink.state.rx} weightStrokes={ink.state.wt} followUpDate={followUpDate} validUntil={prescription.validUntil} />,
    });
  };
  const complete = useApiMutation(() => prescriptionApi.complete(appointment.id, body), {
    success: appointment.status === 'COMPLETED' ? 'Prescription updated' : 'Prescription saved · appointment completed',
    invalidate: [appointmentsApi.key, 'activity', 'dashboard'],
    onSuccess: (saved, withPrint) => {
      autosave.markSaved();
      queryClient.setQueryData([appointmentsApi.key, 'prescription', String(appointment.id)], saved);
      queryClient.invalidateQueries({ queryKey: [appointmentsApi.key] });
      setExpanded(false);
      if (withPrint) printNow(); else navigate('/appointments');
    },
  });

  const openHistoryVisit = async (pastId) => {
    if (!viewingPast && editable) {
      setSwitching(true);
      try {
        await saveDraft(body);
        autosave.markSaved();
      } finally {
        setSwitching(false);
      }
    }
    setViewingPastId(pastId);
    setHistoryOpen(false);
  };

  const goToAdmit = async () => {
    setAdmitting(true);
    try {
      if (editable) {
        await saveDraft(body);
        autosave.markSaved();
      }
      setExpanded(false);
      const returnTo = encodeURIComponent(`/appointments/${appointment.id}/prescription`);
      navigate(`/ipd/admit?patientId=${appointment.patientId}&lockPatient=1&returnTo=${returnTo}`);
    } finally {
      setAdmitting(false);
    }
  };

  const actionsBar = (
    <div className="flex flex-wrap items-center gap-2">
      {!viewingPast && editable && <SaveStatus status={autosave.status} />}
      {history.length > 0 && (
        <Button
          size="sm"
          variant={viewingPast ? 'secondary' : 'secondary'}
          icon={History}
          loading={switching}
          onClick={() => setHistoryOpen(true)}
        >
          Past Rx ({history.length})
        </Button>
      )}
      {viewingPast && (
        <Button size="sm" icon={ArrowLeft} onClick={() => setViewingPastId(null)}>
          Back to current Rx
        </Button>
      )}
      {!viewingPast && (activeIpd ? (
        <Button size="sm" variant="secondary" icon={BedDouble} to={`/ipd/${activeIpd.id}`}>
          Admitted ({activeIpd.ipdCode})
        </Button>
      ) : canAdmit && (
        <Button size="sm" variant="secondary" icon={BedDouble} loading={admitting} onClick={goToAdmit}>
          Admit
        </Button>
      ))}
      <Button
        size="sm"
        variant="secondary"
        icon={expanded ? Minimize2 : Maximize2}
        onClick={() => setExpanded((v) => !v)}
        title={expanded ? 'Exit full-screen pad' : 'Expand pad for tablet writing'}
      >
        {expanded ? 'Exit full pad' : 'Full pad'}
      </Button>
      {viewingPast ? (
        <Button size="sm" variant="secondary" icon={Printer} onClick={printNow}>Print</Button>
      ) : (
        <PadActions editable={editable} appointment={appointment} saving={complete.isPending} onComplete={complete.mutate} onPrint={printNow} />
      )}
    </div>
  );

  const barWrap = expanded
    ? 'no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5'
    : 'no-print sticky top-16 z-10 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xs backdrop-blur';

  const toolsBar = viewingPast ? (
    <div className={barWrap}>
      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
        <span className="font-semibold text-amber-800">Past Rx: {formatDate(viewingPast.appointmentDate)}</span>
        <StatusBadge domain="visit" value={viewingPast.type} />
        <StatusBadge domain="appointment" value={viewingPast.status} />
        {(viewingPast.weightKg != null || viewingPast.temperatureF != null) && (
          <span className="text-xs text-slate-500">
            {[viewingPast.weightKg != null && `Wt ${viewingPast.weightKg} kg`, viewingPast.temperatureF != null && `${viewingPast.temperatureF}°F`].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          icon={ChevronLeft}
          disabled={viewingIndex >= history.length - 1}
          onClick={() => openHistoryVisit(history[viewingIndex + 1].appointmentId)}
          title="Older prescription"
        >
          Older
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={ChevronRight}
          disabled={viewingIndex <= 0}
          onClick={() => openHistoryVisit(history[viewingIndex - 1].appointmentId)}
          title="Newer prescription"
        >
          Newer
        </Button>
      </div>
    </div>
  ) : editable ? (
    <div className={barWrap}>
      <PadToolbar pad={pad} ink={ink} onClear={() => setConfirmClear(true)} />
      <FollowUpPicker appointment={appointment} value={followUpDate} onChange={setFollowUpDate} />
    </div>
  ) : <ReadOnlyNote appointment={appointment} />;

  const sheet = viewingPast ? (
    <ScaledSheet width={template.pageWidth} maxScale={expanded ? 1.9 : 1.65}>
      <PrescriptionDocument template={template} settings={settings} date={viewingPast.appointmentDate} validUntil={viewingPast.validUntil}>
        <PrescriptionPrint
          template={template}
          appointment={viewingPast}
          strokes={parseStrokes(viewingPast.strokes)}
          weightStrokes={parseStrokes(viewingPast.weightStrokes)}
          followUpDate={viewingPast.followUpDate}
        />
      </PrescriptionDocument>
    </ScaledSheet>
  ) : (
    <ScaledSheet width={template.pageWidth} maxScale={expanded ? 1.9 : 1.65}>
      <PrescriptionDocument template={template} settings={settings} date={appointment.appointmentDate} validUntil={prescription.validUntil}>
        <PrescriptionContent
          template={template}
          appointment={appointment}
          followUpDate={followUpDate}
          hasWeightInk={hasInk(ink.state.wt)}
          rx={<InkCanvas strokes={ink.state.rx} onStroke={(stroke) => ink.add('rx', stroke)} ratio={rxArea(template).ratio} {...inkProps} />}
          weight={<InkCanvas strokes={ink.state.wt} onStroke={(stroke) => ink.add('wt', stroke)} ratio={WEIGHT_BOX.height / WEIGHT_BOX.width} penScale={rxArea(template).width / WEIGHT_BOX.width} {...inkProps} />}
        />
      </PrescriptionDocument>
    </ScaledSheet>
  );

  return (
    <>
      {expanded ? (
        <div className="no-print fixed inset-0 z-50 flex flex-col bg-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
            <h1 className="truncate text-base font-semibold text-slate-900">
              Token {appointment.tokenNumber} · {appointment.patientName}
            </h1>
            {actionsBar}
          </div>
          {toolsBar}
          <div className="flex-1 overflow-y-auto p-2 sm:p-4">{sheet}</div>
        </div>
      ) : (
        <>
          <PageHeader
            title={`Token ${appointment.tokenNumber} · ${appointment.patientName}`}
            breadcrumbs={[{ label: 'Appointments', to: '/appointments' }]}
            actions={actionsBar}
          />
          {toolsBar}
          {sheet}
        </>
      )}
      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={() => { ink.clear(); setConfirmClear(false); }} danger
        title="Clear the page?" message="Everything written on this prescription will be removed. You can still undo it." confirmLabel="Clear page" />
      <PastPrescriptionsDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        template={template}
        currentAppointment={appointment}
        viewingPastId={viewingPastId}
        onSelectPast={openHistoryVisit}
        onBackToCurrent={() => setViewingPastId(null)}
      />
    </>
  );
}

/** Tool state. Finger writing is on until a stylus is used, then palm touches are ignored. */
function usePadTools() {
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(COLORS[0].value);
  const [size, setSize] = useState(SIZES[0].value);
  const [allowFinger, setAllowFinger] = useState(true);
  const [stylus, setStylus] = useState(false);
  /** First stylus touch: switch off finger writing (palm rejection). Returns true when it switched. */
  const penDetected = () => {
    if (stylus) return false;
    setStylus(true);
    setAllowFinger(false);
    return true;
  };
  return { tool, setTool, color, setColor, size, setSize, allowFinger, setAllowFinger, penDetected };
}

/** Scales the fixed-size template page to fit or fill tablet/desktop width cleanly while keeping ink coordinates exact. */
function ScaledSheet({ width, maxScale = 1.65, children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [box, setBox] = useState({ scale: 1, height: 0, left: 0 });
  useEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return;
      const available = outer.current.clientWidth;
      const scale = Math.min(maxScale, available / width);
      const left = Math.max(0, (available - width * scale) / 2);
      setBox({ scale, height: inner.current.offsetHeight * scale, left });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer.current);
    observer.observe(inner.current);
    return () => observer.disconnect();
  }, [width, maxScale]);
  return (
    <div ref={outer} className="w-full overflow-hidden" style={{ height: box.height || undefined }}>
      <div
        ref={inner}
        className="shadow-lg ring-1 ring-slate-200"
        style={{ width, transform: `translateX(${box.left}px) scale(${box.scale})`, transformOrigin: 'top left' }}
      >
        {children}
      </div>
    </div>
  );
}

function PadActions({ editable, appointment, saving, onComplete, onPrint }) {
  if (!editable) return <Button size="sm" icon={Printer} onClick={onPrint}>Print</Button>;
  const label = appointment.status === 'COMPLETED' ? 'Save changes' : 'Save & complete';
  return (
    <>
      <Button size="sm" variant="secondary" icon={Printer} loading={saving} onClick={() => onComplete(true)}>Save & print</Button>
      <Button size="sm" icon={CheckCircle2} loading={saving} onClick={() => onComplete(false)}>{label}</Button>
    </>
  );
}

function SaveStatus({ status }) {
  const states = {
    saved: { icon: CloudCheck, text: 'All changes saved', className: 'text-emerald-700' },
    saving: { icon: Loader2, text: 'Saving…', className: 'text-slate-500', spin: true },
    unsaved: { icon: Loader2, text: 'Unsaved changes', className: 'text-slate-500' },
    error: { icon: CloudOff, text: 'Not saved — check connection', className: 'text-rose-700' },
  };
  const { icon: Icon, text, className, spin } = states[status];
  return <p className={`flex items-center gap-1.5 text-xs font-medium ${className}`} aria-live="polite"><Icon className={`size-4 ${spin ? 'animate-spin' : ''}`} aria-hidden />{text}</p>;
}

function ReadOnlyNote({ appointment }) {
  const text = appointment.status === 'COMPLETED'
    ? 'This prescription is completed. Only an administrator can change it; you can view and print it.'
    : 'Only the doctor can write this prescription.';
  return <p className="mb-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">{text}</p>;
}

const FOLLOW_UP_DAYS = [3, 5, 7, 15, 30];

/** Compact follow-up date chips (+3 … +30 days) or themed calendar picker. Printed on the prescription. */
function FollowUpPicker({ appointment, value, onChange }) {
  const base = new Date(`${appointment.appointmentDate}T00:00:00`);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Follow-up</span>
      {FOLLOW_UP_DAYS.map((days) => {
        const date = isoDate(addDays(days, base));
        return (
          <button key={days} type="button" aria-pressed={value === date} onClick={() => onChange(value === date ? '' : date)}
            className={`h-8 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset ${value === date ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'}`}>
            +{days}d
          </button>
        );
      })}
      <DateField
        size="sm"
        value={value}
        min={appointment.appointmentDate}
        onChange={onChange}
        placeholder="Pick date"
        className="w-36"
      />
    </div>
  );
}
