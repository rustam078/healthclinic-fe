import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { formatDate, labelize } from '../../utils/format';

/** Single chart hue (validated for contrast on white); text never uses it. */
export const CHART_COLOR = '#0d9488';
export const PALETTE = ['#0d9488', '#0284c7', '#8b5cf6', '#d97706', '#e11d48', '#64748b'];
const GRID = '#e2e8f0';
const AXIS_TEXT = { fill: '#64748b', fontSize: 12 };

export function ChartCard({ title, subtitle, children }) {
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/** Fills missing days with zero so the time axis is continuous (up to ~3 months). */
export function fillDays(trend = {}, from, to) {
  if (!from || !to) return Object.entries(trend).map(([day, count]) => ({ day, count: Number(count || 0) }));
  const days = [];
  for (let date = new Date(`${from}T00:00:00`); date <= new Date(`${to}T00:00:00`) && days.length < 93; date.setDate(date.getDate() + 1)) {
    const key = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    days.push({ day: key, count: Number(trend[key] || 0) });
  }
  return days;
}

function TrendTooltip({ active, payload, unit, valueFormatter }) {
  if (!active || !payload?.length) return null;
  const { day, count } = payload[0].payload;
  const text = valueFormatter ? valueFormatter(count) : `${count}${unit ? ` ${unit}` : ''}`;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-sm font-semibold text-slate-900 tabular-nums">{text}</p>
      <p className="text-xs text-slate-500">{formatDate(day)}</p>
    </div>
  );
}

export const CHART_KINDS = [
  { id: 'bar', label: 'Bars' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
];

const CHARTS = { bar: BarChart, line: LineChart, area: AreaChart };

function series(kind) {
  if (kind === 'line') return <Line type="monotone" dataKey="count" stroke={CHART_COLOR} strokeWidth={2.5} dot={{ r: 3, fill: CHART_COLOR }} activeDot={{ r: 5 }} />;
  if (kind === 'area') return <Area type="monotone" dataKey="count" stroke={CHART_COLOR} strokeWidth={2.5} fill={CHART_COLOR} fillOpacity={0.14} />;
  return <Bar dataKey="count" fill={CHART_COLOR} maxBarSize={28} radius={[6, 6, 0, 0]} activeBar={{ fill: '#14b8a6' }} />;
}

/** Daily counts or amounts as bars, a line or an area, with a hover tooltip. */
export function TrendChart({ data, unit = 'items', height = 220, kind = 'bar', valueFormatter }) {
  const Chart = CHARTS[kind] || BarChart;
  const shortDate = (day) => formatDate(day).slice(0, 6);
  const total = data.reduce((sum, d) => sum + Number(d.count || 0), 0);
  return (
    <div style={{ height }} className="w-full min-w-0" role="img" aria-label={`Daily ${unit}: ${valueFormatter ? valueFormatter(total) : total}`}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart data={data} margin={{ top: 8, right: 8, left: valueFormatter ? 4 : -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={shortDate} tick={AXIS_TEXT} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={16} />
          <YAxis
            allowDecimals={Boolean(valueFormatter)}
            tickFormatter={valueFormatter ? (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v) : undefined}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={kind === 'bar' ? { fill: '#f1f5f9' } : { stroke: '#cbd5e1' }}
            content={<TrendTooltip unit={unit} valueFormatter={valueFormatter} />}
          />
          {series(kind)}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}

function DonutTooltip({ active, payload, valueFormatter, total }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        <p className="text-xs font-medium text-slate-600">{item.name}</p>
      </div>
      <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
        {valueFormatter ? valueFormatter(item.value) : item.value} <span className="text-xs font-normal text-slate-500">({pct}%)</span>
      </p>
    </div>
  );
}

/**
 * Donut (circle) chart with centered total and clear side/stacked legend.
 * Works cleanly at both narrow and wide card sizes without cramped labels.
 */
export function DonutChart({
  data = [],
  centerLabel = 'Total',
  centerValue,
  valueFormatter,
  height = 152,
  emptyText = 'No data for this period',
}) {
  const clean = data
    .map((item, idx) => ({ ...item, value: Number(item.value || 0), color: item.color || PALETTE[idx % PALETTE.length] }))
    .filter((item) => item.value > 0);
  const total = clean.reduce((sum, item) => sum + item.value, 0);

  if (clean.length === 0 || total === 0) {
    return (
      <div style={{ minHeight: height }} className="flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-sm text-slate-500">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-4 @sm:flex-row">
      <div style={{ height, width: height }} className="relative shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={clean}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={clean.length > 1 ? 3 : 0}
              cornerRadius={4}
              stroke="none"
            >
              {clean.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
            </Pie>
            <Tooltip content={<DonutTooltip valueFormatter={valueFormatter} total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
            {centerValue ?? (valueFormatter ? valueFormatter(total) : total)}
          </span>
          <span className="text-[11px] font-medium text-slate-500">{centerLabel}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2">
        {clean.map((item) => {
          const pct = Math.round((item.value / total) * 100);
          return (
            <li key={item.name} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
                <span className="truncate text-slate-600">{item.name}</span>
              </span>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {valueFormatter ? valueFormatter(item.value) : item.value}
                <span className="ml-1 text-xs font-normal text-slate-400">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}

function SpiderTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md">
      <p className="text-xs font-medium text-slate-500">{item.subject}</p>
      <p className="text-sm font-semibold text-slate-900 tabular-nums">{item.value}</p>
    </div>
  );
}

/**
 * Spider / Radar chart comparing clinic activity dimensions over the chosen period.
 */
export function SpiderChart({ data = [], height = 210, color = CHART_COLOR, emptyText = 'No activity in this period' }) {
  const hasAny = data.some((d) => Number(d.value || 0) > 0);
  if (!data.length || !hasAny) {
    return (
      <div style={{ height }} className="flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-sm text-slate-500">
        {emptyText}
      </div>
    );
  }
  return (
    <div style={{ height }} className="w-full min-w-0" role="img" aria-label="Clinic workload spider chart">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="72%">
          <PolarGrid stroke={GRID} />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 11 }} />
          <PolarRadiusAxis tick={false} axisLine={false} />
          <Radar dataKey="value" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.22} dot={{ r: 3, fill: color }} />
          <Tooltip content={<SpiderTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Horizontal bars in plain HTML: category, bar, value at the tip. Works at any width and reads well
 * on phones. `format` turns keys (e.g. enum names) into labels.
 */
export function BreakdownBars({ data = {}, format = labelize, emptyText = 'No data for this period' }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, value]) => value));
  if (entries.length === 0) return <p className="py-6 text-center text-sm text-slate-500">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {entries.map(([key, value]) => (
        <li key={key} title={`${format(key)}: ${value}`} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-slate-600">{format(key)}</span>
          <span className="h-3 rounded-r bg-slate-100">
            <span className="block h-3 rounded-r" style={{ width: `${(value / max) * 100}%`, backgroundColor: CHART_COLOR }} />
          </span>
          <span className="w-8 text-right font-medium text-slate-900 tabular-nums">{value}</span>
        </li>
      ))}
    </ul>
  );
}
