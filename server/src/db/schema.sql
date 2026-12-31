-- YAATRI 2.0 PostgreSQL Relational Schema
-- Database: yaatri_db

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Utility trigger for updated_at timestamps
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(15) NOT NULL UNIQUE CHECK (phone ~ '^[6-9][0-9]{9}$'),
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'passenger' CHECK (role IN ('passenger', 'driver', 'admin')),
  language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta', 'hi')),
  share_live_location_default BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_initials VARCHAR(4),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. emergency_contacts
CREATE TABLE IF NOT EXISTS emergency_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_number SMALLINT NOT NULL CHECK (slot_number BETWEEN 1 AND 3),
  contact_name VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(15) NOT NULL CHECK (contact_phone ~ '^[6-9][0-9]{9}$'),
  relationship VARCHAR(60) DEFAULT 'Family / Friend',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, slot_number)
);

CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts(user_id);

-- 3. drivers
CREATE TABLE IF NOT EXISTS drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  license_number VARCHAR(50) NOT NULL UNIQUE,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3,2) NOT NULL DEFAULT 4.80 CHECK (rating BETWEEN 1.00 AND 5.00),
  total_trips INTEGER NOT NULL DEFAULT 0,
  current_lat NUMERIC(10,7),
  current_lng NUMERIC(10,7),
  current_area VARCHAR(120),
  total_earnings NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drivers_online ON drivers(is_online, verification_status);

-- 4. vehicles
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
  vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('auto', 'car', 'suv', 'taxi', 'bike', 'van', 'ev')),
  model_name VARCHAR(100) NOT NULL,
  plate_number VARCHAR(30) NOT NULL UNIQUE,
  color VARCHAR(40) DEFAULT 'White',
  capacity SMALLINT NOT NULL CHECK (capacity BETWEEN 1 AND 12),
  eco_rating VARCHAR(20) NOT NULL DEFAULT 'Good',
  comfort_score SMALLINT NOT NULL DEFAULT 7 CHECK (comfort_score BETWEEN 1 AND 10),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_type_avail ON vehicles(vehicle_type, is_available);

-- 5. bookings
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code VARCHAR(32) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('auto', 'car', 'suv', 'taxi', 'bike', 'van', 'ev')),
  party_size SMALLINT NOT NULL DEFAULT 1 CHECK (party_size BETWEEN 1 AND 12),
  with_friends BOOLEAN NOT NULL DEFAULT FALSE,
  booking_for VARCHAR(15) NOT NULL DEFAULT 'self' CHECK (booking_for IN ('self', 'other')),
  passenger_name VARCHAR(120),
  passenger_phone VARCHAR(15),
  passenger_email VARCHAR(160),
  pickup_area VARCHAR(160) NOT NULL,
  pickup_lat NUMERIC(10,7) NOT NULL,
  pickup_lng NUMERIC(10,7) NOT NULL,
  dest_area VARCHAR(160) NOT NULL,
  dest_lat NUMERIC(10,7) NOT NULL,
  dest_lng NUMERIC(10,7) NOT NULL,
  route_option VARCHAR(20) NOT NULL DEFAULT 'fastest' CHECK (route_option IN ('fastest', 'shortest', 'budget')),
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  distance_km NUMERIC(7,2) NOT NULL,
  duration_min INTEGER NOT NULL,
  base_fare NUMERIC(10,2) NOT NULL,
  distance_charge NUMERIC(10,2) NOT NULL,
  additional_charges NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  shared_discount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  reward_discount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  total_estimated_fare NUMERIC(10,2) NOT NULL,
  confirmed_fare NUMERIC(10,2),
  share_location_consent BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(25) NOT NULL DEFAULT 'searching' CHECK (status IN ('searching', 'matched', 'confirmed', 'driver_assigned', 'in_progress', 'completed', 'cancelled')),
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

-- 6. rides
CREATE TABLE IF NOT EXISTS rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  tracking_token VARCHAR(96) NOT NULL UNIQUE,
  status VARCHAR(25) NOT NULL DEFAULT 'searching' CHECK (status IN ('searching', 'driver_assigned', 'approaching', 'in_progress', 'completed', 'cancelled')),
  current_lat NUMERIC(10,7),
  current_lng NUMERIC(10,7),
  eta_minutes INTEGER DEFAULT 5,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rides_token ON rides(tracking_token);
CREATE INDEX IF NOT EXISTS idx_rides_driver ON rides(driver_id, status);

