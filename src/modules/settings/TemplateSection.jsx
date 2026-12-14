import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import {
  Eye, RotateCcw, Save, SlidersHorizontal, ZoomIn, ZoomOut,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { templatesApi } from '../../api/endpoints';
import { useApiMutation } from '../../hooks/useResource';
import { useEntityForm } from '../../hooks/useEntityForm';
import { useClinicSettings } from '../../hooks/useClinicSettings';
import { useAuth } from '../../context/AuthContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { QueryState } from '../../components/ui/States';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DocumentTemplate from '../../components/print/DocumentTemplate';
import {
  CheckboxField, FormGrid, FormSection, SelectField, TextField,
} from '../../components/form/Fields';
import { intRange, optionalText, requiredText } from '../../utils/validation';
import { labelize } from '../../utils/format';
import TemplateSample from './TemplateSample';
import { PrescriptionDocument } from '../appointment/prescription/PrescriptionSheet';

const baseSchema = z.object({
  title: requiredText('Document title', 120),
  pageWidth: intRange('Page width', 200, 2000),
  pageHeight: intRange('Page height', 200, 3000),
  headerHeight: intRange('Header height', 40, 400),
  logoAreaWidth: intRange('Logo area width', 20, 600),
  logoAreaHeight: intRange('Logo area height', 20, 300),
  padding: intRange('Side padding', 0, 100),
  paddingTop: intRange('Top padding', 0, 200),
  paddingBottom: intRange('Bottom padding', 0, 200),
  headerPaddingTop: intRange('Space above header content', 0, 200),
  headerTextAlign: z.enum(['AUTO', 'LEFT', 'CENTER', 'RIGHT']),
  margin: intRange('Margin', 0, 100),
  showLogo: z.boolean(),
  showFooter: z.boolean(),
  footerText: optionalText('Footer text'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a colour'),
});
const schemaShape = baseSchema.shape;

const schema = baseSchema.refine((t) => t.logoAreaHeight + t.headerPaddingTop <= t.headerHeight, { path: ['logoAreaHeight'], message: 'The logo and the top space do not fit in the header height' })
  .refine((t) => t.logoAreaWidth <= t.pageWidth - 2 * t.padding, { path: ['logoAreaWidth'], message: 'Logo area is wider than the page content' });

const PAGE_PRESETS = [
  { value: '794x1123', label: 'A4 portrait (794 × 1123)' },
  { value: '1123x794', label: 'A4 landscape (1123 × 794)' },
  { value: '559x794', label: 'A5 portrait (559 × 794)' },
  { value: '816x1056', label: 'US Letter (816 × 1056)' },
];

/** Configure printable templates; left layout scrolls independently while right preview stays fixed on screen. */
export default function TemplateSection() {
  const query = useQuery({ queryKey: [templatesApi.key], queryFn: templatesApi.list });
  const [type, setType] = useState('PRESCRIPTION');
  return (
    <QueryState query={query}>
      {(templates) => {
        const template = templates.find((item) => item.templateType === type) || templates[0];
        return (
          <TemplateEditor
            key={`${template.templateType}-${template.updatedAt}`}
            template={template}
            templates={templates}
            onChangeType={setType}
          />
        );
      }}
    </QueryState>
  );
}

function TemplateEditor({ template, templates, onChangeType }) {
  const { can } = useAuth();
  const readOnly = !can('SETTINGS', 'WRITE');
  const [confirmReset, setConfirmReset] = useState(false);
  const [mobilePane, setMobilePane] = useState('edit');
  const [zoomMode, setZoomMode] = useState('read'); // 'read' (~75-85% width fit) | 'fit' (whole page) | numeric (0.4..1.25)
  const save = useApiMutation((body) => templatesApi.update(template.templateType, body), { success: 'Template saved', invalidate: [templatesApi.key] });
  const reset = useApiMutation(() => templatesApi.reset(template.templateType), { success: 'Template reset to default', invalidate: [templatesApi.key], onSuccess: () => setConfirmReset(false) });
  const defaults = Object.fromEntries(Object.keys(schemaShape).map((key) => [key, template[key] ?? '']));
  const form = useEntityForm({ schema, defaultValues: defaults, mutation: save });
  const live = schema.safeParse(form.watch());
  const preview = { ...template, ...(live.success ? live.data : lastValid(form.watch(), template)) };

  return (
    <div className="space-y-3">
      {/* Mobile switcher between Layout Settings and Live Preview */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 md:hidden" role="tablist" aria-label="Template view">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'edit'}
          onClick={() => setMobilePane('edit')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePane === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
          <span>Layout settings</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'preview'}
          onClick={() => setMobilePane('preview')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePane === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Eye className="size-3.5" aria-hidden />
          <span>Live preview</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,22rem)_1fr] xl:grid-cols-[minmax(0,25rem)_1fr]">
        <Card className={`${mobilePane === 'edit' ? 'flex' : 'hidden'} flex-col overflow-hidden md:flex md:h-[calc(100vh-10.5rem)] md:min-h-[30rem]`}>
          <div className="shrink-0 border-b border-slate-100 px-4 py-3 sm:px-5">
            <SelectField
              label="Template"
              value={template.templateType}
              onChange={(event) => onChangeType(event.target.value)}
              options={templates.map((item) => ({ value: item.templateType, label: `${item.title} (${labelize(item.templateType)})` }))}
            />
          </div>
          <form onSubmit={form.submit} noValidate className="flex min-h-0 flex-1 flex-col">
            <fieldset disabled={readOnly} className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-5">
              <TemplateFields form={form} />
            </fieldset>
            {!readOnly && (
              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:flex-row sm:justify-between sm:px-5">
                <Button type="button" variant="ghost" icon={RotateCcw} onClick={() => setConfirmReset(true)}>Reset</Button>
                <Button type="submit" icon={Save} loading={form.saving}>Save template</Button>
              </div>
            )}
          </form>
        </Card>

        <ScaledPreviewCard template={preview} zoomMode={zoomMode} setZoomMode={setZoomMode} visibleOnMobile={mobilePane === 'preview'} />
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => reset.mutate()}
        loading={reset.isPending}
        title="Reset this template?"
        message="All layout values for this document return to the professional default."
        confirmLabel="Reset template"
      />
    </div>
  );
}

/** While a number field is being typed (e.g. empty), keep the last valid value in the preview. */
function lastValid(values, template) {
  const result = {};
  Object.entries(values).forEach(([key, value]) => {
    const parsed = schemaShape[key]?.safeParse(value);
    result[key] = parsed?.success ? parsed.data : template[key];
  });
  return result;
}

function TemplateFields({ form }) {
  const { register, errorOf, setValue, watch } = form;
  const size = `${watch('pageWidth')}x${watch('pageHeight')}`;
  const applyPreset = (value) => {
    const [width, height] = value.split('x').map(Number);
    setValue('pageWidth', width, { shouldValidate: true });
    setValue('pageHeight', height, { shouldValidate: true });
  };
  const number = (name, label, extra = {}) => <TextField label={label} type="number" inputMode="numeric" error={errorOf(name)} {...extra} {...register(name)} />;
  return (
    <>
      <ThemeColour form={form} />
      <FormSection title="Document">
        <div className="space-y-4">
          <TextField label="Document title" error={errorOf('title')} {...register('title')} />
          <SelectField label="Page size preset" placeholder="Custom size" value={PAGE_PRESETS.some((p) => p.value === size) ? size : ''} onChange={(e) => e.target.value && applyPreset(e.target.value)} options={PAGE_PRESETS} />
          <FormGrid>{number('pageWidth', 'Page width')}{number('pageHeight', 'Page height')}</FormGrid>
        </div>
      </FormSection>
      <FormSection title="Header & logo area">
        <FormGrid>
          {number('headerHeight', 'Header height')}
          {number('headerPaddingTop', 'Space above header content')}
          {number('logoAreaWidth', 'Logo area width')}
          {number('logoAreaHeight', 'Logo area height')}
        </FormGrid>
        <CheckboxField label="Show logo" className="mt-3" {...register('showLogo')} />
      </FormSection>
      <FormSection title="Page spacing">
        <FormGrid>
          {number('paddingTop', 'Top padding')}
          {number('paddingBottom', 'Bottom padding')}
          {number('padding', 'Side padding (left & right)')}
          {number('margin', 'Section margin')}
        </FormGrid>
      </FormSection>
      <FormSection title="Footer">
        <CheckboxField label="Show footer" {...register('showFooter')} />
        <TextField label="Footer text" className="mt-3" error={errorOf('footerText')} {...register('footerText')} />
      </FormSection>
    </>
  );
}

/** First section: the document's theme colour; the preview follows instantly. */
function ThemeColour({ form }) {
  const { register, errorOf, watch } = form;
  return (
    <FormSection title="Theme colour">
      <div className="flex flex-wrap items-end gap-3">
        <TextField label="Accent colour" type="color" className="w-24 [&_input]:p-1" error={errorOf('accentColor')} {...register('accentColor')} />
        <span className="pb-2.5 font-mono text-sm text-slate-600">{watch('accentColor')}</span>
      </div>
    </FormSection>
  );
}

/** Fixed-height preview card on tablet/desktop with zoom controls (- / Fit / 100% / +) and smooth scrolling. */
function ScaledPreviewCard({ template, zoomMode, setZoomMode, visibleOnMobile }) {
  const { data: settings } = useClinicSettings();
  const box = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 640, isSplit: true });

  useEffect(() => {
    const update = () => {
      if (!box.current) return;
      const rect = box.current.getBoundingClientRect();
      setSize({
        width: rect.width,
        height: rect.height,
        isSplit: window.innerWidth >= 768,
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(box.current);
    update();
    return () => observer.disconnect();
  }, []);

  const availW = Math.max(120, size.width - 32);
  const availH = Math.max(120, size.height - 32);
  const fitPageScale = Math.min(1, availW / template.pageWidth, availH / template.pageHeight);
  const widthScale = Math.min(0.9, availW / template.pageWidth);

  const scale = zoomMode === 'fit'
    ? fitPageScale
    : zoomMode === 'read'
      ? (size.isSplit ? Math.max(fitPageScale, widthScale) : Math.min(1, availW / template.pageWidth))
      : zoomMode;

  const stepZoom = (delta) => {
    const next = Math.min(1.25, Math.max(0.35, Math.round((scale + delta) * 100) / 100));
    setZoomMode(next);
  };

  const Page = template.templateType === 'PRESCRIPTION' ? PrescriptionDocument : DocumentTemplate;

  return (
    <Card className={`${visibleOnMobile ? 'flex' : 'hidden'} flex-col overflow-hidden md:flex md:h-[calc(100vh-10.5rem)] md:min-h-[30rem]`}>
      <CardHeader
        title="Preview"
        subtitle={`${template.pageWidth} × ${template.pageHeight} px · ${Math.round(scale * 100)}%`}
        actions={(
          <div className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:flex">
            <button
              type="button"
              onClick={() => stepZoom(-0.1)}
              aria-label="Zoom out"
              className="inline-flex size-7 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMode(zoomMode === 'fit' ? 'read' : 'fit')}
              className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                zoomMode === 'fit' ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-white'
              }`}
              title="Toggle full-page fit vs readable zoom"
            >
              {zoomMode === 'fit' ? 'Fit page' : 'Fit'}
            </button>
            <button
              type="button"
              onClick={() => stepZoom(0.1)}
              aria-label="Zoom in"
              className="inline-flex size-7 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900"
            >
              <ZoomIn className="size-3.5" />
            </button>
          </div>
        )}
      />

      <div ref={box} className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4">
        <div
          style={{ width: template.pageWidth * scale, height: template.pageHeight * scale }}
          className="mx-auto overflow-hidden shadow-lg ring-1 ring-slate-300"
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: template.pageWidth }}>
            <Page template={template} settings={settings}>
              <TemplateSample type={template.templateType} template={template} />
            </Page>
          </div>
        </div>
      </div>
    </Card>
  );
}
