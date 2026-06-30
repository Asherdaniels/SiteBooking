import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const LOCK_DURATION_MINUTES = 15;
const PNR_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generatePnr(): string {
  let pnr = "";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    pnr += PNR_CHARS[bytes[i] % PNR_CHARS.length];
  }
  return pnr;
}

function errorResponse(message: string, status: number, details?: unknown): Response {
  return json({ error: message, details }, status);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/sudland-api/, "").replace(/^\/+/, "");

    // Reap any stale seat locks before every operation (defensive; the DB
    // trigger also does this on seat updates, but this covers reads too).
    await supabase.rpc("expire_seat_locks");

    // -----------------------------------------------------------------
    // GET /flights — search & filter flights
    // -----------------------------------------------------------------
    if (path === "flights" && req.method === "GET") {
      const origin = url.searchParams.get("origin");
      const destination = url.searchParams.get("destination");
      const date = url.searchParams.get("date"); // YYYY-MM-DD
      const minPrice = url.searchParams.get("minPrice");
      const maxPrice = url.searchParams.get("maxPrice");
      const cabinClass = url.searchParams.get("class"); // economy | business

      let query = supabase
        .from("flights")
        .select(`
          id, flight_number, origin, destination, departure_time, arrival_time,
          base_price, business_multiplier, status,
          aircraft:aircraft ( id, model, code, total_seats, rows, layout ),
          origin_airport:airports!flights_origin_fkey ( code, name, city, country ),
          destination_airport:airports!flights_destination_fkey ( code, name, city, country )
        `);

      if (origin) query = query.eq("origin", origin.toUpperCase());
      if (destination) query = query.eq("destination", destination.toUpperCase());

      if (date) {
        // Filter by calendar day in the departure timezone (UTC compare).
        const start = new Date(`${date}T00:00:00Z`);
        const end = new Date(`${date}T23:59:59Z`);
        query = query.gte("departure_time", start.toISOString()).lte("departure_time", end.toISOString());
      }

      if (minPrice) query = query.gte("base_price", Number(minPrice));
      if (maxPrice) query = query.lte("base_price", Number(maxPrice));

      // Exclude cancelled flights from passenger search results.
      query = query.neq("status", "cancelled");

      const { data, error } = await query.order("departure_time", { ascending: true });

      if (error) return errorResponse("Failed to fetch flights", 500, error.message);

      // Compute effective price per flight based on requested cabin class.
      const flights = (data ?? []).map((f: any) => {
        const effectivePrice =
          cabinClass === "business"
            ? Number(f.base_price) * Number(f.business_multiplier)
            : Number(f.base_price);
        return { ...f, effective_price: Number(effectivePrice.toFixed(2)) };
      });

      return json({ flights });
    }

    // -----------------------------------------------------------------
    // GET /flights/:id/seats — seat map for a flight
    // -----------------------------------------------------------------
    const seatMapMatch = path.match(/^flights\/([^/]+)\/seats$/);
    if (seatMapMatch && req.method === "GET") {
      const flightId = seatMapMatch[1];
      const { data: flight, error: fErr } = await supabase
        .from("flights")
        .select(`
          id, flight_number, origin, destination, departure_time, arrival_time,
          base_price, business_multiplier, status,
          aircraft:aircraft ( id, model, code, total_seats, rows, layout )
        `)
        .eq("id", flightId)
        .maybeSingle();

      if (fErr) return errorResponse("Failed to fetch flight", 500, fErr.message);
      if (!flight) return errorResponse("Flight not found", 404);

      const { data: seats, error: sErr } = await supabase
        .from("seats")
        .select("id, seat_number, row_number, class, is_extra_legroom, status, locked_at, extra_price")
        .eq("flight_id", flightId)
        .order("row_number", { ascending: true })
        .order("seat_number", { ascending: true });

      if (sErr) return errorResponse("Failed to fetch seats", 500, sErr.message);

      return json({ flight, seats: seats ?? [] });
    }

    // -----------------------------------------------------------------
    // POST /bookings/lock — concurrency-safe seat lock (15 min)
    // -----------------------------------------------------------------
    if (path === "bookings/lock" && req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body) return errorResponse("Invalid JSON body", 400);

      const { seatId, passengerEmail, passengerName } = body as {
        seatId?: string;
        passengerEmail?: string;
        passengerName?: string;
      };

      if (!seatId) return errorResponse("seatId is required", 400);
      if (!passengerEmail) return errorResponse("passengerEmail is required", 400);

      // Resolve or create the passenger user row.
      let userId: string;
      const { data: existingUser } = await supabase
        .from("users")
        .select("id")
        .eq("email", passengerEmail)
        .maybeSingle();

      if (existingUser) {
        userId = existingUser.id;
      } else {
        const { data: newUser, error: uErr } = await supabase
          .from("users")
          .insert({ email: passengerEmail, full_name: passengerName ?? null, role: "passenger" })
          .select("id")
          .single();
        if (uErr) return errorResponse("Failed to create passenger record", 500, uErr.message);
        userId = newUser.id;
      }

      // Fetch the seat with its flight for price computation.
      const { data: seat, error: seatErr } = await supabase
        .from("seats")
        .select(`
          id, status, class, is_extra_legroom, extra_price, locked_at, locked_by,
          flight:flights ( id, base_price, business_multiplier )
        `)
        .eq("id", seatId)
        .maybeSingle();

      if (seatErr) return errorResponse("Failed to fetch seat", 500, seatErr.message);
      if (!seat) return errorResponse("Seat not found", 404);

      // If already booked, cannot lock.
      if (seat.status === "booked") {
        return errorResponse("This seat has already been booked.", 409);
      }

      // If locked by someone else and still within the 15-minute window, deny.
      if (seat.status === "locked" && seat.locked_at) {
        const expiresAt = new Date(seat.locked_at).getTime() + LOCK_DURATION_MINUTES * 60 * 1000;
        if (Date.now() < expiresAt && seat.locked_by !== userId) {
          return errorResponse(
            "This seat is currently reserved by another passenger. Please choose another seat.",
            409,
          );
        }
        // Lock expired or owned by same user — fall through to (re)lock.
      }

      // Atomically lock the seat only if it is currently available OR its lock
      // has expired. This is the concurrency-safe guard against double-booking:
      // the UPDATE is conditional, so two simultaneous requests cannot both
      // succeed.
      const nowIso = new Date().toISOString();
      const { data: updated, error: lockErr } = await supabase
        .from("seats")
        .update({
          status: "locked",
          locked_at: nowIso,
          locked_by: userId,
        })
        .eq("id", seatId)
        .or(`status.eq.available,locked_at.lt.${new Date(Date.now() - LOCK_DURATION_MINUTES * 60 * 1000).toISOString()}`)
        .select("id, seat_number, status, locked_at, class, is_extra_legroom, extra_price")
        .maybeSingle();

      if (lockErr) return errorResponse("Failed to lock seat", 500, lockErr.message);
      if (!updated) {
        return errorResponse(
          "This seat was just reserved by another passenger. Please choose another seat.",
          409,
        );
      }

      const flight: any = seat.flight;
      const base = Number(flight.base_price);
      const mult = Number(flight.business_multiplier);
      const classPrice = updated.class === "business" ? base * mult : base;
      const total = classPrice + Number(updated.extra_price);

      return json({
        lockId: updated.id,
        seat: updated,
        lockedAt: updated.locked_at,
        expiresAt: new Date(new Date(updated.locked_at).getTime() + LOCK_DURATION_MINUTES * 60 * 1000).toISOString(),
        lockDurationMinutes: LOCK_DURATION_MINUTES,
        price: {
          base: Number(classPrice.toFixed(2)),
          extraLegroom: Number(Number(updated.extra_price).toFixed(2)),
          total: Number(total.toFixed(2)),
        },
      });
    }

    // -----------------------------------------------------------------
    // POST /bookings/confirm — validate payment, confirm booking, PNR
    // -----------------------------------------------------------------
    if (path === "bookings/confirm" && req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body) return errorResponse("Invalid JSON body", 400);

      const { seatId, passengerEmail, passengerName, paymentToken } = body as {
        seatId?: string;
        passengerEmail?: string;
        passengerName?: string;
        paymentToken?: string;
      };

      if (!seatId) return errorResponse("seatId is required", 400);
      if (!passengerEmail) return errorResponse("passengerEmail is required", 400);
      if (!passengerName) return errorResponse("passengerName is required", 400);

      // In a real system we would call the payment gateway here. For this
      // demo we treat a non-empty paymentToken as a successful payment.
      if (!paymentToken) {
        return errorResponse("Payment failed: missing payment token.", 402);
      }

      // Fetch the seat + flight, reaping stale locks first (already done at
      // the top of the handler).
      const { data: seat, error: seatErr } = await supabase
        .from("seats")
        .select(`
          id, seat_number, row_number, class, is_extra_legroom, extra_price,
          status, locked_at, locked_by,
          flight:flights ( id, base_price, business_multiplier, flight_number, origin, destination )
        `)
        .eq("id", seatId)
        .maybeSingle();

      if (seatErr) return errorResponse("Failed to fetch seat", 500, seatErr.message);
      if (!seat) return errorResponse("Seat not found", 404);

      // Validate the lock is still active and not expired.
      if (seat.status !== "locked") {
        return errorResponse(
          "This seat is not currently locked. Please select and lock the seat again before confirming.",
          409,
        );
      }

      if (seat.locked_at) {
        const expiresAt = new Date(seat.locked_at).getTime() + LOCK_DURATION_MINUTES * 60 * 1000;
        if (Date.now() >= expiresAt) {
          return errorResponse(
            "Your 15-minute seat reservation has expired. Please select your seat again.",
            410,
          );
        }
      }

      // Resolve passenger user.
      let userId: string | null = seat.locked_by;
      if (!userId) {
        const { data: existingUser } = await supabase
          .from("users")
          .select("id")
          .eq("email", passengerEmail)
          .maybeSingle();
        if (existingUser) userId = existingUser.id;
      }
      if (!userId) {
        const { data: newUser } = await supabase
          .from("users")
          .insert({ email: passengerEmail, full_name: passengerName, role: "passenger" })
          .select("id")
          .single();
        userId = newUser?.id ?? null;
      }

      const flight: any = seat.flight;
      const base = Number(flight.base_price);
      const mult = Number(flight.business_multiplier);
      const classPrice = seat.class === "business" ? base * mult : base;
      const total = classPrice + Number(seat.extra_price);

      // Generate a unique PNR (retry on collision).
      let pnr = generatePnr();
      let attempts = 0;
      while (attempts < 5) {
        const { data: dup } = await supabase.from("bookings").select("pnr").eq("pnr", pnr).maybeSingle();
        if (!dup) break;
        pnr = generatePnr();
        attempts += 1;
      }

      // Atomically flip the seat to 'booked' only if it is still 'locked'.
      // This prevents a race where the lock expired between our check and
      // the update.
      const { data: bookedSeat, error: flipErr } = await supabase
        .from("seats")
        .update({ status: "booked", locked_at: null, locked_by: null })
        .eq("id", seatId)
        .eq("status", "locked")
        .select("id, seat_number, class")
        .maybeSingle();

      if (flipErr) return errorResponse("Failed to confirm seat", 500, flipErr.message);
      if (!bookedSeat) {
        return errorResponse(
          "This seat could not be confirmed — it is no longer reserved. Please start again.",
          409,
        );
      }

      // Create the booking record.
      const { data: booking, error: bErr } = await supabase
        .from("bookings")
        .insert({
          pnr,
          user_id: userId,
          flight_id: flight.id,
          seat_id: seatId,
          passenger_name: passengerName,
          passenger_email: passengerEmail,
          seat_number: seat.seat_number,
          seat_class: seat.class,
          total_amount: Number(total.toFixed(2)),
          payment_status: "paid",
        })
        .select("id, pnr, total_amount, payment_status, created_at")
        .single();

      if (bErr) {
        // Roll back the seat flip so the seat becomes available again.
        await supabase.from("seats").update({ status: "available" }).eq("id", seatId);
        return errorResponse("Failed to create booking", 500, bErr.message);
      }

      return json({
        booking,
        flight: {
          id: flight.id,
          flight_number: flight.flight_number,
          origin: flight.origin,
          destination: flight.destination,
        },
        seat: { seat_number: seat.seat_number, class: seat.class },
        pnr,
        totalAmount: Number(total.toFixed(2)),
        paymentStatus: "paid",
      });
    }

    // -----------------------------------------------------------------
    // POST /admin/flights — create a new flight (admin)
    // -----------------------------------------------------------------
    if (path === "admin/flights" && req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body) return errorResponse("Invalid JSON body", 400);
      const {
        flightNumber, aircraftId, origin, destination,
        departureTime, arrivalTime, basePrice, businessMultiplier,
      } = body as Record<string, unknown>;

      if (!flightNumber || !aircraftId || !origin || !destination || !departureTime || !arrivalTime || !basePrice) {
        return errorResponse("Missing required flight fields", 400);
      }

      const { data, error } = await supabase
        .from("flights")
        .insert({
          flight_number: flightNumber,
          aircraft_id: aircraftId,
          origin: String(origin).toUpperCase(),
          destination: String(destination).toUpperCase(),
          departure_time: departureTime,
          arrival_time: arrivalTime,
          base_price: Number(basePrice),
          business_multiplier: businessMultiplier ? Number(businessMultiplier) : 1.75,
          status: "on_time",
        })
        .select("id, flight_number")
        .single();

      if (error) return errorResponse("Failed to create flight", 500, error.message);

      // Generate seats for the new flight.
      const { data: ac } = await supabase
        .from("aircraft")
        .select("rows")
        .eq("id", aircraftId)
        .maybeSingle();
      const totalRows = ac?.rows ?? 30;
      const seatRows: Record<string, any>[] = [];
      for (let r = 1; r <= totalRows; r++) {
        for (const col of ["A", "B", "C", "D", "E", "F"]) {
          const isBusiness = r <= 3;
          const isExtra = r <= 2 || r === 10;
          seatRows.push({
            flight_id: data.id,
            seat_number: `${r}${col}`,
            row_number: r,
            class: isBusiness ? "business" : "economy",
            is_extra_legroom: isExtra,
            status: "available",
            extra_price: isBusiness ? (r <= 2 ? 45 : 0) : r === 10 ? 25 : 0,
          });
        }
      }
      await supabase.from("seats").insert(seatRows);

      return json({ flight: data, seatsCreated: seatRows.length });
    }

    // -----------------------------------------------------------------
    // PUT /admin/flights/:id — update flight (status / schedule / price)
    // -----------------------------------------------------------------
    const adminFlightMatch = path.match(/^admin\/flights\/([^/]+)$/);
    if (adminFlightMatch && req.method === "PUT") {
      const flightId = adminFlightMatch[1];
      const body = await req.json().catch(() => null);
      if (!body) return errorResponse("Invalid JSON body", 400);

      const updates: Record<string, unknown> = {};
      const allowed = ["flight_number", "aircraft_id", "origin", "destination", "departure_time", "arrival_time", "base_price", "business_multiplier", "status"];
      for (const key of allowed) {
        if (body[key] !== undefined) updates[key] = body[key];
      }
      if (Object.keys(updates).length === 0) return errorResponse("No valid fields to update", 400);

      const { data, error } = await supabase
        .from("flights")
        .update(updates)
        .eq("id", flightId)
        .select("id, flight_number, status")
        .maybeSingle();

      if (error) return errorResponse("Failed to update flight", 500, error.message);
      if (!data) return errorResponse("Flight not found", 404);
      return json({ flight: data });
    }

    // -----------------------------------------------------------------
    // GET /admin/flights — all flights incl. cancelled (admin dashboard)
    // -----------------------------------------------------------------
    if (path === "admin/flights" && req.method === "GET") {
      const { data, error } = await supabase
        .from("flights")
        .select(`
          id, flight_number, origin, destination, departure_time, arrival_time,
          base_price, business_multiplier, status,
          aircraft:aircraft ( id, model, code, total_seats, rows ),
          origin_airport:airports!flights_origin_fkey ( code, name, city ),
          destination_airport:airports!flights_destination_fkey ( code, name, city )
        `)
        .order("departure_time", { ascending: true });

      if (error) return errorResponse("Failed to fetch flights", 500, error.message);

      // Compute capacity utilization per flight.
      const flightsWithCapacity = await Promise.all((data ?? []).map(async (f: any) => {
        const { count: total } = await supabase
          .from("seats").select("*", { count: "exact", head: true }).eq("flight_id", f.id);
        const { count: booked } = await supabase
          .from("seats").select("*", { count: "exact", head: true }).eq("flight_id", f.id).eq("status", "booked");
        const totalSeats = total ?? 0;
        const bookedSeats = booked ?? 0;
        return {
          ...f,
          capacity: { total: totalSeats, booked: bookedSeats, utilization: totalSeats ? Math.round((bookedSeats / totalSeats) * 100) : 0 },
        };
      }));

      return json({ flights: flightsWithCapacity });
    }

    // -----------------------------------------------------------------
    // GET /admin/bookings — booking logs (admin dashboard)
    // -----------------------------------------------------------------
    if (path === "admin/bookings" && req.method === "GET") {
      const { data, error } = await supabase
        .from("bookings")
        .select(`
          id, pnr, passenger_name, passenger_email, seat_number, seat_class,
          total_amount, payment_status, created_at,
          flight:flights ( id, flight_number, origin, destination, departure_time )
        `)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) return errorResponse("Failed to fetch bookings", 500, error.message);
      return json({ bookings: data ?? [] });
    }

    // -----------------------------------------------------------------
    // GET /admin/aircraft — fleet list (admin dashboard)
    // -----------------------------------------------------------------
    if (path === "admin/aircraft" && req.method === "GET") {
      const { data, error } = await supabase
        .from("aircraft")
        .select("id, model, code, total_seats, rows, layout, created_at")
        .order("model", { ascending: true });
      if (error) return errorResponse("Failed to fetch aircraft", 500, error.message);
      return json({ aircraft: data ?? [] });
    }

    // -----------------------------------------------------------------
    // GET /airports — reference list for search dropdowns
    // -----------------------------------------------------------------
    if (path === "airports" && req.method === "GET") {
      const { data, error } = await supabase
        .from("airports")
        .select("code, name, city, country")
        .order("city", { ascending: true });
      if (error) return errorResponse("Failed to fetch airports", 500, error.message);
      return json({ airports: data ?? [] });
    }

    return errorResponse("Not found", 404);
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : "Internal server error", 500);
  }
});
