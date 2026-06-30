import { Clock, Plane, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { Flight, Airport } from '../types';
import { formatTime, formatDate, flightDuration, stopsLabel, inferStops, cityLabel, statusColor, statusLabel } from '../utils';
import { Logo } from './Logo';

interface Props {
  flight: Flight;
  airports: Airport[];
  onSelect: (flight: Flight) => void;
}

export function FlightCard({ flight, airports, onSelect }: Props) {
  const stops = inferStops(flight);
  const price = flight.effective_price ?? flight.base_price;

  return (
    <div className="card overflow-hidden transition hover:shadow-glow hover:-translate-y-0.5">
      <div className="flex flex-col lg:flex-row">
        {/* Left: route + times */}
        <div className="flex-1 p-5">
          <div className="mb-3 flex items-center justify-between">
            <Logo showText={false} />
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-brand-900">{flight.flight_number}</span>
              <span className={`chip ${statusColor(flight.status)}`}>{statusLabel(flight.status)}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Origin */}
            <div className="text-left">
              <div className="font-display text-2xl font-bold text-slate-900">{formatTime(flight.departure_time)}</div>
              <div className="text-sm font-semibold text-brand-700">{flight.origin}</div>
              <div className="text-xs text-slate-500">{cityLabel(flight.origin, airports)}</div>
              <div className="mt-1 text-xs text-slate-400">{formatDate(flight.departure_time)}</div>
            </div>

            {/* Path */}
            <div className="flex flex-1 flex-col items-center px-2">
              <div className="text-xs font-semibold text-slate-500">{flightDuration(flight.departure_time, flight.arrival_time)}</div>
              <div className="relative my-1 flex w-full items-center">
                <div className="h-2.5 w-2.5 rounded-full bg-brand-400" />
                <div className="relative h-px flex-1 bg-gradient-to-r from-brand-400 to-gold-400">
                  <Plane className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-90 text-brand-600" fill="currentColor" />
                </div>
                <div className="h-2.5 w-2.5 rounded-full bg-gold-400" />
              </div>
              <div className="text-xs font-medium text-slate-500">{stopsLabel(stops)}</div>
            </div>

            {/* Destination */}
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-slate-900">{formatTime(flight.arrival_time)}</div>
              <div className="text-sm font-semibold text-brand-700">{flight.destination}</div>
              <div className="text-xs text-slate-500">{cityLabel(flight.destination, airports)}</div>
              <div className="mt-1 text-xs text-slate-400">{formatDate(flight.arrival_time)}</div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {flightDuration(flight.departure_time, flight.arrival_time)}</span>
            <span className="inline-flex items-center gap-1"><Plane className="h-3 w-3" /> {flight.aircraft?.model ?? 'Aircraft'}</span>
            <span className="inline-flex items-center gap-1"><ArrowRight className="h-3 w-3" /> {stopsLabel(stops)}</span>
          </div>
        </div>

        {/* Right: price + CTA */}
        <div className="flex flex-row items-center justify-between gap-3 border-t border-slate-100 bg-gradient-to-br from-brand-50 to-white p-5 lg:w-64 lg:flex-col lg:items-end lg:justify-center lg:border-l lg:border-t-0">
          <div className="lg:text-right">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">From</div>
            <div className="font-display text-3xl font-extrabold text-brand-900">${price.toFixed(0)}</div>
            <div className="text-xs text-slate-500">per passenger</div>
          </div>
          <button onClick={() => onSelect(flight)} className="btn-gold w-full lg:w-auto">
            <CheckCircle2 className="h-4 w-4" />
            Select
          </button>
        </div>
      </div>
    </div>
  );
}
