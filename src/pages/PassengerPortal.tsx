import { useEffect, useMemo, useState } from 'react';
import { Plane, ShieldCheck, Globe2, Headset, Sparkles, ChevronRight, Settings, Loader2 } from 'lucide-react';
import { api } from '../api';
import type { Airport, Flight, ConfirmResponse } from '../types';
import { Logo } from '../components/Logo';
import { SearchPanel, type SearchParams } from '../components/SearchPanel';
import { FlightCard } from '../components/FlightCard';
import { FilterSidebar, defaultFilters, type FilterState } from '../components/FilterSidebar';
import { SeatMap } from '../components/SeatMap';
import { ConfirmationModal } from '../components/ConfirmationModal';

type View = 'home' | 'results' | 'seats';

function departureWindow(h: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function PassengerPortal() {
  const [airports, setAirports] = useState<Airport[]>([]);
  const [view, setView] = useState<View>('home');
  const [searching, setSearching] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [lastSearch, setLastSearch] = useState<SearchParams | null>(null);
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmResponse | null>(null);

  useEffect(() => {
    api.getAirports().then((r) => setAirports(r.airports)).catch(() => {});
  }, []);

  const priceBounds = useMemo(() => {
    if (flights.length === 0) return { min: 0, max: 1500 };
    const prices = flights.map((f) => f.effective_price ?? f.base_price);
    return { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) };
  }, [flights]);

  const filteredFlights = useMemo(() => {
    return flights.filter((f) => {
      const price = f.effective_price ?? f.base_price;
      if (price < filters.minPrice || price > filters.maxPrice) return false;
      const cls = (f.effective_price ?? f.base_price) > f.base_price ? 'business' : 'economy';
      if (!filters.classes.includes(cls as 'economy' | 'business')) return false;
      const h = new Date(f.departure_time).getHours();
      if (!filters.departureWindows.includes(departureWindow(h))) return false;
      return true;
    });
  }, [flights, filters]);

  const handleSearch = async (params: SearchParams) => {
    setSearching(true);
    setLastSearch(params);
    setView('results');
    try {
      const res = await api.searchFlights({
        origin: params.origin,
        destination: params.destination,
        date: params.departDate,
        class: params.cabinClass,
      });
      setFlights(res.flights);
      setFilters({ ...defaultFilters, maxPrice: 1500 });
    } catch (e) {
      setFlights([]);
    } finally {
      setSearching(false);
    }
  };

  const selectFlight = (flight: Flight) => {
    setSelectedFlight(flight);
    setView('seats');
  };

  const goAdmin = () => { window.location.hash = '/admin'; };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#/" className="flex items-center"><Logo /></a>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#/" className="hover:text-brand-700">Flights</a>
            <a href="#/" className="hover:text-brand-700">Deals</a>
            <a href="#/" className="hover:text-brand-700">Manage booking</a>
            <a href="#/" className="hover:text-brand-700">Check-in</a>
          </nav>
          <button onClick={goAdmin} className="btn-ghost px-3 py-2 text-xs">
            <Settings className="h-3.5 w-3.5" /> Operator
          </button>
        </div>
      </header>

      {view === 'home' && (
        <HomeView airports={airports} onSearch={handleSearch} searching={searching} />
      )}

      {view === 'results' && (
        <ResultsView
          airports={airports}
          flights={filteredFlights}
          searching={searching}
          filters={filters}
          onFilters={setFilters}
          priceBounds={priceBounds}
          onSelect={selectFlight}
          lastSearch={lastSearch}
          onBackHome={() => setView('home')}
        />
      )}

      {view === 'seats' && selectedFlight && (
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <SeatMap
            flight={selectedFlight}
            airports={airports}
            onBack={() => setView('results')}
            onConfirmed={(res) => { setConfirmation(res); setView('results'); }}
          />
        </div>
      )}

      {confirmation && (
        <ConfirmationModal result={confirmation} onClose={() => setConfirmation(null)} />
      )}

      <Footer />
    </div>
  );
}

