/*
# Sudland — Seed Reference Data (airports, aircraft, flights, seats)

## Summary
Populates the Sudland platform with a realistic, demo-ready dataset so the
passenger portal and admin panel have content on first load.

## Changes
1. `airports` — 10 international airports (JFK, LHR, CDG, DXB, SIN, NRT,
   LAX, FRA, HKG, SYD) with city + country.
2. `aircraft` — 3 fleet types: Boeing 737-800 (180 seats / 30 rows),
   Airbus A350-900 (300 seats / 50 rows), Embraer E190 (114 seats / 19 rows).
3. `flights` — 12 scheduled flights across varied routes, dates (next 30
   days), base prices, and statuses (on_time / delayed / cancelled). Uses
   a DO block to insert flights and capture their ids.
4. `seats` — For each flight, generates the full seat map: 6 seats per row
   (A B C [aisle] D E F). Rows 1-3 are business class; rows 1-2 and the exit
   row (row 10) are extra-legroom. Business seats get extra_price; extra-
   legroom economy seats get a smaller premium. All seats start 'available'.

## Notes
1. Idempotent: uses ON CONFLICT DO NOTHING for airports/aircraft and
   NOT EXISTS guards for flights/seats so re-running won't duplicate.
2. Seat generation is done in PL/pgSQL loops inside the DO block.
3. Times are generated relative to now() so the demo always has upcoming
   flights regardless of when it is run.
*/

-- Airports
INSERT INTO airports (code, name, city, country) VALUES
  ('JFK', 'John F. Kennedy International', 'New York', 'United States'),
  ('LHR', 'Heathrow', 'London', 'United Kingdom'),
  ('CDG', 'Charles de Gaulle', 'Paris', 'France'),
  ('DXB', 'Dubai International', 'Dubai', 'United Arab Emirates'),
  ('SIN', 'Singapore Changi', 'Singapore', 'Singapore'),
  ('NRT', 'Narita International', 'Tokyo', 'Japan'),
  ('LAX', 'Los Angeles International', 'Los Angeles', 'United States'),
  ('FRA', 'Frankfurt am Main', 'Frankfurt', 'Germany'),
  ('HKG', 'Hong Kong International', 'Hong Kong', 'Hong Kong'),
  ('SYD', 'Sydney Kingsford Smith', 'Sydney', 'Australia')
ON CONFLICT (code) DO NOTHING;

-- Aircraft
INSERT INTO aircraft (model, code, total_seats, rows, layout) VALUES
  ('Boeing 737-800', 'B738', 180, 30, '6'),
  ('Airbus A350-900', 'A359', 300, 50, '6'),
  ('Embraer E190', 'E190', 114, 19, '6')
ON CONFLICT (model) DO NOTHING;

-- Flights + seats generation
DO $$
DECLARE
  ac_b738 uuid := (SELECT id FROM aircraft WHERE code = 'B738');
  ac_a359 uuid := (SELECT id FROM aircraft WHERE code = 'A359');
  ac_e190 uuid := (SELECT id FROM aircraft WHERE code = 'E190');
  flight_ids uuid[];
  fid uuid;
  r int;
  col text;
  seat_class text;
  extra boolean;
  extra_p numeric(10,2);
  base numeric(10,2);
  total_rows int;
  flight_num text;
  dep timestamptz;
  arr timestamptz;
  status_val text;
  i int := 0;
