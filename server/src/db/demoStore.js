import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'yaatri-demo.json');

let store = null;

function uuid() {
  return crypto.randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

function createInitialStore() {
  const passengerId = uuid();
  const adminId = uuid();
  const pHash = bcrypt.hashSync('Yaatri@123', 10);
  const dHash = bcrypt.hashSync('Driver@123', 10);
  const aHash = bcrypt.hashSync('Admin@123', 10);
  const now = nowIso();

  const driversSeed = [
    { name: 'Murugan Selvam', email: 'driver@yaatri.in', phone: '9842100001', lic: 'TN3720210001', type: 'car', model: 'Swift Dzire Pearl', plate: 'TN 37 AB 4821', cap: 4, eco: 'Low Emission', comfort: 8, area: 'Gandhipuram', lat: 11.0183, lng: 76.9685, rating: 4.92, trips: 412 },
    { name: 'Senthil Kumar', email: 'senthil.driver@yaatri.in', phone: '9842100002', lic: 'TN3720210002', type: 'auto', model: 'Bajaj RE E-Tec', plate: 'TN 37 EV 1104', cap: 3, eco: 'Eco Friendly', comfort: 6, area: 'Peelamedu', lat: 11.0272, lng: 77.0014, rating: 4.81, trips: 530 },
    { name: 'Prakash Raj', email: 'prakash.driver@yaatri.in', phone: '9842100003', lic: 'TN3720210003', type: 'suv', model: 'Toyota Innova Hycross', plate: 'TN 38 CD 9023', cap: 6, eco: 'Hybrid Eco', comfort: 9, area: 'RS Puram', lat: 11.0094, lng: 76.9522, rating: 4.95, trips: 289 },
    { name: 'Arjun Nair', email: 'arjun.driver@yaatri.in', phone: '9842100004', lic: 'TN3720210004', type: 'ev', model: 'Tata Nexon EV Max', plate: 'TN 37 EE 2048', cap: 4, eco: 'Zero Emission EV', comfort: 9, area: 'Avinashi Road', lat: 11.0209, lng: 76.9955, rating: 4.89, trips: 198 },
    { name: 'Vigneshwaran M', email: 'vignesh.driver@yaatri.in', phone: '9842100005', lic: 'TN3720210005', type: 'bike', model: 'Ather 450X', plate: 'TN 37 EK 7712', cap: 1, eco: 'Zero Emission EV', comfort: 6, area: 'Singanallur', lat: 10.9985, lng: 77.0272, rating: 4.78, trips: 615 },
    { name: 'Deepak Subramanian', email: 'deepak.driver@yaatri.in', phone: '9842100006', lic: 'TN3720210006', type: 'taxi', model: 'Hyundai Aura City', plate: 'TN 38 TX 5509', cap: 4, eco: 'Standard CNG', comfort: 8, area: 'Race Course', lat: 11.0028, lng: 76.9718, rating: 4.84, trips: 344 },
    { name: 'Ravi Chandran', email: 'ravi.driver@yaatri.in', phone: '9842100007', lic: 'TN3720210007', type: 'van', model: 'Force Traveller Luxury', plate: 'TN 37 VN 8820', cap: 8, eco: 'Shared Efficiency', comfort: 9, area: 'Airport', lat: 11.0300, lng: 77.0434, rating: 4.87, trips: 162 },
  ];

  const users = [
    {
      id: adminId,
      full_name: 'Yaatri Admin',
      email: 'admin@yaatri.in',
      phone: '9000000001',
      password_hash: aHash,
      role: 'admin',
      language: 'en',
      share_live_location_default: true,
      avatar_initials: 'YA',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: passengerId,
      full_name: 'Ananya Krishnan',
      email: 'ananya@yaatri.in',
      phone: '9840123456',
      password_hash: pHash,
      role: 'passenger',
      language: 'en',
      share_live_location_default: true,
      avatar_initials: 'AK',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];

  const drivers = [];
  const vehicles = [];
  for (const d of driversSeed) {
    const duid = uuid();
    const did = uuid();
    users.push({
      id: duid,
      full_name: d.name,
      email: d.email,
      phone: d.phone,
      password_hash: dHash,
      role: 'driver',
      language: 'en',
      share_live_location_default: true,
      avatar_initials: d.name.split(' ').map((x) => x[0]).join('').slice(0, 2),
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    drivers.push({
      id: did,
      user_id: duid,
      license_number: d.lic,
      verification_status: 'verified',
      is_online: true,
      rating: d.rating,
      total_trips: d.trips,
      current_lat: d.lat,
      current_lng: d.lng,
      current_area: d.area,
      total_earnings: Number((d.trips * 145.5).toFixed(2)),
      created_at: now,
      updated_at: now,
    });
    vehicles.push({
      id: uuid(),
      driver_id: did,
      vehicle_type: d.type,
      model_name: d.model,
      plate_number: d.plate,
      color: 'White',
      capacity: d.cap,
      eco_rating: d.eco,
      comfort_score: d.comfort,
      is_available: true,
      created_at: now,
      updated_at: now,
    });
  }

  // Seed 2 realistic past completed trips for Ananya
  const hist1BookingId = uuid();
  const hist1RideId = uuid();
  const hist2BookingId = uuid();
  const hist2RideId = uuid();

  const bookings = [
    {
      id: hist1BookingId,
      booking_code: 'YTR-2026-1042',
      user_id: passengerId,
      vehicle_type: 'ev',
      party_size: 1,
      with_friends: false,
      booking_for: 'self',
      passenger_name: 'Ananya Krishnan',
      passenger_phone: '9840123456',
      passenger_email: 'ananya@yaatri.in',
      pickup_area: 'RS Puram',
      pickup_lat: 11.0086,
      pickup_lng: 76.9510,
      dest_area: 'Airport',
      dest_lat: 11.0300,
      dest_lng: 77.0434,
      route_option: 'fastest',
      is_shared: true,
      distance_km: 13.2,
      duration_min: 28,
      base_fare: 60,
      distance_charge: 198,
      additional_charges: 42,
      shared_discount: 72,
      reward_discount: 0,
      total_estimated_fare: 228,
      confirmed_fare: 228,
      share_location_consent: true,
      status: 'completed',
      cancellation_reason: null,
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: hist2BookingId,
      booking_code: 'YTR-2026-1089',
      user_id: passengerId,
      vehicle_type: 'car',
      party_size: 2,
      with_friends: true,
      booking_for: 'self',
      passenger_name: 'Ananya Krishnan',
      passenger_phone: '9840123456',
      passenger_email: 'ananya@yaatri.in',
      pickup_area: 'Gandhipuram',
      pickup_lat: 11.0183,
      pickup_lng: 76.9685,
      dest_area: 'Saravanampatti',
      dest_lat: 11.0797,
      dest_lng: 76.9997,
      route_option: 'budget',
      is_shared: false,
      distance_km: 9.8,
      duration_min: 22,
      base_fare: 50,
      distance_charge: 166.6,
      additional_charges: 39.4,
      shared_discount: 0,
      reward_discount: 0,
      total_estimated_fare: 256,
      confirmed_fare: 256,
      share_location_consent: true,
      status: 'completed',
      cancellation_reason: null,
      created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    },
  ];

  const rides = [
    {
      id: hist1RideId,
      booking_id: hist1BookingId,
      driver_id: drivers[3].id,
      vehicle_id: vehicles[3].id,
      tracking_token: crypto.randomBytes(18).toString('base64url'),
      status: 'completed',
      current_lat: 11.0300,
      current_lng: 77.0434,
      eta_minutes: 0,
      started_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      completed_at: new Date(Date.now() - 86400000 * 3 + 1680000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: hist2RideId,
      booking_id: hist2BookingId,
      driver_id: drivers[0].id,
      vehicle_id: vehicles[0].id,
      tracking_token: crypto.randomBytes(18).toString('base64url'),
      status: 'completed',
      current_lat: 11.0797,
      current_lng: 76.9997,
      eta_minutes: 0,
      started_at: new Date(Date.now() - 86400000 * 1).toISOString(),
      completed_at: new Date(Date.now() - 86400000 * 1 + 1320000).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    },
  ];

  return {
    users,
    emergency_contacts: [
      { id: uuid(), user_id: passengerId, slot_number: 1, contact_name: 'Karthik Krishnan', contact_phone: '9840111222', relationship: 'Brother', created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, slot_number: 2, contact_name: 'Meera Krishnan', contact_phone: '9840111333', relationship: 'Mother', created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, slot_number: 3, contact_name: 'Divya Raman', contact_phone: '9840111444', relationship: 'Colleague', created_at: now, updated_at: now },
    ],
    drivers,
    vehicles,
    bookings,
    rides,
    ride_passengers: [],
    co_rider_matches: [],
    ride_locations: [],
    wallets: [
      { id: uuid(), user_id: passengerId, balance: 850.0, reward_points: 320, created_at: now, updated_at: now },
      { id: uuid(), user_id: adminId, balance: 0, reward_points: 0, created_at: now, updated_at: now },
    ],
    payments: [
      { id: uuid(), booking_id: null, user_id: passengerId, amount: 1334.0, payment_type: 'wallet_topup', payment_method: 'demo_upi', status: 'demo_completed', reference_note: 'Demo Wallet Load', created_at: new Date(Date.now() - 86400000 * 5).toISOString(), updated_at: now },
      { id: uuid(), booking_id: hist1BookingId, user_id: passengerId, amount: 228.0, payment_type: 'ride_payment', payment_method: 'demo_wallet', status: 'demo_completed', reference_note: 'Ride YTR-2026-1042 (EV Shared)', created_at: new Date(Date.now() - 86400000 * 3).toISOString(), updated_at: now },
      { id: uuid(), booking_id: hist2BookingId, user_id: passengerId, amount: 256.0, payment_type: 'ride_payment', payment_method: 'demo_wallet', status: 'demo_completed', reference_note: 'Ride YTR-2026-1089 (Car)', created_at: new Date(Date.now() - 86400000 * 1).toISOString(), updated_at: now },
    ],
    rewards: [
      { id: uuid(), user_id: passengerId, badge_key: 'first_ride', title: 'First Ride Reward', description: 'Completed your first Yaatri trip.', points_awarded: 100, is_redeemed: false, created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, badge_key: 'safe_traveller', title: 'Safe Traveller', description: 'Verified all 3 emergency contacts.', points_awarded: 120, is_redeemed: false, created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, badge_key: 'shared_champion', title: 'Shared Ride Starter', description: 'Opted into smart co-rider matching to cut emissions.', points_awarded: 100, is_redeemed: false, created_at: now, updated_at: now },
    ],
    notifications: [
      { id: uuid(), user_id: passengerId, category: 'safety', title: 'Safety Profile Active', message: 'All 3 emergency contacts are configured for live location sharing.', is_read: false, meta: {}, created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, category: 'weather', title: 'Weather Advisory Connected', message: 'Live Open-Meteo Coimbatore weather alerts are enabled for your rides.', is_read: false, meta: {}, created_at: now, updated_at: now },
    ],
    reviews: [
      { id: uuid(), ride_id: hist1RideId, user_id: passengerId, driver_id: drivers[3].id, rating: 5, safety_rating: 5, behavior_tag: 'Smooth EV Drive', comment: 'Very calm, clean EV and punctual pickup.', issue_report: null, created_at: new Date(Date.now() - 86400000 * 3).toISOString(), updated_at: now },
      { id: uuid(), ride_id: hist2RideId, user_id: passengerId, driver_id: drivers[0].id, rating: 5, safety_rating: 5, behavior_tag: 'Polite & Safe', comment: 'Great navigation around Gandhipuram peak traffic.', issue_report: null, created_at: new Date(Date.now() - 86400000 * 1).toISOString(), updated_at: now },
    ],
    saved_locations: [
      { id: uuid(), user_id: passengerId, label: 'Home', area_name: 'RS Puram', lat: 11.0086, lng: 76.9510, created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, label: 'College', area_name: 'Peelamedu', lat: 11.0285, lng: 77.0029, created_at: now, updated_at: now },
      { id: uuid(), user_id: passengerId, label: 'Office', area_name: 'Saravanampatti', lat: 11.0797, lng: 76.9997, created_at: now, updated_at: now },
    ],
    scheduled_rides: [],
    safety_incidents: [],
  };
}

export function getDemoStore() {
  if (store) return store;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DATA_FILE)) {
    try {
      store = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      return store;
    } catch {
      // recreate below
    }
  }
  store = createInitialStore();
  saveDemoStore();
  return store;
}

export function saveDemoStore() {
  if (!store) return;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

export { uuid, nowIso };
