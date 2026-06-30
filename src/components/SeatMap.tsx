import { useEffect, useMemo, useState } from 'react';
import { Armchair, Lock, CheckCircle2, Clock, X, CreditCard, Sparkles, ArrowLeft } from 'lucide-react';
import type { Flight, Airport, Seat, LockResponse, ConfirmResponse } from '../types';
import { api } from '../api';
import { formatTime, formatDate, flightDuration, cityLabel, classLabel, classNames } from '../utils';
import { Logo } from './Logo';

interface Props {
  flight: Flight;
  airports: Airport[];
  onBack: () => void;
  onConfirmed: (res: ConfirmResponse) => void;
}

const LOCK_MINUTES = 15;

export function SeatMap({ flight, airports, onBack, onConfirmed }: Props) {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSeat, setSelectedSeat] = useState<Seat | null>(null);
  const [lock, setLock] = useState<LockResponse | null>(null);
  const [lockError, setLockError] = useState<string | null>(null);
  const [, setLocking] = useState(false);
  const [remaining, setRemaining] = useState<number>(LOCK_MINUTES * 60);
  const [passengerName, setPassengerName] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Load seats
  useEffect(() => {
    let active = true;
    setLoading(true);
    api.getFlightSeats(flight.id).then((data) => {
      if (!active) return;
      setSeats(data.seats);
    }).catch((e) => {
      if (active) setLockError(e.message);
    }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [flight.id]);

  // Countdown timer
  useEffect(() => {
    if (!lock) return;
    const tick = () => {
      const ms = new Date(lock.expiresAt).getTime() - Date.now();
      setRemaining(Math.max(0, Math.floor(ms / 1000)));
      if (ms <= 0) {
        setLock(null);
        setSelectedSeat(null);
        setLockError('Your seat reservation has expired. Please select your seat again.');
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lock]);

  const rows = useMemo(() => {
    const map = new Map<number, Seat[]>();
    seats.forEach((s) => {
      if (!map.has(s.row_number)) map.set(s.row_number, []);
      map.get(s.row_number)!.push(s);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [seats]);

  const selectSeat = async (seat: Seat) => {
    if (seat.status === 'booked') return;
    setLockError(null);
    setConfirmError(null);
    setSelectedSeat(seat);
    setLocking(true);
    try {
      const res = await api.lockSeat({
        seatId: seat.id,
        passengerEmail: passengerEmail || 'guest@sudland.example',
        passengerName: passengerName || undefined,
      });
      setLock(res);
      setRemaining(Math.max(0, Math.floor((new Date(res.expiresAt).getTime() - Date.now()) / 1000)));
      // Update local seat status
      setSeats((prev) => prev.map((s) => (s.id === seat.id ? { ...s, status: 'locked', locked_at: res.lockedAt } : s)));
    } catch (e: any) {
      setLockError(e.message);
      setSelectedSeat(null);
      setLock(null);
      // Refresh seats to reflect any changes
      try {
        const data = await api.getFlightSeats(flight.id);
        setSeats(data.seats);
      } catch { /* ignore */ }
    } finally {
      setLocking(false);
    }
  };

  const confirm = async () => {
    if (!lock || !selectedSeat) return;
    if (!passengerName.trim() || !passengerEmail.trim()) {
      setConfirmError('Please enter passenger name and email.');
      return;
    }
    setConfirming(true);
    setConfirmError(null);
    try {
      const res = await api.confirmBooking({
        seatId: selectedSeat.id,
        passengerEmail: passengerEmail.trim(),
        passengerName: passengerName.trim(),
        paymentToken: 'demo-payment-token',
      });
      // Update local seat to booked
      setSeats((prev) => prev.map((s) => (s.id === selectedSeat.id ? { ...s, status: 'booked' } : s)));
      onConfirmed(res);
    } catch (e: any) {
      setConfirmError(e.message);
      // Refresh seats if lock expired
      try {
        const data = await api.getFlightSeats(flight.id);
        setSeats(data.seats);
      } catch { /* ignore */ }
    } finally {
      setConfirming(false);
    }
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const lowTime = remaining <= 60;

  const basePrice = selectedSeat?.class === 'business'
    ? flight.base_price * flight.business_multiplier
    : flight.base_price;
  const extraPrice = selectedSeat?.extra_price ?? 0;
  const total = (lock?.price.total ?? (basePrice + extraPrice));

  return (
    <div className="animate-fade-in">
      {/* Header bar */}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="font-display text-lg font-bold text-brand-950">{flight.flight_number}</div>
            <div className="text-sm text-slate-500">
              {cityLabel(flight.origin, airports)} → {cityLabel(flight.destination, airports)} · {formatDate(flight.departure_time)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="text-right">
            <div className="font-bold text-slate-900">{formatTime(flight.departure_time)} → {formatTime(flight.arrival_time)}</div>
            <div className="text-xs text-slate-500">{flightDuration(flight.departure_time, flight.arrival_time)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Seat map */}
        <div className="lg:col-span-2">
          <div className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-brand-950">Select your seat</h3>
              <Logo showText={false} />
            </div>

            {/* Legend */}
            <div className="mb-5 flex flex-wrap gap-3 text-xs">
              <Legend color="bg-sky-200 border-sky-400" label="Available" />
              <Legend color="bg-gold-300 border-gold-500" label="Extra legroom" />
              <Legend color="bg-emerald-400 border-emerald-600" label="Selected" />
              <Legend color="bg-slate-300 border-slate-400" label="Occupied" />
            </div>

            {loading ? (
              <div className="py-20 text-center text-slate-400">Loading cabin layout…</div>
            ) : (
              <div className="mx-auto max-w-md">
                {/* Nose of plane */}
                <div className="mx-auto mb-2 h-10 w-3/4 rounded-t-full bg-gradient-to-b from-brand-100 to-brand-50" />
                <div className="rounded-2xl border-2 border-brand-100 bg-slate-50 p-3 sm:p-4">
                  <div className="mx-auto mb-3 w-fit rounded-full bg-brand-900 px-4 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                    Cockpit
                  </div>
                  <div className="space-y-1.5">
                    {rows.map(([rowNum, rowSeats]) => {
                      const sorted = [...rowSeats].sort((a, b) => a.seat_number.localeCompare(b.seat_number));
                      const isBusiness = sorted[0]?.class === 'business';
                      return (
                        <div key={rowNum} className="flex items-center gap-1">
                          <div className="w-6 text-right text-[10px] font-bold text-slate-400">{rowNum}</div>
                          <div className="flex flex-1 items-center justify-center gap-1">
                            {/* A B C */}
                            {sorted.slice(0, 3).map((seat) => (
                              <SeatButton key={seat.id} seat={seat} selected={selectedSeat?.id === seat.id} onClick={() => selectSeat(seat)} />
                            ))}
                            {/* Aisle */}
                            <div className="mx-1 w-4 text-center text-[9px] text-slate-300">·</div>
                            {/* D E F */}
                            {sorted.slice(3, 6).map((seat) => (
                              <SeatButton key={seat.id} seat={seat} selected={selectedSeat?.id === seat.id} onClick={() => selectSeat(seat)} />
                            ))}
                          </div>
                          <div className="w-6 text-[10px] font-bold text-slate-400">{isBusiness ? 'B' : ''}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="mx-auto mt-2 h-6 w-3/4 rounded-b-full bg-gradient-to-t from-brand-100 to-brand-50" />
              </div>
            )}

            {lockError && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {lockError}
              </div>
            )}
          </div>
        </div>

        {/* Summary sidebar */}
        <div>
          <div className="card sticky top-4 p-5">
            <h3 className="mb-4 font-display text-lg font-bold text-brand-950">Booking summary</h3>

            {/* Selected seat */}
            <div className="mb-4 rounded-xl bg-slate-50 p-4">
              {selectedSeat ? (
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Selected seat</div>
                    <div className="font-display text-2xl font-extrabold text-brand-900">{selectedSeat.seat_number}</div>
                    <div className="text-xs text-slate-500">
                      {classLabel(selectedSeat.class)} {selectedSeat.is_extra_legroom && '· Extra legroom'}
                    </div>
                  </div>
                  <Armchair className="h-10 w-10 text-emerald-500" />
                </div>
              ) : (
                <div className="flex items-center gap-3 text-slate-400">
                  <Armchair className="h-8 w-8" />
                  <span className="text-sm">No seat selected</span>
                </div>
              )}
            </div>

            {/* Price breakdown */}
            <div className="space-y-2 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Base fare ({selectedSeat ? classLabel(selectedSeat.class) : 'Economy'})</span>
                <span className="font-semibold text-slate-700">${basePrice.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Extra legroom</span>
                <span className="font-semibold text-slate-700">${extraPrice.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Taxes & fees</span>
                <span className="font-semibold text-emerald-600">Included</span>
              </div>
            </div>
            <div className="flex items-baseline justify-between py-4">
              <span className="font-display text-base font-bold text-brand-950">Total</span>
              <span className="font-display text-2xl font-extrabold text-brand-900">${total.toFixed(2)}</span>
            </div>

            {/* Passenger details */}
            <div className="space-y-3">
              <div>
                <label className="label">Passenger name</label>
                <input
                  type="text"
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder="Jane Doe"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={passengerEmail}
                  onChange={(e) => setPassengerEmail(e.target.value)}
                  placeholder="jane@example.com"
                  className="input"
                />
              </div>
            </div>

            {confirmError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {confirmError}
              </div>
            )}

            <button
              onClick={confirm}
              disabled={!lock || confirming || !passengerName.trim() || !passengerEmail.trim()}
              className="mt-4 w-full btn-gold py-3"
            >
              <CreditCard className="h-4 w-4" />
              {confirming ? 'Confirming…' : 'Confirm & Pay'}
            </button>
            <p className="mt-2 text-center text-xs text-slate-400">
              <Lock className="mr-1 inline h-3 w-3" /> Demo payment — no real charge
            </p>
          </div>
        </div>
      </div>

      {/* Sticky bottom countdown */}
      {lock && (
        <div className={classNames(
          'fixed bottom-0 left-0 right-0 z-40 border-t shadow-card transition',
          lowTime ? 'border-red-300 bg-red-50' : 'border-brand-200 bg-brand-50',
        )}>
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className={classNames(
                'grid h-10 w-10 place-items-center rounded-full',
                lowTime ? 'bg-red-500 text-white animate-pulse-soft' : 'bg-brand-600 text-white',
              )}>
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Seat reservation expires in</div>
                <div className={classNames('font-display text-2xl font-extrabold tabular-nums', lowTime ? 'text-red-600' : 'text-brand-900')}>
                  {mm}:{ss}
                </div>
              </div>
            </div>
            <div className="hidden items-center gap-2 text-sm text-slate-600 sm:flex">
              <Sparkles className="h-4 w-4 text-gold-500" />
              Seat {selectedSeat?.seat_number} held for you
            </div>
            <button
              onClick={() => { setLock(null); setSelectedSeat(null); }}
              className="btn-ghost px-3 py-2 text-xs"
            >
              <X className="h-3 w-3" /> Release
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={classNames('h-4 w-4 rounded-md border-2', color)} />
      <span className="font-medium text-slate-600">{label}</span>
    </div>
  );
}

function SeatButton({ seat, selected, onClick }: { seat: Seat; selected: boolean; onClick: () => void }) {
  const occupied = seat.status === 'booked';
  const isExtra = seat.is_extra_legroom;

  const cls = occupied
    ? 'bg-slate-300 border-slate-400 text-slate-400 cursor-not-allowed'
    : selected
      ? 'bg-emerald-400 border-emerald-600 text-white shadow-glow scale-105'
      : isExtra
        ? 'bg-gold-200 border-gold-400 text-gold-800 hover:bg-gold-300'
        : 'bg-sky-100 border-sky-300 text-sky-700 hover:bg-sky-200';

  return (
    <button
      onClick={onClick}
      disabled={occupied}
      title={`${seat.seat_number} · ${classLabel(seat.class)}${isExtra ? ' · Extra legroom' : ''}${occupied ? ' · Occupied' : ''}`}
      className={classNames(
        'grid h-8 w-8 place-items-center rounded-md border-2 text-[10px] font-bold transition-all duration-150',
        cls,
      )}
    >
      {occupied ? <X className="h-3 w-3" /> : selected ? <CheckCircle2 className="h-4 w-4" /> : seat.seat_number.slice(-1)}
    </button>
  );
}