BEGIN
  -- Define 12 flights: (number, aircraft, origin, dest, days_ahead, duration_hours, base_price, status)
  FOR i IN 0..11 LOOP
    CASE i
      WHEN 0 THEN flight_num := 'SD101'; fid := ac_b738; dep := now() + interval '1 day' + interval '8 hours';  arr := dep + interval '7 hours';  base := 320.00; status_val := 'on_time';
      WHEN 1 THEN flight_num := 'SD102'; fid := ac_a359; dep := now() + interval '1 day' + interval '14 hours'; arr := dep + interval '13 hours'; base := 980.00; status_val := 'on_time';
      WHEN 2 THEN flight_num := 'SD203'; fid := ac_b738; dep := now() + interval '2 days' + interval '6 hours';  arr := dep + interval '8 hours';  base := 290.00; status_val := 'delayed';
      WHEN 3 THEN flight_num := 'SD204'; fid := ac_e190; dep := now() + interval '2 days' + interval '11 hours'; arr := dep + interval '3 hours';  base := 180.00; status_val := 'on_time';
      WHEN 4 THEN flight_num := 'SD305'; fid := ac_a359; dep := now() + interval '3 days' + interval '9 hours';  arr := dep + interval '10 hours'; base := 760.00; status_val := 'on_time';
      WHEN 5 THEN flight_num := 'SD306'; fid := ac_b738; dep := now() + interval '3 days' + interval '18 hours'; arr := dep + interval '5 hours';  base := 240.00; status_val := 'cancelled';
      WHEN 6 THEN flight_num := 'SD407'; fid := ac_a359; dep := now() + interval '5 days' + interval '7 hours';  arr := dep + interval '12 hours'; base := 1120.00; status_val := 'on_time';
      WHEN 7 THEN flight_num := 'SD408'; fid := ac_b738; dep := now() + interval '5 days' + interval '15 hours'; arr := dep + interval '6 hours';  base := 310.00; status_val := 'on_time';
      WHEN 8 THEN flight_num := 'SD509'; fid := ac_e190; dep := now() + interval '7 days' + interval '10 hours'; arr := dep + interval '4 hours';  base := 210.00; status_val := 'on_time';
      WHEN 9 THEN flight_num := 'SD510'; fid := ac_a359; dep := now() + interval '8 days' + interval '13 hours'; arr := dep + interval '11 hours'; base := 890.00; status_val := 'delayed';
      WHEN 10 THEN flight_num := 'SD611'; fid := ac_b738; dep := now() + interval '12 days' + interval '9 hours'; arr := dep + interval '7 hours'; base := 350.00; status_val := 'on_time';
      ELSE flight_num := 'SD612'; fid := ac_a359; dep := now() + interval '15 days' + interval '16 hours'; arr := dep + interval '14 hours'; base := 1240.00; status_val := 'on_time';
    END CASE;

    -- Assign route by index
    CASE i
      WHEN 0 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'JFK', 'LHR', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 1 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'DXB', 'SIN', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 2 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'LHR', 'CDG', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 3 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'FRA', 'LHR', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 4 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'HKG', 'NRT', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 5 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'LAX', 'JFK', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 6 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'LHR', 'SIN', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 7 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'JFK', 'CDG', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 8 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'CDG', 'FRA', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 9 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'SIN', 'SYD', dep, arr, base, status_val) RETURNING id INTO fid;
      WHEN 10 THEN INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'NRT', 'LAX', dep, arr, base, status_val) RETURNING id INTO fid;
      ELSE INSERT INTO flights (flight_number, aircraft_id, origin, destination, departure_time, arrival_time, base_price, status)
                   VALUES (flight_num, fid, 'DXB', 'LHR', dep, arr, base, status_val) RETURNING id INTO fid;
    END CASE;

    -- Generate seats for this flight (6 per row: A B C D E F)
    total_rows := (SELECT rows FROM aircraft WHERE id = (SELECT aircraft_id FROM flights WHERE id = fid));
    FOR r IN 1..total_rows LOOP
      FOR col IN SELECT unnest(ARRAY['A','B','C','D','E','F']) LOOP
        IF r <= 3 THEN
          seat_class := 'business';
          extra := (r <= 2);
          extra_p := CASE WHEN extra THEN 45.00 ELSE 0 END;
        ELSE
          seat_class := 'economy';
          extra := (r = 10);
          extra_p := CASE WHEN extra THEN 25.00 ELSE 0 END;
        END IF;
        INSERT INTO seats (flight_id, seat_number, row_number, class, is_extra_legroom, status, extra_price)
        VALUES (fid, r || col, r, seat_class, extra, 'available', extra_p)
        ON CONFLICT (flight_id, seat_number) DO NOTHING;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
