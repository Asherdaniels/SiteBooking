import { useEffect } from 'react';
import { CheckCircle2, X, Plane, Ticket, Calendar } from 'lucide-react';
import type { ConfirmResponse } from '../types';

interface Props {
  result: ConfirmResponse;
  onClose: () => void;
}

export function ConfirmationModal({ result, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg animate-slide-up">
        <div className="card overflow-hidden">
          {/* Header */}
          <div className="relative bg-gradient-to-br from-brand-700 to-brand-950 p-6 text-center text-white">
            <button onClick={onClose} className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-emerald-400/20 ring-4 ring-emerald-400/30">
              <CheckCircle2 className="h-9 w-9 text-emerald-300" />
            </div>
            <h2 className="font-display text-2xl font-extrabold">Booking Confirmed!</h2>
            <p className="mt-1 text-sm text-brand-200">Your seat is reserved. Save your PNR.</p>
          </div>

          {/* PNR */}
          <div className="border-b border-slate-100 bg-gold-50 px-6 py-5 text-center">
            <div className="text-xs font-semibold uppercase tracking-widest text-gold-700">Confirmation Code (PNR)</div>
            <div className="mt-1 font-display text-4xl font-extrabold tracking-[0.2em] text-brand-950">{result.pnr}</div>
          </div>

          {/* Details */}
          <div className="space-y-4 p-6">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <Plane className="h-5 w-5 text-brand-600" />
              <div>
                <div className="text-xs text-slate-500">Flight</div>
                <div className="font-semibold text-slate-800">{result.flight.flight_number} · {result.flight.origin} → {result.flight.destination}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500"><Ticket className="h-3 w-3" /> Seat</div>
                <div className="font-semibold text-slate-800">{result.seat.seat_number} · {result.seat.class === 'business' ? 'Business' : 'Economy'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500"><Calendar className="h-3 w-3" /> Total paid</div>
                <div className="font-semibold text-slate-800">${result.totalAmount.toFixed(2)}</div>
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 className="mr-1.5 inline h-4 w-4" /> Payment status: <span className="font-bold uppercase">{result.paymentStatus}</span>
            </div>
          </div>

          <div className="flex gap-3 p-6 pt-0">
            <button onClick={onClose} className="btn-ghost flex-1">Close</button>
            <button onClick={() => window.print()} className="btn-primary flex-1">Print ticket</button>
          </div>
        </div>
      </div>
    </div>
  );
}
