export type FlightStatus = 'on_time' | 'delayed' | 'cancelled';
export type SeatClass = 'economy' | 'business';
export type SeatStatus = 'available' | 'locked' | 'booked';
export type PaymentStatus = 'pending' | 'paid' | 'failed';
export type UserRole = 'passenger' | 'airline_admin' | 'system_admin';
export type TripType = 'one-way' | 'round-trip';

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

export interface Aircraft {
  id: string;
  model: string;
  code: string;
  total_seats: number;
  rows: number;
  layout: string;
}

export interface Flight {
  id: string;
  flight_number: string;
  origin: string;
  destination: string;
  departure_time: string;
  arrival_time: string;
  base_price: number;
  business_multiplier: number;
  status: FlightStatus;
  aircraft?: Aircraft | null;
  origin_airport?: Airport | null;
  destination_airport?: Airport | null;
  effective_price?: number;
  capacity?: { total: number; booked: number; utilization: number };
}

export interface Seat {
  id: string;
  seat_number: string;
  row_number: number;
  class: SeatClass;
  is_extra_legroom: boolean;
  status: SeatStatus;
  locked_at: string | null;
  extra_price: number;
}

export interface FlightWithSeats {
  flight: Flight;
  seats: Seat[];
}

export interface LockResponse {
  lockId: string;
  seat: Seat;
  lockedAt: string;
  expiresAt: string;
  lockDurationMinutes: number;
  price: { base: number; extraLegroom: number; total: number };
}

export interface ConfirmResponse {
  booking: {
    id: string;
    pnr: string;
    total_amount: number;
    payment_status: PaymentStatus;
    created_at: string;
  };
  flight: { id: string; flight_number: string; origin: string; destination: string };
  seat: { seat_number: string; class: SeatClass };
  pnr: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
}

export interface Booking {
  id: string;
  pnr: string;
  passenger_name: string;
  passenger_email: string;
  seat_number: string;
  seat_class: SeatClass;
  total_amount: number;
  payment_status: PaymentStatus;
  created_at: string;
  flight?: { id: string; flight_number: string; origin: string; destination: string; departure_time: string } | null;
}
