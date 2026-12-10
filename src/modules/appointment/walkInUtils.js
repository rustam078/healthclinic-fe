import { useEffect, useState } from 'react';
import { addDays, formatDate, formatTime, isoDate } from '../../utils/format';

/** Ticks every 15s while mounted so walk-in wait countdowns update automatically. */
export function useNow(active = true, intervalMs = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return now;
}

/** Human-readable doctor response & live due indicator for a walk-in guest request. */
export function formatWalkInResponse(row, now = Date.now()) {
  if (!row) return null;
  if (row.status === 'PENDING') {
    return { label: 'Waiting', tone: 'amber', isDue: false };
  }
  if (row.status === 'CHECKED_IN') {
    return {
      label: row.responseType === 'IMMEDIATE' ? 'Immediate · Checked in' : 'Checked in',
      tone: 'emerald',
      isDue: true,
    };
  }
  if (row.status === 'DECLINED') {
    return { label: 'Doctor unavailable', tone: 'rose', isDue: false };
  }
  if (row.status === 'COMPLETED' || row.status === 'CANCELLED') {
    return formatHistoricResponse(row);
  }
  if (row.responseType === 'IMMEDIATE') {
    return { label: 'See immediately', tone: 'emerald', isDue: true };
  }
  if (row.expectedAt) {
    const targetMs = new Date(row.expectedAt).getTime();
    const diffMin = Math.ceil((targetMs - now) / 60000);
    const clock = formatTime(row.expectedAt);
    const datePrefix = row.expectedDate && row.expectedDate !== isoDate()
      ? `${dayLabel(row.expectedDate)} ` : '';
    if (diffMin > 0) {
      return { label: `${datePrefix}${clock} · in ${diffMin} min`, tone: 'amber', isDue: false };
    }
    if (diffMin === 0) {
      return { label: `Due now (${clock})`, tone: 'emerald', isDue: true };
    }
    return { label: `Due now (${clock} · +${Math.abs(diffMin)}m)`, tone: 'emerald', isDue: true };
  }
  if (row.expectedDate) {
    return { label: dayLabel(row.expectedDate), tone: 'sky', isDue: row.expectedDate === isoDate() };
  }
  return { label: row.status === 'DEFERRED' ? 'Deferred' : 'Accepted', tone: 'sky', isDue: false };
}

/** Checkout (completedAt) minus check-in approval (acceptedAt) duration for completed walk-ins. */
export function formatVisitDuration(acceptedAt, completedAt) {
  if (!acceptedAt || !completedAt) return null;
  const diffMs = Math.max(0, new Date(completedAt).getTime() - new Date(acceptedAt).getTime());
  const totalMins = Math.floor(diffMs / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);
  let duration;
  if (totalMins === 0) {
    duration = secs > 0 ? `${secs} sec` : '< 1 min';
  } else if (totalMins < 60) {
    duration = `${totalMins} min`;
  } else {
    const hrs = Math.floor(totalMins / 60);
    const rem = totalMins % 60;
    duration = rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }
  return {
    duration,
    range: `${formatTime(acceptedAt)} → ${formatTime(completedAt)}`,
  };
}

function formatHistoricResponse(row) {
  if (row.responseType === 'IMMEDIATE') return { label: 'Immediate', tone: 'slate', isDue: false };
  if (row.estimatedWaitMinutes != null) return { label: `${row.estimatedWaitMinutes} min wait`, tone: 'slate', isDue: false };
  if (row.expectedAt) return { label: `${dayLabel(row.expectedDate)} ${formatTime(row.expectedAt)}`, tone: 'slate', isDue: false };
  if (row.expectedDate) return { label: dayLabel(row.expectedDate), tone: 'slate', isDue: false };
  return { label: '—', tone: 'slate', isDue: false };
}

function dayLabel(date) {
  if (!date) return '';
  if (date === isoDate()) return 'Today';
  if (date === isoDate(addDays(1))) return 'Tomorrow';
  return formatDate(date);
}