-- 7. ride_passengers
CREATE TABLE IF NOT EXISTS ride_passengers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  display_name VARCHAR(120) NOT NULL,
  phone VARCHAR(15),
  seats_used SMALLINT NOT NULL DEFAULT 1,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  consent_share_contact BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ride_passengers_ride ON ride_passengers(ride_id);

-- 8. co_rider_matches
CREATE TABLE IF NOT EXISTS co_rider_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID REFERENCES rides(id) ON DELETE CASCADE,
  requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  matched_profile_label VARCHAR(40) NOT NULL,
  pickup_area VARCHAR(160) NOT NULL,
  pickup_lat NUMERIC(10,7) NOT NULL,
  pickup_lng NUMERIC(10,7) NOT NULL,
  dest_area VARCHAR(160) NOT NULL,
  dest_lat NUMERIC(10,7) NOT NULL,
  dest_lng NUMERIC(10,7) NOT NULL,
  departure_time TIMESTAMPTZ NOT NULL,
  seats_required SMALLINT NOT NULL DEFAULT 1,
  compatibility_score SMALLINT NOT NULL CHECK (compatibility_score BETWEEN 0 AND 100),
  estimated_individual_fare NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_corider_requester ON co_rider_matches(requester_user_id, status);

-- 9. ride_locations
CREATE TABLE IF NOT EXISTS ride_locations (
  id BIGSERIAL PRIMARY KEY,
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  lat NUMERIC(10,7) NOT NULL,
  lng NUMERIC(10,7) NOT NULL,
  heading NUMERIC(5,2),
  speed_kmh NUMERIC(5,2),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ride_locations_ride ON ride_locations(ride_id, recorded_at DESC);

-- 10. wallets
CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  reward_points INTEGER NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. payments
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  payment_type VARCHAR(25) NOT NULL CHECK (payment_type IN ('ride_payment', 'wallet_topup', 'refund', 'reward_redemption')),
  payment_method VARCHAR(30) NOT NULL DEFAULT 'demo_wallet',
  status VARCHAR(20) NOT NULL DEFAULT 'demo_completed' CHECK (status IN ('pending', 'completed', 'demo_completed', 'refunded', 'failed')),
  reference_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id, created_at DESC);

-- 12. rewards
CREATE TABLE IF NOT EXISTS rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_key VARCHAR(50) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  is_redeemed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, badge_key)
);

-- 13. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- 14. reviews
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  safety_rating SMALLINT DEFAULT 5 CHECK (safety_rating BETWEEN 1 AND 5),
  behavior_tag VARCHAR(60) DEFAULT 'Polite & Safe',
  comment TEXT,
  issue_report TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(ride_id, user_id)
);

-- 15. saved_locations
CREATE TABLE IF NOT EXISTS saved_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(40) NOT NULL,
  area_name VARCHAR(160) NOT NULL,
  lat NUMERIC(10,7) NOT NULL,
  lng NUMERIC(10,7) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_locations_user ON saved_locations(user_id);

-- 16. scheduled_rides
CREATE TABLE IF NOT EXISTS scheduled_rides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pickup_area VARCHAR(160) NOT NULL,
  pickup_lat NUMERIC(10,7) NOT NULL,
  pickup_lng NUMERIC(10,7) NOT NULL,
  dest_area VARCHAR(160) NOT NULL,
  dest_lat NUMERIC(10,7) NOT NULL,
  dest_lng NUMERIC(10,7) NOT NULL,
  vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('auto', 'car', 'suv', 'taxi', 'bike', 'van', 'ev')),
  party_size SMALLINT NOT NULL DEFAULT 1,
  scheduled_for TIMESTAMPTZ NOT NULL,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'dispatched', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scheduled_rides_user ON scheduled_rides(user_id, scheduled_for);

-- 17. safety_incidents
CREATE TABLE IF NOT EXISTS safety_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ride_id UUID REFERENCES rides(id) ON DELETE SET NULL,
  incident_type VARCHAR(40) NOT NULL CHECK (incident_type IN ('sos_triggered', 'sos_cancelled', 'route_deviation', 'passenger_report', 'driver_sos')),
  lat NUMERIC(10,7),
  lng NUMERIC(10,7),
  maps_url TEXT,
  message_prepared TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safety_incidents_status ON safety_incidents(status, created_at DESC);

-- Triggers for updated_at on all tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','emergency_contacts','drivers','vehicles','bookings','rides',
    'ride_passengers','co_rider_matches','ride_locations','wallets','payments',
    'rewards','notifications','reviews','saved_locations','scheduled_rides','safety_incidents'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON %I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();', t, t);
  END LOOP;
END $$;