function HomeView({ airports, onSearch, searching }: { airports: Airport[]; onSearch: (p: SearchParams) => void; searching: boolean }) {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 30%, rgba(201,138,31,0.4) 0, transparent 40%), radial-gradient(circle at 80% 70%, rgba(51,102,255,0.4) 0, transparent 40%)' }} />
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
          <div className="mb-8 max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-gold-300 ring-1 ring-white/20">
              <Sparkles className="h-3 w-3" /> Fly with confidence · 200+ destinations
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-tight text-white sm:text-6xl">
              The world is yours<br />to <span className="text-gold-400">discover</span>.
            </h1>
            <p className="mt-4 max-w-lg text-lg text-brand-100">
              Sudland Tour and Airways Services connects you to the skies with seamless booking, premium cabins, and a fleet built for comfort.
            </p>
          </div>
        </div>
        {/* Search panel overlapping hero */}
        <div className="relative mx-auto -mb-12 max-w-6xl px-4 sm:px-6">
          <SearchPanel airports={airports} onSearch={onSearch} loading={searching} />
        </div>
      </section>

      {/* Trust strip */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { icon: ShieldCheck, title: 'Secure booking', desc: 'Concurrency-safe seat locks' },
            { icon: Globe2, title: '200+ destinations', desc: 'Across 6 continents' },
            { icon: Headset, title: '24/7 support', desc: 'Always here to help' },
            { icon: Plane, title: 'Modern fleet', desc: 'Boeing & Airbus' },
          ].map((f) => (
            <div key={f.title} className="card flex items-start gap-3 p-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-brand-950">{f.title}</div>
                <div className="text-xs text-slate-500">{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular routes */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-brand-950">Popular routes</h2>
            <p className="text-sm text-slate-500">Hand-picked fares from the Sudland network</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { from: 'New York', to: 'London', code: 'JFK → LHR', price: 320, img: 'https://images.pexels.com/photos/672532/pexels-photo-672532.jpeg?auto=compress&cs=tinysrgb&w=800' },
            { from: 'Dubai', to: 'Singapore', code: 'DXB → SIN', price: 980, img: 'https://images.pexels.com/photos/327786/pexels-photo-327786.jpeg?auto=compress&cs=tinysrgb&w=800' },
            { from: 'Hong Kong', to: 'Tokyo', code: 'HKG → NRT', price: 760, img: 'https://images.pexels.com/photos/2506924/pexels-photo-2506924.jpeg?auto=compress&cs=tinysrgb&w=800' },
            { from: 'Paris', to: 'Frankfurt', code: 'CDG → FRA', price: 210, img: 'https://images.pexels.com/photos/2363/france-landmark-lights-night.jpg?auto=compress&cs=tinysrgb&w=800' },
            { from: 'Los Angeles', to: 'New York', code: 'LAX → JFK', price: 240, img: 'https://images.pexels.com/photos/2086361/pexels-photo-2086361.jpeg?auto=compress&cs=tinysrgb&w=800' },
            { from: 'Singapore', to: 'Sydney', code: 'SIN → SYD', price: 890, img: 'https://images.pexels.com/photos/995764/pexels-photo-995764.jpeg?auto=compress&cs=tinysrgb&w=800' },
          ].map((r) => (
            <div key={r.code} className="group card overflow-hidden transition hover:-translate-y-1 hover:shadow-glow">
              <div className="relative h-40 overflow-hidden">
                <img src={r.img} alt={`${r.from} to ${r.to}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-brand-950/70 to-transparent" />
                <div className="absolute bottom-3 left-3 text-white">
                  <div className="font-display text-lg font-bold">{r.from} → {r.to}</div>
                  <div className="text-xs text-brand-100">{r.code}</div>
                </div>
              </div>
              <div className="flex items-center justify-between p-4">
                <div>
                  <div className="text-xs text-slate-500">from</div>
                  <div className="font-display text-xl font-extrabold text-brand-900">${r.price}</div>
                </div>
                <button onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="btn-gold px-4 py-2 text-xs">
                  Book now <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function ResultsView({
  airports, flights, searching, filters, onFilters, priceBounds, onSelect, lastSearch, onBackHome,
}: {
  airports: Airport[];
  flights: Flight[];
  searching: boolean;
  filters: FilterState;
  onFilters: (f: FilterState) => void;
  priceBounds: { min: number; max: number };
  onSelect: (f: Flight) => void;
  lastSearch: SearchParams | null;
  onBackHome: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Search summary bar */}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3 text-sm">
          <button onClick={onBackHome} className="font-semibold text-brand-700 hover:text-brand-900">← Modify search</button>
          {lastSearch && (
            <span className="text-slate-500">
              <span className="font-bold text-slate-800">{lastSearch.origin}</span> → <span className="font-bold text-slate-800">{lastSearch.destination}</span>
              {lastSearch.departDate && <span> · {new Date(lastSearch.departDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
              <span> · {lastSearch.passengers} {lastSearch.passengers > 1 ? 'passengers' : 'passenger'}</span>
            </span>
          )}
        </div>
        <span className="chip bg-brand-50 text-brand-700">{flights.length} flights found</span>
      </div>

      {searching ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
          <p className="mt-3 text-sm">Searching available flights…</p>
        </div>
      ) : flights.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-20 text-center">
          <Plane className="h-12 w-12 text-slate-300" />
          <h3 className="mt-4 font-display text-lg font-bold text-slate-700">No flights found</h3>
          <p className="mt-1 text-sm text-slate-500">Try adjusting your search dates or route.</p>
          <button onClick={onBackHome} className="btn-primary mt-4">New search</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <FilterSidebar filters={filters} onChange={onFilters} priceBounds={priceBounds} resultCount={flights.length} />
          </div>
          <div className="space-y-4 lg:col-span-9">
            {flights.map((f) => (
              <FlightCard key={f.id} flight={f} airports={airports} onSelect={onSelect} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <Logo />
            <p className="mt-3 text-sm text-slate-500">Your gateway to the skies. Premium flights, fair fares.</p>
          </div>
          {[
            { title: 'Company', links: ['About us', 'Careers', 'Press', 'Sustainability'] },
            { title: 'Support', links: ['Help center', 'Contact', 'Refunds', 'Special assistance'] },
            { title: 'Legal', links: ['Terms', 'Privacy', 'Cookies', 'Conditions of carriage'] },
          ].map((col) => (
            <div key={col.title}>
              <h4 className="mb-3 font-display text-sm font-bold text-brand-950">{col.title}</h4>
              <ul className="space-y-2 text-sm text-slate-500">
                {col.links.map((l) => <li key={l}><a href="#/" className="hover:text-brand-700">{l}</a></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Sudland Tour and Airways Services. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
