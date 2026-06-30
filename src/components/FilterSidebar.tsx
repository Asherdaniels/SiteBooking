import { SlidersHorizontal, Plane, Clock } from 'lucide-react';

export interface FilterState {
  minPrice: number;
  maxPrice: number;
  classes: ('economy' | 'business')[];
  departureWindows: ('morning' | 'afternoon' | 'evening' | 'night')[];
}

export const defaultFilters: FilterState = {
  minPrice: 0,
  maxPrice: 1500,
  classes: ['economy', 'business'],
  departureWindows: ['morning', 'afternoon', 'evening', 'night'],
};

interface Props {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  priceBounds: { min: number; max: number };
  resultCount: number;
}

const windows = [
  { id: 'morning' as const, label: 'Morning', time: '05:00 – 12:00' },
  { id: 'afternoon' as const, label: 'Afternoon', time: '12:00 – 17:00' },
  { id: 'evening' as const, label: 'Evening', time: '17:00 – 21:00' },
  { id: 'night' as const, label: 'Night', time: '21:00 – 05:00' },
];

const classes = [
  { id: 'economy' as const, label: 'Economy' },
  { id: 'business' as const, label: 'Business' },
];

export function FilterSidebar({ filters, onChange, priceBounds, resultCount }: Props) {
  const toggle = <T,>(arr: T[], v: T): T[] => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <aside className="card sticky top-4 h-fit p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-brand-950">
          <SlidersHorizontal className="h-4 w-4 text-brand-600" /> Filters
        </h3>
        <span className="chip bg-brand-50 text-brand-700">{resultCount} flights</span>
      </div>

      {/* Price range */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">Price range</span>
          <span className="text-sm font-bold text-brand-900">
            ${filters.minPrice} – ${filters.maxPrice}
          </span>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500">Min</label>
            <input
              type="range"
              min={priceBounds.min}
              max={priceBounds.max}
              value={filters.minPrice}
              onChange={(e) => onChange({ ...filters, minPrice: Math.min(Number(e.target.value), filters.maxPrice) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Max</label>
            <input
              type="range"
              min={priceBounds.min}
              max={priceBounds.max}
              value={filters.maxPrice}
              onChange={(e) => onChange({ ...filters, maxPrice: Math.max(Number(e.target.value), filters.minPrice) })}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Class */}
      <div className="mb-6">
        <span className="label flex items-center gap-1"><Plane className="h-3 w-3" /> Cabin class</span>
        <div className="space-y-2">
          {classes.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={filters.classes.includes(c.id)}
                onChange={() => onChange({ ...filters, classes: toggle(filters.classes, c.id) })}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-400"
              />
              <span className="text-sm font-medium text-slate-700">{c.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Departure window */}
      <div>
        <span className="label flex items-center gap-1"><Clock className="h-3 w-3" /> Departure time</span>
        <div className="space-y-2">
          {windows.map((w) => (
            <label key={w.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={filters.departureWindows.includes(w.id)}
                onChange={() => onChange({ ...filters, departureWindows: toggle(filters.departureWindows, w.id) })}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-400"
              />
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-700">{w.label}</div>
                <div className="text-xs text-slate-400">{w.time}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={() => onChange(defaultFilters)}
        className="mt-6 w-full btn-ghost text-xs"
      >
        Reset filters
      </button>
    </aside>
  );
}
