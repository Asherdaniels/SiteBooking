import { useState } from 'react';
import { Search, ArrowRightLeft, Calendar, Users, MapPin } from 'lucide-react';
import type { Airport, TripType } from '../types';

interface Props {
  airports: Airport[];
  onSearch: (params: SearchParams) => void;
  loading?: boolean;
}

export interface SearchParams {
  tripType: TripType;
  origin: string;
  destination: string;
  departDate: string;
  returnDate: string;
  passengers: number;
  cabinClass: 'economy' | 'business';
}

const today = new Date().toISOString().slice(0, 10);

export function SearchPanel({ airports, onSearch, loading }: Props) {
  const [tripType, setTripType] = useState<TripType>('round-trip');
  const [origin, setOrigin] = useState('JFK');
  const [destination, setDestination] = useState('LHR');
  const [departDate, setDepartDate] = useState(today);
  const [returnDate, setReturnDate] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [cabinClass, setCabinClass] = useState<'economy' | 'business'>('economy');

  const swap = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({ tripType, origin, destination, departDate, returnDate, passengers, cabinClass });
  };

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6 shadow-card">
      {/* Trip type toggle */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {(['round-trip', 'one-way'] as TripType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTripType(t)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                tripType === t ? 'bg-white text-brand-700 shadow-soft' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t === 'round-trip' ? 'Round-trip' : 'One-way'}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {(['economy', 'business'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCabinClass(c)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                cabinClass === c ? 'bg-white text-brand-700 shadow-soft' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {c === 'business' ? 'Business' : 'Economy'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Origin */}
        <div className="md:col-span-3">
          <label className="label flex items-center gap-1"><MapPin className="h-3 w-3" /> From</label>
          <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="input">
            {airports.map((a) => (
              <option key={a.code} value={a.code}>{a.city} ({a.code}) — {a.name}</option>
            ))}
          </select>
        </div>

        {/* Swap */}
        <div className="hidden md:flex md:col-span-1 items-end justify-center pb-2.5">
          <button
            type="button"
            onClick={swap}
            className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-brand-600 transition hover:bg-brand-50 hover:rotate-180"
            aria-label="Swap origin and destination"
          >
            <ArrowRightLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Destination */}
        <div className="md:col-span-3">
          <label className="label flex items-center gap-1"><MapPin className="h-3 w-3" /> To</label>
          <select value={destination} onChange={(e) => setDestination(e.target.value)} className="input">
            {airports.map((a) => (
              <option key={a.code} value={a.code}>{a.city} ({a.code}) — {a.name}</option>
            ))}
          </select>
        </div>

        {/* Depart date */}
        <div className="md:col-span-2">
          <label className="label flex items-center gap-1"><Calendar className="h-3 w-3" /> Depart</label>
          <input type="date" min={today} value={departDate} onChange={(e) => setDepartDate(e.target.value)} className="input" />
        </div>

        {/* Return date */}
        <div className="md:col-span-2">
          <label className="label flex items-center gap-1"><Calendar className="h-3 w-3" /> Return</label>
          <input
            type="date"
            min={departDate || today}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            disabled={tripType === 'one-way'}
            className="input disabled:bg-slate-100 disabled:text-slate-400"
            placeholder={tripType === 'one-way' ? '—' : ''}
          />
        </div>

        {/* Passengers */}
        <div className="md:col-span-1">
          <label className="label flex items-center gap-1"><Users className="h-3 w-3" /> PAX</label>
          <select value={passengers} onChange={(e) => setPassengers(Number(e.target.value))} className="input">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button type="submit" disabled={loading} className="btn-primary px-8 py-3 text-base">
          <Search className="h-4 w-4" />
          {loading ? 'Searching…' : 'Search Flights'}
        </button>
      </div>
    </form>
  );
}
