import { useEffect, useState } from 'react';
import {
  CalendarClock, Plane, DollarSign, ScrollText, Plus, Edit3, Ban,
  TrendingUp, Users, Loader2, ArrowLeft, X, CheckCircle2, AlertTriangle,
} from 'lucide-react';
import { api } from '../api';
import type { Flight, Aircraft, Booking, Airport } from '../types';
import { Logo } from '../components/Logo';
import {
  formatDateTime, flightDuration, statusLabel, statusColor, classLabel, classNames,
} from '../utils';

type Tab = 'schedules' | 'fleet' | 'pricing' | 'bookings';

export function AdminPanel() {
  const [tab, setTab] = useState<Tab>('schedules');
  const [flights, setFlights] = useState<Flight[]>([]);
  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [f, a, b, ap] = await Promise.all([
        api.adminGetFlights(),
        api.adminGetAircraft(),
        api.adminGetBookings(),
        api.getAirports(),
      ]);
      setFlights(f.flights);
      setAircraft(a.aircraft);
      setBookings(b.bookings);
      setAirports(ap.airports);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const stats = {
    totalFlights: flights.length,
    activeFlights: flights.filter((f) => f.status === 'on_time').length,
    totalBookings: bookings.length,
    revenue: bookings.filter((b) => b.payment_status === 'paid').reduce((s, b) => s + Number(b.total_amount), 0),
  };

  const navItems: { id: Tab; label: string; icon: typeof Plane }[] = [
    { id: 'schedules', label: 'Flight Schedules', icon: CalendarClock },
    { id: 'fleet', label: 'Fleet Management', icon: Plane },
    { id: 'pricing', label: 'Dynamic Pricing', icon: DollarSign },
    { id: 'bookings', label: 'Booking Logs', icon: ScrollText },
  ];

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="flex">
        {/* Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-brand-900 bg-brand-950 text-white md:flex">
          <div className="border-b border-white/10 p-5">
            <Logo light />
            <div className="mt-3 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-semibold text-brand-200">
              Operator Console
            </div>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={classNames(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  tab === item.id ? 'bg-brand-600 text-white shadow-soft' : 'text-brand-200 hover:bg-white/5 hover:text-white',
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </nav>
          <div className="border-t border-white/10 p-3">
            <a href="#/" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-200 hover:bg-white/5 hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to portal
            </a>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1">
          {/* Top bar */}
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md">
            <div className="flex items-center justify-between px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3 md:hidden">
                <Logo />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-brand-950">
                  {navItems.find((n) => n.id === tab)?.label}
                </h1>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden text-right sm:block">
                  <div className="text-sm font-semibold text-slate-800">Sudland Operations</div>
                  <div className="text-xs text-slate-500">System Admin</div>
                </div>
                <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 font-bold text-white">SA</div>
              </div>
            </div>
            {/* Mobile tabs */}
            <div className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={classNames(
                    'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold',
                    tab === item.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600',
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" /> {item.label}
                </button>
              ))}
            </div>
          </header>

          <div className="p-4 sm:p-6">
            {/* Stats */}
            <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={Plane} label="Total Flights" value={stats.totalFlights} accent="brand" />
              <StatCard icon={CheckCircle2} label="Active" value={stats.activeFlights} accent="emerald" />
              <StatCard icon={Users} label="Bookings" value={stats.totalBookings} accent="sky" />
              <StatCard icon={TrendingUp} label="Revenue" value={`$${stats.revenue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`} accent="gold" />
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-24 text-slate-400">
                <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
              </div>
            ) : (
              <>
                {tab === 'schedules' && (
                  <SchedulesTab
                    flights={flights}
                    onCreate={() => setShowCreate(true)}
                    onRefresh={loadAll}
                  />
                )}
                {tab === 'fleet' && <FleetTab aircraft={aircraft} flights={flights} />}
                {tab === 'pricing' && <PricingTab flights={flights} onRefresh={loadAll} />}
                {tab === 'bookings' && <BookingsTab bookings={bookings} />}
              </>
            )}
          </div>
        </main>
      </div>

      {showCreate && (
        <CreateFlightModal
          airports={airports}
          aircraft={aircraft}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); loadAll(); }}
        />
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }: { icon: typeof Plane; label: string; value: string | number; accent: 'brand' | 'emerald' | 'sky' | 'gold' }) {
  const colors = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    sky: 'bg-sky-50 text-sky-600',
    gold: 'bg-gold-50 text-gold-600',
  };
  return (
    <div className="card flex items-center gap-3 p-4">
      <div className={classNames('grid h-11 w-11 place-items-center rounded-xl', colors[accent])}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="font-display text-xl font-extrabold text-brand-950">{value}</div>
      </div>
    </div>
  );
}

