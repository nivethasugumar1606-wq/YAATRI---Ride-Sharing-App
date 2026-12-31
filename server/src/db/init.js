import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const dbName = process.env.PGDATABASE || 'yaatri_db';
const basePoolConfig = {
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
};

const pool = new Pool({
  ...basePoolConfig,
  database: dbName,
});

async function ensureDatabaseExists() {
  const adminPool = new Pool({ ...basePoolConfig, database: 'postgres' });
  try {
    const check = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (check.rowCount === 0) {
      console.log(`Database "${dbName}" does not exist yet. Creating it...`);
      const safeName = dbName.replace(/[^a-zA-Z0-9_]/g, '');
      await adminPool.query(`CREATE DATABASE "${safeName}"`);
      console.log(`✅ Created database "${safeName}".`);
    }
  } finally {
    await adminPool.end();
  }
}

async function seedDatabase() {
  await ensureDatabaseExists();
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const client = await pool.connect();

  try {
    console.log('Applying YAATRI 2.0 PostgreSQL schema to yaatri_db...');
    await client.query(schemaSql);

    const passengerHash = await bcrypt.hash('Yaatri@123', 10);
    const driverHash = await bcrypt.hash('Driver@123', 10);
    const adminHash = await bcrypt.hash('Admin@123', 10);

    // Seed Admin
    await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, avatar_initials)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (email) DO NOTHING`,
      ['Yaatri Admin', 'admin@yaatri.in', '9000000001', adminHash, 'admin', 'YA']
    );

    // Seed Demo Passenger
    const pRes = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, language, avatar_initials)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      ['Ananya Krishnan', 'ananya@yaatri.in', '9840123456', passengerHash, 'passenger', 'en', 'AK']
    );
    const passengerId = pRes.rows[0].id;

    // Seed Emergency contacts for passenger
    const contacts = [
      [1, 'Karthik Krishnan', '9840111222', 'Brother'],
      [2, 'Meera Krishnan', '9840111333', 'Mother'],
      [3, 'Divya Raman', '9840111444', 'Colleague'],
    ];
    for (const [slot, name, phone, rel] of contacts) {
      await client.query(
        `INSERT INTO emergency_contacts (user_id, slot_number, contact_name, contact_phone, relationship)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (user_id, slot_number) DO NOTHING`,
        [passengerId, slot, name, phone, rel]
      );
    }

    // Wallet & rewards for passenger
    await client.query(
      `INSERT INTO wallets (user_id, balance, reward_points)
       VALUES ($1, 850.00, 320)
       ON CONFLICT (user_id) DO NOTHING`,
      [passengerId]
    );

    await client.query(
      `INSERT INTO rewards (user_id, badge_key, title, description, points_awarded)
       VALUES
         ($1, 'first_ride', 'First Ride Reward', 'Completed your very first Yaatri journey.', 100),
         ($1, 'safe_traveller', 'Safe Traveller', 'Verified all 3 emergency contacts.', 120),
         ($1, 'shared_champion', 'Shared Ride Starter', 'Saved CO2 by opting into smart co-riding.', 100)
       ON CONFLICT (user_id, badge_key) DO NOTHING`,
      [passengerId]
    );

    // Saved locations
    const existingSaved = await client.query('SELECT COUNT(*)::int AS c FROM saved_locations WHERE user_id = $1', [passengerId]);
    if (existingSaved.rows[0].c === 0) {
      await client.query(
        `INSERT INTO saved_locations (user_id, label, area_name, lat, lng)
         VALUES
           ($1, 'Home', 'RS Puram', 11.0086, 76.9510),
           ($1, 'College', 'Peelamedu', 11.0285, 77.0029),
           ($1, 'Office', 'Saravanampatti', 11.0797, 76.9997)`,
        [passengerId]
      );
    }

    // Seed drivers and vehicles across Coimbatore
    const driverSeeds = [
      { name: 'Murugan Selvam', email: 'driver@yaatri.in', phone: '9842100001', lic: 'TN3720210001', type: 'car', model: 'Swift Dzire Pearl', plate: 'TN 37 AB 4821', cap: 4, eco: 'Low Emission', comfort: 8, area: 'Gandhipuram', lat: 11.0183, lng: 76.9685, rating: 4.92, trips: 412 },
      { name: 'Senthil Kumar', email: 'senthil.driver@yaatri.in', phone: '9842100002', lic: 'TN3720210002', type: 'auto', model: 'Bajaj RE E-Tec', plate: 'TN 37 EV 1104', cap: 3, eco: 'Zero Tailpipe', comfort: 6, area: 'Peelamedu', lat: 11.0272, lng: 77.0014, rating: 4.81, trips: 530 },
      { name: 'Prakash Raj', email: 'prakash.driver@yaatri.in', phone: '9842100003', lic: 'TN3720210003', type: 'suv', model: 'Toyota Innova Hycross', plate: 'TN 38 CD 9023', cap: 6, eco: 'Hybrid Eco', comfort: 9, area: 'RS Puram', lat: 11.0094, lng: 76.9522, rating: 4.95, trips: 289 },
      { name: 'Arjun Nair', email: 'arjun.driver@yaatri.in', phone: '9842100004', lic: 'TN3720210004', type: 'ev', model: 'Tata Nexon EV Max', plate: 'TN 37 EE 2048', cap: 4, eco: 'Zero Emission EV', comfort: 9, area: 'Avinashi Road', lat: 11.0209, lng: 76.9955, rating: 4.89, trips: 198 },
      { name: 'Vigneshwaran M', email: 'vignesh.driver@yaatri.in', phone: '9842100005', lic: 'TN3720210005', type: 'bike', model: 'Ather 450X', plate: 'TN 37 EK 7712', cap: 1, eco: 'Zero Emission EV', comfort: 6, area: 'Singanallur', lat: 10.9985, lng: 77.0272, rating: 4.78, trips: 615 },
      { name: 'Deepak Subramanian', email: 'deepak.driver@yaatri.in', phone: '9842100006', lic: 'TN3720210006', type: 'taxi', model: 'Hyundai Aura City', plate: 'TN 38 TX 5509', cap: 4, eco: 'Standard CNG', comfort: 8, area: 'Race Course', lat: 11.0028, lng: 76.9718, rating: 4.84, trips: 344 },
      { name: 'Ravi Chandran', email: 'ravi.driver@yaatri.in', phone: '9842100007', lic: 'TN3720210007', type: 'van', model: 'Force Traveller Luxury', plate: 'TN 37 VN 8820', cap: 8, eco: 'Shared Efficiency', comfort: 9, area: 'Coimbatore Airport', lat: 11.0300, lng: 77.0434, rating: 4.87, trips: 162 },
    ];

    for (const d of driverSeeds) {
      const du = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, avatar_initials)
         VALUES ($1,$2,$3,$4,'driver',$5)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [d.name, d.email, d.phone, driverHash, d.name.split(' ').map((x) => x[0]).join('').slice(0, 2)]
      );
      const drvRes = await client.query(
        `INSERT INTO drivers (user_id, license_number, verification_status, is_online, rating, total_trips, current_lat, current_lng, current_area, total_earnings)
         VALUES ($1,$2,'verified',true,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (user_id) DO UPDATE SET current_area = EXCLUDED.current_area
         RETURNING id`,
        [du.rows[0].id, d.lic, d.rating, d.trips, d.lat, d.lng, d.area, d.trips * 145.5]
      );
      await client.query(
        `INSERT INTO vehicles (driver_id, vehicle_type, model_name, plate_number, capacity, eco_rating, comfort_score, is_available)
         VALUES ($1,$2,$3,$4,$5,$6,$7,true)
         ON CONFLICT (plate_number) DO NOTHING`,
        [drvRes.rows[0].id, d.type, d.model, d.plate, d.cap, d.eco, d.comfort]
      );
    }

    // Welcome notification
    const notifCount = await client.query('SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1', [passengerId]);
    if (notifCount.rows[0].c === 0) {
      await client.query(
        `INSERT INTO notifications (user_id, category, title, message)
         VALUES
           ($1, 'safety', 'Safety Profile Active', 'All 3 emergency contacts are configured for live location sharing.'),
           ($1, 'weather', 'Weather Advisory Enabled', 'Live Open-Meteo Coimbatore weather alerts are connected to your ride tips.')`,
        [passengerId]
      );
    }

    console.log('✅ YAATRI 2.0 PostgreSQL schema and seed data initialized successfully!');
    console.log('   Demo Passenger: ananya@yaatri.in / Yaatri@123');
    console.log('   Demo Driver:    driver@yaatri.in / Driver@123');
    console.log('   Demo Admin:     admin@yaatri.in  / Admin@123');
  } finally {
    client.release();
    await pool.end();
  }
}

seedDatabase().catch((err) => {
  console.error('Database init failed:', err.message);
  process.exit(1);
});
