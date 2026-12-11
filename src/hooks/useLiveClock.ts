import { useEffect, useState } from 'react';

// One formatter instance for the whole app lifetime — re-creating
// Intl.DateTimeFormat on every tick is the expensive way to do this.
const clockFormatter = new Intl.DateTimeFormat('en-US', {
  hourCycle: 'h23', // h12:false can yield "24:00:00" at midnight in some engines
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  month: 'short',
  day: '2-digit',
});

function formatClock(date: Date): string {
  const parts = clockFormatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')}:${get('second')} · ${get('weekday')} ${get('month')} ${get('day')}`.toUpperCase();
}

/**
 * Live taskbar clock in the visitor's own timezone: "21:34:07 · FRI DEC 12".
 * Ticks once per second; the interval is cleared on unmount.
 */
export function useLiveClock(): string {
  const [now, setNow] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setNow(formatClock(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);

  return now;
}