function SchedulesTab({
  flights, onCreate, onRefresh,
}: {
  flights: Flight[];
  onCreate: () => void;
  onRefresh: () => void;
}) {
  const [editing, setEditing] = useState<Flight | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const cancelFlight = async (flight: Flight) => {
    if (!confirm(`Cancel flight ${flight.flight_number}? This cannot be undone.`)) return;
    setBusy(flight.id);
    try {
      await api.adminUpdateFlight(flight.id, { status: 'cancelled' });
      onRefresh();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 p-4">
        <h2 className="font-display text-base font-bold text-brand-950">All Flight Schedules</h2>
        <button onClick={onCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Create New Flight Route
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Flight #</th>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Departure</th>
              <th className="px-4 py-3">Aircraft</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Capacity</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {flights.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50/50">
                <td className="px-4 py-3 font-display font-bold text-brand-900">{f.flight_number}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{f.origin} → {f.destination}</div>
                  <div className="text-xs text-slate-400">{flightDuration(f.departure_time, f.arrival_time)}</div>
                </td>
                <td className="px-4 py-3 text-slate-600">{formatDateTime(f.departure_time)}</td>
                <td className="px-4 py-3 text-slate-600">{f.aircraft?.model ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={classNames('chip', statusColor(f.status))}>{statusLabel(f.status)}</span>
                </td>
                <td className="px-4 py-3">
                  {f.capacity ? (
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div className={classNames('h-full rounded-full', f.capacity.utilization > 80 ? 'bg-red-500' : f.capacity.utilization > 50 ? 'bg-gold-500' : 'bg-emerald-500')} style={{ width: `${f.capacity.utilization}%` }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-600">{f.capacity.utilization}%</span>
                    </div>
                  ) : '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setEditing(f)}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                      title="Edit Schedule"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => cancelFlight(f)}
                      disabled={f.status === 'cancelled' || busy === f.id}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-red-500 hover:bg-red-50 disabled:opacity-40"
                      title="Cancel Flight"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <EditFlightModal
          flight={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); onRefresh(); }}
        />
      )}
    </div>
  );
}

function FleetTab({ aircraft, flights }: { aircraft: Aircraft[]; flights: Flight[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {aircraft.map((ac) => {
        const activeCount = flights.filter((f) => f.aircraft?.id === ac.id).length;
        return (
          <div key={ac.id} className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Plane className="h-6 w-6" />
              </div>
              <span className="chip bg-sky-50 text-sky-700">{ac.code}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-brand-950">{ac.model}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-xs text-slate-500">Seats</div>
                <div className="font-bold text-slate-800">{ac.total_seats}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-xs text-slate-500">Rows</div>
                <div className="font-bold text-slate-800">{ac.rows}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-xs text-slate-500">Active</div>
                <div className="font-bold text-slate-800">{activeCount}</div>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-400">Layout: {ac.layout} seats per row (A B C · D E F)</div>
          </div>
        );
      })}
    </div>
  );
}

function PricingTab({ flights, onRefresh }: { flights: Flight[]; onRefresh: () => void }) {
  const [editing, setEditing] = useState<Flight | null>(null);
  const [price, setPrice] = useState('');
  const [multiplier, setMultiplier] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await api.adminUpdateFlight(editing.id, {
        base_price: Number(price),
        business_multiplier: Number(multiplier),
      });
      setEditing(null);
      onRefresh();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 p-4">
        <h2 className="font-display text-base font-bold text-brand-950">Dynamic Pricing Control</h2>
        <p className="text-xs text-slate-500">Adjust base fares and business-class multipliers per route.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Flight</th>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Base Price</th>
              <th className="px-4 py-3">Business Mult.</th>
              <th className="px-4 py-3">Business Fare</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {flights.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50/50">
                <td className="px-4 py-3 font-display font-bold text-brand-900">{f.flight_number}</td>
                <td className="px-4 py-3 text-slate-600">{f.origin} → {f.destination}</td>
                <td className="px-4 py-3 font-semibold text-slate-800">${Number(f.base_price).toFixed(0)}</td>
                <td className="px-4 py-3 text-slate-600">{Number(f.business_multiplier).toFixed(2)}×</td>
                <td className="px-4 py-3 font-semibold text-gold-700">${(Number(f.base_price) * Number(f.business_multiplier)).toFixed(0)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => { setEditing(f); setPrice(String(f.base_price)); setMultiplier(String(f.business_multiplier)); }}
                    className="btn-ghost px-3 py-1.5 text-xs"
                  >
                    <DollarSign className="h-3 w-3" /> Adjust
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="absolute inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={() => setEditing(null)} />
          <div className="relative w-full max-w-md animate-slide-up">
            <div className="card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-brand-950">Adjust pricing — {editing.flight_number}</h3>
                <button onClick={() => setEditing(null)} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label">Base price (Economy) — USD</label>
                  <input type="number" min="0" step="10" value={price} onChange={(e) => setPrice(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">Business class multiplier</label>
                  <input type="number" min="1" step="0.05" value={multiplier} onChange={(e) => setMultiplier(e.target.value)} className="input" />
                  <p className="mt-1 text-xs text-slate-400">Business fare = base × multiplier = ${(Number(price) * Number(multiplier || 1)).toFixed(2)}</p>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setEditing(null)} className="btn-ghost flex-1">Cancel</button>
                <button onClick={save} disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Saving…' : 'Save pricing'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BookingsTab({ bookings }: { bookings: Booking[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 p-4">
        <h2 className="font-display text-base font-bold text-brand-950">Booking Logs</h2>
        <p className="text-xs text-slate-500">Most recent 100 confirmed bookings.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">PNR</th>
              <th className="px-4 py-3">Passenger</th>
              <th className="px-4 py-3">Flight</th>
              <th className="px-4 py-3">Seat</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Booked</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {bookings.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400">No bookings yet. Confirm a booking from the passenger portal to see it here.</td></tr>
            ) : (
              bookings.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-display font-bold tracking-wider text-brand-900">{b.pnr}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{b.passenger_name}</div>
                    <div className="text-xs text-slate-400">{b.passenger_email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{b.flight?.flight_number ?? '—'} · {b.flight?.origin} → {b.flight?.destination}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-700">{b.seat_number}</span>
                    <span className="ml-1 text-xs text-slate-400">{classLabel(b.seat_class)}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">${Number(b.total_amount).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={classNames('chip', b.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-700' : b.payment_status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700')}>
                      {b.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(b.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreateFlightModal({
  airports, aircraft, onClose, onCreated,
}: {
  airports: Airport[];
  aircraft: Aircraft[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [flightNumber, setFlightNumber] = useState('SD');
  const [aircraftId, setAircraftId] = useState(aircraft[0]?.id ?? '');
  const [origin, setOrigin] = useState(airports[0]?.code ?? '');
  const [destination, setDestination] = useState(airports[1]?.code ?? '');
  const [departureTime, setDepartureTime] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [basePrice, setBasePrice] = useState('250');
  const [businessMultiplier, setBusinessMultiplier] = useState('1.75');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (origin === destination) { setError('Origin and destination must differ.'); return; }
    if (!departureTime || !arrivalTime) { setError('Please set departure and arrival times.'); return; }
    setSaving(true);
    setError(null);
    try {
      await api.adminCreateFlight({
        flightNumber,
        aircraftId,
        origin,
        destination,
        departureTime: new Date(departureTime).toISOString(),
        arrivalTime: new Date(arrivalTime).toISOString(),
        basePrice: Number(basePrice),
        businessMultiplier: Number(businessMultiplier),
      });
      onCreated();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg animate-slide-up">
        <form onSubmit={submit} className="card max-h-[90vh] overflow-y-auto p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-brand-950">Create New Flight Route</h3>
              <p className="text-xs text-slate-500">Add a new scheduled flight to the Sudland network.</p>
            </div>
            <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Flight Number</label>
                <input value={flightNumber} onChange={(e) => setFlightNumber(e.target.value.toUpperCase())} className="input" placeholder="SD999" required />
              </div>
              <div>
                <label className="label">Aircraft</label>
                <select value={aircraftId} onChange={(e) => setAircraftId(e.target.value)} className="input">
                  {aircraft.map((a) => <option key={a.id} value={a.id}>{a.model} ({a.code})</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Departure Airport</label>
                <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="input">
                  {airports.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
                </select>
              </div>
              <div>
                <label className="label">Arrival Airport</label>
                <select value={destination} onChange={(e) => setDestination(e.target.value)} className="input">
                  {airports.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Departure Time</label>
                <input type="datetime-local" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="label">Arrival Time</label>
                <input type="datetime-local" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value)} className="input" required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Base Fare (USD)</label>
                <input type="number" min="0" step="10" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="label">Business Multiplier</label>
                <input type="number" min="1" step="0.05" value={businessMultiplier} onChange={(e) => setBusinessMultiplier(e.target.value)} className="input" required />
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertTriangle className="h-4 w-4" /> {error}
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {saving ? 'Creating…' : 'Create Flight'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditFlightModal({
  flight, onClose, onSaved,
}: {
  flight: Flight;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState(flight.status);
  const [departureTime, setDepartureTime] = useState(toLocalInput(flight.departure_time));
  const [arrivalTime, setArrivalTime] = useState(toLocalInput(flight.arrival_time));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.adminUpdateFlight(flight.id, {
        status,
        departure_time: new Date(departureTime).toISOString(),
        arrival_time: new Date(arrivalTime).toISOString(),
      });
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md animate-slide-up">
        <div className="card p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-brand-950">Edit Schedule — {flight.flight_number}</h3>
            <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as Flight['status'])} className="input">
                <option value="on_time">On Time</option>
                <option value="delayed">Delayed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="label">Departure Time</label>
              <input type="datetime-local" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Arrival Time</label>
              <input type="datetime-local" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value)} className="input" />
            </div>
          </div>
          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}
          <div className="mt-6 flex gap-3">
            <button onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button onClick={save} disabled={saving} className="btn-primary flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}
