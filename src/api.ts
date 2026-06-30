import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const FUNCTION_BASE = `${supabaseUrl}/functions/v1/sudland-api`;

const headers = () => ({
  Authorization: `Bearer ${supabaseAnonKey}`,
  'Content-Type': 'application/json',
  apikey: supabaseAnonKey,
});

async function callApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${FUNCTION_BASE}${path}`, {
    ...init,
    headers: { ...headers(), ...(init?.headers ?? {}) },
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // non-json response
  }
  if (!res.ok) {
    const message =
      (body && typeof body === 'object' && 'error' in body && typeof (body as any).error === 'string')
        ? (body as any).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export const api = {
  getAirports: () => callApi<{ airports: import('./types').Airport[] }>('/airports'),

  searchFlights: (params: {
    origin?: string;
    destination?: string;
    date?: string;
    minPrice?: number;
    maxPrice?: number;
    class?: 'economy' | 'business';
  }) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    return callApi<{ flights: import('./types').Flight[] }>(`/flights?${q.toString()}`);
  },

  getFlightSeats: (flightId: string) =>
    callApi<import('./types').FlightWithSeats>(`/flights/${flightId}/seats`),

  lockSeat: (payload: { seatId: string; passengerEmail: string; passengerName?: string }) =>
    callApi<import('./types').LockResponse>('/bookings/lock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  confirmBooking: (payload: {
    seatId: string;
    passengerEmail: string;
    passengerName: string;
    paymentToken: string;
  }) =>
    callApi<import('./types').ConfirmResponse>('/bookings/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin
  adminGetFlights: () => callApi<{ flights: import('./types').Flight[] }>('/admin/flights'),
  adminCreateFlight: (payload: Record<string, unknown>) =>
    callApi<{ flight: { id: string; flight_number: string }; seatsCreated: number }>('/admin/flights', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateFlight: (id: string, payload: Record<string, unknown>) =>
    callApi<{ flight: { id: string; flight_number: string; status: string } }>(`/admin/flights/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminGetBookings: () => callApi<{ bookings: import('./types').Booking[] }>('/admin/bookings'),
  adminGetAircraft: () => callApi<{ aircraft: import('./types').Aircraft[] }>('/admin/aircraft'),
};
