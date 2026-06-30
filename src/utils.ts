import type { Flight, Airport } from './types';

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function flightDuration(departure: string, arrival: string): string {
  const ms = new Date(arrival).getTime() - new Date(departure).getTime();
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${m}m`;
}

export function stopsLabel(stops: number): string {
  if (stops === 0) return 'Nonstop';
  return `${stops} stop${stops > 1 ? 's' : ''}`;
}

export function airportLabel(code: string, airports: Airport[]): string {
  const a = airports.find((x) => x.code === code);
  return a ? `${a.city} (${a.code})` : code;
}

export function cityLabel(code: string, airports: Airport[]): string {
  return airports.find((x) => x.code === code)?.city ?? code;
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'on_time': return 'On Time';
    case 'delayed': return 'Delayed';
    case 'cancelled': return 'Cancelled';
    default: return status;
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case 'on_time': return 'bg-emerald-100 text-emerald-700';
    case 'delayed': return 'bg-amber-100 text-amber-700';
    case 'cancelled': return 'bg-red-100 text-red-700';
    default: return 'bg-slate-100 text-slate-700';
  }
}

export function classLabel(c: string): string {
  return c === 'business' ? 'Business' : 'Economy';
}

export function inferStops(flight: Flight): number {
  // Demo heuristic: long-haul flights (>9h) show 1 stop, very long (>13h) show 2.
  const dur = new Date(flight.arrival_time).getTime() - new Date(flight.departure_time).getTime();
  const hours = dur / 3600000;
  if (hours > 13) return 2;
  if (hours > 9) return 1;
  return 0;
}

export function classNames(...c: (string | false | undefined | null)[]): string {
  return c.filter(Boolean).join(' ');
}
