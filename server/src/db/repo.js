import crypto from 'crypto';
import { isPostgresActive, query } from '../config/db.js';
import { getDemoStore, saveDemoStore, uuid, nowIso } from './demoStore.js';
import { COIMBATORE_LOCATIONS } from '../services/locations.js';

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    language: u.language || 'en',
    shareLiveLocationDefault: u.share_live_location_default !== false,
    avatarInitials: u.avatar_initials || (u.full_name || 'Y').slice(0, 2).toUpperCase(),
    isActive: u.is_active !== false,
    createdAt: u.created_at,
  };
}

export async function findUserByIdentifier(identifier) {
  const idClean = String(identifier || '').trim().toLowerCase();
  if (isPostgresActive()) {
    const r = await query(
      'SELECT * FROM users WHERE LOWER(email) = $1 OR phone = $2 LIMIT 1',
      [idClean, String(identifier || '').trim()]
    );
    return r.rows[0] || null;
  }
  const s = getDemoStore();
  return s.users.find((u) => u.email.toLowerCase() === idClean || u.phone === String(identifier || '').trim()) || null;
}

export async function findUserById(id) {
  if (isPostgresActive()) {
    const r = await query('SELECT * FROM users WHERE id = $1', [id]);
    return r.rows[0] || null;
  }
  return getDemoStore().users.find((u) => u.id === id) || null;
}

export async function createUser({ fullName, email, phone, passwordHash, role = 'passenger', language = 'en' }) {
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, language, avatar_initials)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [fullName, email.toLowerCase(), phone, passwordHash, role, language, initials]
    );
    const user = r.rows[0];
    await query('INSERT INTO wallets (user_id, balance, reward_points) VALUES ($1, 500.00, 100) ON CONFLICT (user_id) DO NOTHING', [user.id]);
    return user;
  }

  const s = getDemoStore();
  const now = nowIso();
  const user = {
    id: uuid(),
    full_name: fullName,
    email: email.toLowerCase(),
    phone,
    password_hash: passwordHash,
    role,
    language,
    share_live_location_default: true,
    avatar_initials: initials,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  s.users.push(user);
  s.wallets.push({ id: uuid(), user_id: user.id, balance: 500.0, reward_points: 100, created_at: now, updated_at: now });
  saveDemoStore();
  return user;
}

export async function updateUserPreferences(userId, { fullName, language, shareLiveLocationDefault }) {
  if (isPostgresActive()) {
    const r = await query(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           language = COALESCE($3, language),
           share_live_location_default = COALESCE($4, share_live_location_default)
       WHERE id = $1
       RETURNING *`,
      [userId, fullName || null, language || null, shareLiveLocationDefault === undefined ? null : shareLiveLocationDefault]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  const u = s.users.find((x) => x.id === userId);
  if (!u) return null;
  if (fullName) u.full_name = fullName;
  if (language) u.language = language;
  if (shareLiveLocationDefault !== undefined) u.share_live_location_default = shareLiveLocationDefault;
  u.updated_at = nowIso();
  saveDemoStore();
  return u;
}

export async function getEmergencyContacts(userId) {
  if (isPostgresActive()) {
    const r = await query(
      'SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY slot_number ASC',
      [userId]
    );
    return r.rows;
  }
  return getDemoStore()
    .emergency_contacts.filter((c) => c.user_id === userId)
    .sort((a, b) => a.slot_number - b.slot_number);
}

export async function saveEmergencyContacts(userId, contacts) {
  if (isPostgresActive()) {
    const out = [];
    for (const c of contacts) {
      if (!c.contactPhone) continue;
      const r = await query(
        `INSERT INTO emergency_contacts (user_id, slot_number, contact_name, contact_phone, relationship)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (user_id, slot_number) DO UPDATE
           SET contact_name = EXCLUDED.contact_name,
               contact_phone = EXCLUDED.contact_phone,
               relationship = EXCLUDED.relationship
         RETURNING *`,
        [userId, c.slotNumber, c.contactName, c.contactPhone, c.relationship || 'Family / Friend']
      );
      out.push(r.rows[0]);
    }
    return out;
  }
  const s = getDemoStore();
  const now = nowIso();
  for (const c of contacts) {
    if (!c.contactPhone) continue;
    const existing = s.emergency_contacts.find((x) => x.user_id === userId && x.slot_number === c.slotNumber);
    if (existing) {
      existing.contact_name = c.contactName;
      existing.contact_phone = c.contactPhone;
      existing.relationship = c.relationship || 'Family / Friend';
      existing.updated_at = now;
    } else {
      s.emergency_contacts.push({
        id: uuid(),
        user_id: userId,
        slot_number: c.slotNumber,
        contact_name: c.contactName,
        contact_phone: c.contactPhone,
        relationship: c.relationship || 'Family / Friend',
        created_at: now,
        updated_at: now,
      });
    }
  }
  saveDemoStore();
  return getEmergencyContacts(userId);
}

export async function getAvailableVehiclesAndDrivers() {
  if (isPostgresActive()) {
    const r = await query(
      `SELECT v.*, d.id AS drv_id, d.rating, d.total_trips, d.is_online, d.verification_status,
              d.current_lat, d.current_lng, d.current_area, u.full_name AS driver_name
       FROM vehicles v
       LEFT JOIN drivers d ON v.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       ORDER BY v.vehicle_type`
    );
    return r.rows;
  }
  const s = getDemoStore();
  return s.vehicles.map((v) => {
    const d = s.drivers.find((x) => x.id === v.driver_id);
    const u = d ? s.users.find((x) => x.id === d.user_id) : null;
    return {
      ...v,
      drv_id: d?.id || null,
      rating: d?.rating || 4.8,
      total_trips: d?.total_trips || 0,
      is_online: d?.is_online || false,
      verification_status: d?.verification_status || 'pending',
      current_lat: d?.current_lat || 11.0168,
      current_lng: d?.current_lng || 76.9558,
      current_area: d?.current_area || 'Gandhipuram',
      driver_name: u?.full_name || 'Partner Driver',
    };
  });
}

export async function getWallet(userId) {
  if (isPostgresActive()) {
    let r = await query('SELECT * FROM wallets WHERE user_id = $1', [userId]);
    if (!r.rows[0]) {
      r = await query('INSERT INTO wallets (user_id, balance, reward_points) VALUES ($1, 500.00, 100) RETURNING *', [userId]);
    }
    const tx = await query('SELECT * FROM payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40', [userId]);
    return { wallet: r.rows[0], transactions: tx.rows };
  }
  const s = getDemoStore();
  let w = s.wallets.find((x) => x.user_id === userId);
  if (!w) {
    w = { id: uuid(), user_id: userId, balance: 500, reward_points: 100, created_at: nowIso(), updated_at: nowIso() };
    s.wallets.push(w);
    saveDemoStore();
  }
  const transactions = s.payments
    .filter((p) => p.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return { wallet: w, transactions };
}

export async function addWalletTopup(userId, amount, method = 'demo_upi') {
  const amt = Math.max(10, Math.min(50000, Number(amount)));
  if (isPostgresActive()) {
    await query('UPDATE wallets SET balance = balance + $2 WHERE user_id = $1', [userId, amt]);
    await query(
      `INSERT INTO payments (user_id, amount, payment_type, payment_method, status, reference_note)
       VALUES ($1,$2,'wallet_topup',$3,'demo_completed','Demo Wallet Top-up (No real charge)')`,
      [userId, amt, method]
    );
    return getWallet(userId);
  }
  const s = getDemoStore();
  let w = s.wallets.find((x) => x.user_id === userId);
  if (!w) {
    w = { id: uuid(), user_id: userId, balance: 0, reward_points: 0, created_at: nowIso(), updated_at: nowIso() };
    s.wallets.push(w);
  }
  w.balance = Number((Number(w.balance) + amt).toFixed(2));
  w.updated_at = nowIso();
  s.payments.push({
    id: uuid(),
    booking_id: null,
    user_id: userId,
    amount: amt,
    payment_type: 'wallet_topup',
    payment_method: method,
    status: 'demo_completed',
    reference_note: 'Demo Wallet Top-up (No real charge)',
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  saveDemoStore();
  return getWallet(userId);
}

export async function getRewards(userId) {
  if (isPostgresActive()) {
    const r = await query('SELECT * FROM rewards WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return r.rows;
  }
  return getDemoStore().rewards.filter((x) => x.user_id === userId);
}

export async function redeemRewardPoints(userId, points) {
  const pts = Math.max(50, Math.floor(Number(points)));
  const valueRs = Math.floor(pts / 10);
  if (isPostgresActive()) {
    const wRes = await query('SELECT * FROM wallets WHERE user_id = $1', [userId]);
    if (!wRes.rows[0] || wRes.rows[0].reward_points < pts) {
      throw new Error('Insufficient reward points.');
    }
    await query('UPDATE wallets SET reward_points = reward_points - $2, balance = balance + $3 WHERE user_id = $1', [userId, pts, valueRs]);
    await query(
      `INSERT INTO payments (user_id, amount, payment_type, payment_method, status, reference_note)
       VALUES ($1,$2,'reward_redemption','reward_points','demo_completed',$3)`,
      [userId, valueRs, `Redeemed ${pts} reward points into demo wallet`]
    );
    return getWallet(userId);
  }
  const s = getDemoStore();
  const w = s.wallets.find((x) => x.user_id === userId);
  if (!w || w.reward_points < pts) throw new Error('Insufficient reward points.');
  w.reward_points -= pts;
  w.balance = Number((Number(w.balance) + valueRs).toFixed(2));
  s.payments.push({
    id: uuid(),
    booking_id: null,
    user_id: userId,
    amount: valueRs,
    payment_type: 'reward_redemption',
    payment_method: 'reward_points',
    status: 'demo_completed',
    reference_note: `Redeemed ${pts} reward points into demo wallet`,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  saveDemoStore();
  return getWallet(userId);
}

export async function getNotifications(userId) {
  if (isPostgresActive()) {
    const r = await query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40', [userId]);
    return r.rows;
  }
  return getDemoStore()
    .notifications.filter((n) => n.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function createNotification(userId, category, title, message, meta = {}) {
  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO notifications (user_id, category, title, message, meta)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [userId, category, title, message, JSON.stringify(meta)]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  const n = { id: uuid(), user_id: userId, category, title, message, is_read: false, meta, created_at: nowIso(), updated_at: nowIso() };
  s.notifications.push(n);
  saveDemoStore();
  return n;
}

export async function markNotificationRead(userId, notificationId) {
  if (isPostgresActive()) {
    if (notificationId === 'all') {
      await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [userId]);
    } else {
      await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [notificationId, userId]);
    }
    return getNotifications(userId);
  }
  const s = getDemoStore();
  for (const n of s.notifications) {
    if (n.user_id === userId && (notificationId === 'all' || n.id === notificationId)) {
      n.is_read = true;
    }
  }
  saveDemoStore();
  return getNotifications(userId);
}

export async function getSavedLocations(userId) {
  if (isPostgresActive()) {
    const r = await query('SELECT * FROM saved_locations WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return r.rows;
  }
  return getDemoStore().saved_locations.filter((x) => x.user_id === userId);
}

export async function addSavedLocation(userId, { label, areaName, lat, lng }) {
  const matched = COIMBATORE_LOCATIONS.find((l) => l.name.toLowerCase() === String(areaName).toLowerCase());
  const fLat = lat ?? matched?.lat ?? 11.0168;
  const fLng = lng ?? matched?.lng ?? 76.9558;
  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO saved_locations (user_id, label, area_name, lat, lng)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [userId, label, areaName, fLat, fLng]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  const row = { id: uuid(), user_id: userId, label, area_name: areaName, lat: fLat, lng: fLng, created_at: nowIso(), updated_at: nowIso() };
  s.saved_locations.push(row);
  saveDemoStore();
  return row;
}

export async function deleteSavedLocation(userId, id) {
  if (isPostgresActive()) {
    await query('DELETE FROM saved_locations WHERE id = $1 AND user_id = $2', [id, userId]);
    return;
  }
  const s = getDemoStore();
  s.saved_locations = s.saved_locations.filter((x) => !(x.id === id && x.user_id === userId));
  saveDemoStore();
}

export async function createBookingAndRide(data) {
  const trackingToken = crypto.randomBytes(18).toString('base64url');
  const vehicles = await getAvailableVehiclesAndDrivers();
  const matchingVeh =
    vehicles.find((v) => v.vehicle_type === data.vehicleType && v.is_online && v.verification_status === 'verified' && v.capacity >= data.partySize) ||
    vehicles.find((v) => v.is_online && v.capacity >= data.partySize) ||
    null;

  if (isPostgresActive()) {
    const bRes = await query(
      `INSERT INTO bookings (
        booking_code, user_id, vehicle_type, party_size, with_friends, booking_for,
        passenger_name, passenger_phone, passenger_email, pickup_area, pickup_lat, pickup_lng,
        dest_area, dest_lat, dest_lng, route_option, is_shared, distance_km, duration_min,
        base_fare, distance_charge, additional_charges, shared_discount, reward_discount,
        total_estimated_fare, share_location_consent, status
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
      ) RETURNING *`,
      [
        data.bookingCode, data.userId, data.vehicleType, data.partySize, data.withFriends, data.bookingFor,
        data.passengerName, data.passengerPhone, data.passengerEmail || null, data.pickupArea, data.pickupLat, data.pickupLng,
        data.destArea, data.destLat, data.destLng, data.routeOption, data.isShared, data.distanceKm, data.durationMin,
        data.baseFare, data.distanceCharge, data.additionalCharges, data.sharedDiscount, data.rewardDiscount,
        data.totalEstimatedFare, data.shareLocationConsent, matchingVeh ? 'driver_assigned' : 'searching',
      ]
    );
    const booking = bRes.rows[0];
    const rRes = await query(
      `INSERT INTO rides (booking_id, driver_id, vehicle_id, tracking_token, status, current_lat, current_lng, eta_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        booking.id, matchingVeh?.drv_id || null, matchingVeh?.id || null, trackingToken,
        matchingVeh ? 'driver_assigned' : 'searching',
        matchingVeh?.current_lat || data.pickupLat, matchingVeh?.current_lng || data.pickupLng,
        matchingVeh ? 4 : 7,
      ]
    );
    const ride = rRes.rows[0];
    await query(
      `INSERT INTO ride_passengers (ride_id, user_id, display_name, phone, seats_used, is_primary, consent_share_contact)
       VALUES ($1,$2,$3,$4,$5,true,$6)`,
      [ride.id, data.userId, data.passengerName, data.passengerPhone, data.partySize, data.shareLocationConsent]
    );
    return { booking, ride, driver: matchingVeh };
  }

  const s = getDemoStore();
  const now = nowIso();
  const booking = {
    id: uuid(),
    booking_code: data.bookingCode,
    user_id: data.userId,
    vehicle_type: data.vehicleType,
    party_size: data.partySize,
    with_friends: data.withFriends,
    booking_for: data.bookingFor,
    passenger_name: data.passengerName,
    passenger_phone: data.passengerPhone,
    passenger_email: data.passengerEmail || null,
    pickup_area: data.pickupArea,
    pickup_lat: data.pickupLat,
    pickup_lng: data.pickupLng,
    dest_area: data.destArea,
    dest_lat: data.destLat,
    dest_lng: data.destLng,
    route_option: data.routeOption,
    is_shared: data.isShared,
    distance_km: data.distanceKm,
    duration_min: data.durationMin,
    base_fare: data.baseFare,
    distance_charge: data.distanceCharge,
    additional_charges: data.additionalCharges,
    shared_discount: data.sharedDiscount,
    reward_discount: data.rewardDiscount,
    total_estimated_fare: data.totalEstimatedFare,
    confirmed_fare: null,
    share_location_consent: data.shareLocationConsent,
    status: matchingVeh ? 'driver_assigned' : 'searching',
    cancellation_reason: null,
    created_at: now,
    updated_at: now,
  };
  const ride = {
    id: uuid(),
    booking_id: booking.id,
    driver_id: matchingVeh?.drv_id || null,
    vehicle_id: matchingVeh?.id || null,
    tracking_token: trackingToken,
    status: matchingVeh ? 'driver_assigned' : 'searching',
    current_lat: matchingVeh?.current_lat || data.pickupLat,
    current_lng: matchingVeh?.current_lng || data.pickupLng,
    eta_minutes: matchingVeh ? 4 : 7,
    started_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };
  s.bookings.push(booking);
  s.rides.push(ride);
  s.ride_passengers.push({
    id: uuid(),
    ride_id: ride.id,
    user_id: data.userId,
    display_name: data.passengerName,
    phone: data.passengerPhone,
    seats_used: data.partySize,
    is_primary: true,
    consent_share_contact: data.shareLocationConsent,
    created_at: now,
    updated_at: now,
  });
  saveDemoStore();
  return { booking, ride, driver: matchingVeh };
}

export async function getUserTrips(userId) {
  if (isPostgresActive()) {
    const r = await query(
      `SELECT b.*, r.id AS ride_id, r.tracking_token, r.status AS ride_status, r.eta_minutes,
              r.current_lat, r.current_lng, r.driver_id,
              d.rating AS driver_rating, u.full_name AS driver_name,
              v.model_name AS vehicle_model, v.plate_number,
              rv.rating AS user_rating
       FROM bookings b
       LEFT JOIN rides r ON r.booking_id = b.id
       LEFT JOIN drivers d ON r.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       LEFT JOIN vehicles v ON r.vehicle_id = v.id
       LEFT JOIN reviews rv ON rv.ride_id = r.id AND rv.user_id = b.user_id
       WHERE b.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );
    return r.rows;
  }
  const s = getDemoStore();
  return s.bookings
    .filter((b) => b.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((b) => {
      const r = s.rides.find((x) => x.booking_id === b.id);
      const d = r?.driver_id ? s.drivers.find((x) => x.id === r.driver_id) : null;
      const u = d ? s.users.find((x) => x.id === d.user_id) : null;
      const v = r?.vehicle_id ? s.vehicles.find((x) => x.id === r.vehicle_id) : null;
      const rev = r ? s.reviews.find((x) => x.ride_id === r.id) : null;
      return {
        ...b,
        ride_id: r?.id || null,
        tracking_token: r?.tracking_token || null,
        ride_status: r?.status || b.status,
        eta_minutes: r?.eta_minutes ?? null,
        current_lat: r?.current_lat ?? null,
        current_lng: r?.current_lng ?? null,
        driver_id: r?.driver_id || null,
        driver_rating: d?.rating || null,
        driver_name: u?.full_name || null,
        vehicle_model: v?.model_name || null,
        plate_number: v?.plate_number || null,
        user_rating: rev?.rating || null,
      };
    });
}

export async function getRideByTrackingToken(token) {
  if (isPostgresActive()) {
    const r = await query(
      `SELECT r.*, b.booking_code, b.user_id AS booking_user_id, b.vehicle_type, b.party_size,
              b.booking_for, b.passenger_name, b.passenger_phone, b.pickup_area, b.pickup_lat, b.pickup_lng,
              b.dest_area, b.dest_lat, b.dest_lng, b.distance_km, b.duration_min, b.total_estimated_fare,
              b.confirmed_fare, b.share_location_consent, b.is_shared, b.route_option,
              d.rating AS driver_rating, d.total_trips AS driver_trips, d.verification_status,
              u.full_name AS driver_name, u.phone AS driver_phone,
              v.model_name AS vehicle_model, v.plate_number, v.capacity AS vehicle_capacity, v.eco_rating
       FROM rides r
       JOIN bookings b ON b.id = r.booking_id
       LEFT JOIN drivers d ON r.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       LEFT JOIN vehicles v ON r.vehicle_id = v.id
       WHERE r.tracking_token = $1
       LIMIT 1`,
      [token]
    );
    return r.rows[0] || null;
  }
  const s = getDemoStore();
  const r = s.rides.find((x) => x.tracking_token === token);
  if (!r) return null;
  const b = s.bookings.find((x) => x.id === r.booking_id);
  const d = r.driver_id ? s.drivers.find((x) => x.id === r.driver_id) : null;
  const u = d ? s.users.find((x) => x.id === d.user_id) : null;
  const v = r.vehicle_id ? s.vehicles.find((x) => x.id === r.vehicle_id) : null;
  return {
    ...r,
    booking_code: b.booking_code,
    booking_user_id: b.user_id,
    vehicle_type: b.vehicle_type,
    party_size: b.party_size,
    booking_for: b.booking_for,
    passenger_name: b.passenger_name,
    passenger_phone: b.passenger_phone,
    pickup_area: b.pickup_area,
    pickup_lat: b.pickup_lat,
    pickup_lng: b.pickup_lng,
    dest_area: b.dest_area,
    dest_lat: b.dest_lat,
    dest_lng: b.dest_lng,
    distance_km: b.distance_km,
    duration_min: b.duration_min,
    total_estimated_fare: b.total_estimated_fare,
    confirmed_fare: b.confirmed_fare,
    share_location_consent: b.share_location_consent,
    is_shared: b.is_shared,
    route_option: b.route_option,
    driver_rating: d?.rating || null,
    driver_trips: d?.total_trips || 0,
    verification_status: d?.verification_status || 'pending',
    driver_name: u?.full_name || null,
    driver_phone: u?.phone || null,
    vehicle_model: v?.model_name || null,
    plate_number: v?.plate_number || null,
    vehicle_capacity: v?.capacity || null,
    eco_rating: v?.eco_rating || null,
  };
}

export async function updateRideStatus(rideId, status, extra = {}) {
  if (isPostgresActive()) {
    const r = await query(
      `UPDATE rides
       SET status = $2::varchar,
           current_lat = COALESCE($3::numeric, current_lat),
           current_lng = COALESCE($4::numeric, current_lng),
           eta_minutes = COALESCE($5::integer, eta_minutes),
           started_at = CASE WHEN $2::text = 'in_progress' AND started_at IS NULL THEN NOW() ELSE started_at END,
           completed_at = CASE WHEN $2::text = 'completed' THEN NOW() ELSE completed_at END
       WHERE id = $1 RETURNING *`,
      [rideId, status, extra.lat ?? null, extra.lng ?? null, extra.etaMinutes ?? null]
    );
    const ride = r.rows[0];
    if (ride) {
      const bookingStatus = status === 'approaching' ? 'driver_assigned' : status;
      const bRes = await query(
        `UPDATE bookings
         SET status = $2::varchar,
             cancellation_reason = COALESCE($3::text, cancellation_reason),
             confirmed_fare = CASE WHEN $2::text = 'completed' THEN COALESCE(confirmed_fare, total_estimated_fare) ELSE confirmed_fare END
         WHERE id = $1 RETURNING *`,
        [ride.booking_id, bookingStatus, extra.reason || null]
      );
      const b = bRes.rows[0];
      if (b && status === 'completed') {
        const existingPay = await query(
          `SELECT id FROM payments WHERE booking_id = $1 AND payment_type = 'ride_payment' LIMIT 1`,
          [b.id]
        );
        if (existingPay.rowCount === 0) {
          const fare = Number(b.confirmed_fare || b.total_estimated_fare || 0);
          await query(
            `INSERT INTO payments (booking_id, user_id, amount, payment_type, payment_method, status, reference_note)
             VALUES ($1,$2,$3,'ride_payment','demo_wallet','demo_completed',$4)`,
            [b.id, b.user_id, fare, `Ride ${b.booking_code} completed (Demo Payment)`]
          );
          await query(
            `UPDATE wallets
             SET balance = GREATEST(0, balance - $2::numeric),
                 reward_points = reward_points + 25
             WHERE user_id = $1`,
            [b.user_id, fare]
          );
          if (ride.driver_id) {
            await query(
              `UPDATE drivers
               SET total_trips = total_trips + 1,
                   total_earnings = total_earnings + $2::numeric
               WHERE id = $1`,
              [ride.driver_id, Number((fare * 0.82).toFixed(2))]
            );
          }
        }
      }
      if (b && status === 'cancelled') {
        await query(
          `INSERT INTO payments (booking_id, user_id, amount, payment_type, payment_method, status, reference_note)
           VALUES ($1,$2,0,'refund','demo_wallet','refunded',$3)`,
          [b.id, b.user_id, `Cancelled: ${extra.reason || 'User cancelled'} (No charge in demo mode)`]
        );
      }
      if (extra.lat != null && extra.lng != null) {
        await query('INSERT INTO ride_locations (ride_id, lat, lng) VALUES ($1,$2,$3)', [rideId, extra.lat, extra.lng]);
      }
    }
    return ride;
  }

  const s = getDemoStore();
  const ride = s.rides.find((x) => x.id === rideId);
  if (!ride) return null;
  ride.status = status;
  if (extra.lat != null) ride.current_lat = extra.lat;
  if (extra.lng != null) ride.current_lng = extra.lng;
  if (extra.etaMinutes != null) ride.eta_minutes = extra.etaMinutes;
  if (status === 'in_progress' && !ride.started_at) ride.started_at = nowIso();
  if (status === 'completed') ride.completed_at = nowIso();
  ride.updated_at = nowIso();

  const b = s.bookings.find((x) => x.id === ride.booking_id);
  if (b) {
    b.status = status === 'approaching' ? 'driver_assigned' : status;
    if (extra.reason) b.cancellation_reason = extra.reason;
    if (status === 'completed') {
      b.confirmed_fare = b.confirmed_fare || b.total_estimated_fare;
      // record demo payment & driver earning once
      const existingPay = s.payments.find((p) => p.booking_id === b.id && p.payment_type === 'ride_payment');
      if (!existingPay) {
        s.payments.push({
          id: uuid(),
          booking_id: b.id,
          user_id: b.user_id,
          amount: b.confirmed_fare,
          payment_type: 'ride_payment',
          payment_method: 'demo_wallet',
          status: 'demo_completed',
          reference_note: `Ride ${b.booking_code} completed (Demo Payment)`,
          created_at: nowIso(),
          updated_at: nowIso(),
        });
        const w = s.wallets.find((x) => x.user_id === b.user_id);
        if (w) {
          w.balance = Math.max(0, Number((Number(w.balance) - Number(b.confirmed_fare)).toFixed(2)));
          w.reward_points += 25;
        }
        const drv = s.drivers.find((x) => x.id === ride.driver_id);
        if (drv) {
          drv.total_trips += 1;
          drv.total_earnings = Number((Number(drv.total_earnings) + Number(b.confirmed_fare) * 0.82).toFixed(2));
        }
      }
    }
    if (status === 'cancelled') {
      s.payments.push({
        id: uuid(),
        booking_id: b.id,
        user_id: b.user_id,
        amount: 0,
        payment_type: 'refund',
        payment_method: 'demo_wallet',
        status: 'refunded',
        reference_note: `Cancelled: ${extra.reason || 'User cancelled'} (No charge in demo mode)`,
        created_at: nowIso(),
        updated_at: nowIso(),
      });
    }
    b.updated_at = nowIso();
  }
  if (extra.lat != null && extra.lng != null) {
    s.ride_locations.push({ id: s.ride_locations.length + 1, ride_id: rideId, lat: extra.lat, lng: extra.lng, recorded_at: nowIso() });
  }
  saveDemoStore();
  return ride;
}

export async function createSafetyIncident(data) {
  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO safety_incidents (user_id, ride_id, incident_type, lat, lng, maps_url, message_prepared, status, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [data.userId || null, data.rideId || null, data.incidentType, data.lat ?? null, data.lng ?? null, data.mapsUrl || null, data.messagePrepared || null, data.status || 'active', data.notes || null]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  const row = {
    id: uuid(),
    user_id: data.userId || null,
    ride_id: data.rideId || null,
    incident_type: data.incidentType,
    lat: data.lat ?? null,
    lng: data.lng ?? null,
    maps_url: data.mapsUrl || null,
    message_prepared: data.messagePrepared || null,
    status: data.status || 'active',
    notes: data.notes || null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  s.safety_incidents.push(row);
  saveDemoStore();
  return row;
}

export async function saveReview({ rideId, userId, driverId, rating, safetyRating, behaviorTag, comment, issueReport }) {
  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO reviews (ride_id, user_id, driver_id, rating, safety_rating, behavior_tag, comment, issue_report)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (ride_id, user_id) DO UPDATE
         SET rating = EXCLUDED.rating, safety_rating = EXCLUDED.safety_rating,
             behavior_tag = EXCLUDED.behavior_tag, comment = EXCLUDED.comment, issue_report = EXCLUDED.issue_report
       RETURNING *`,
      [rideId, userId, driverId || null, rating, safetyRating || 5, behaviorTag || 'Polite & Safe', comment || '', issueReport || null]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  let rev = s.reviews.find((x) => x.ride_id === rideId && x.user_id === userId);
  if (rev) {
    rev.rating = rating;
    rev.safety_rating = safetyRating || 5;
    rev.behavior_tag = behaviorTag || 'Polite & Safe';
    rev.comment = comment || '';
    rev.issue_report = issueReport || null;
    rev.updated_at = nowIso();
  } else {
    rev = {
      id: uuid(),
      ride_id: rideId,
      user_id: userId,
      driver_id: driverId || null,
      rating,
      safety_rating: safetyRating || 5,
      behavior_tag: behaviorTag || 'Polite & Safe',
      comment: comment || '',
      issue_report: issueReport || null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    s.reviews.push(rev);
  }
  saveDemoStore();
  return rev;
}

export async function getScheduledRides(userId) {
  if (isPostgresActive()) {
    const r = await query('SELECT * FROM scheduled_rides WHERE user_id = $1 ORDER BY scheduled_for ASC', [userId]);
    return r.rows;
  }
  return getDemoStore()
    .scheduled_rides.filter((x) => x.user_id === userId)
    .sort((a, b) => new Date(a.scheduled_for) - new Date(b.scheduled_for));
}

export async function createScheduledRide(data) {
  if (isPostgresActive()) {
    const r = await query(
      `INSERT INTO scheduled_rides (user_id, pickup_area, pickup_lat, pickup_lng, dest_area, dest_lat, dest_lng, vehicle_type, party_size, scheduled_for)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [data.userId, data.pickupArea, data.pickupLat, data.pickupLng, data.destArea, data.destLat, data.destLng, data.vehicleType, data.partySize, data.scheduledFor]
    );
    return r.rows[0];
  }
  const s = getDemoStore();
  const row = {
    id: uuid(),
    user_id: data.userId,
    pickup_area: data.pickupArea,
    pickup_lat: data.pickupLat,
    pickup_lng: data.pickupLng,
    dest_area: data.destArea,
    dest_lat: data.destLat,
    dest_lng: data.destLng,
    vehicle_type: data.vehicleType,
    party_size: data.partySize,
    scheduled_for: data.scheduledFor,
    reminder_sent: false,
    status: 'scheduled',
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  s.scheduled_rides.push(row);
  saveDemoStore();
  return row;
}

export async function updateScheduledRide(userId, id, updates) {
  if (isPostgresActive()) {
    const r = await query(
      `UPDATE scheduled_rides
       SET scheduled_for = COALESCE($3, scheduled_for),
           vehicle_type = COALESCE($4, vehicle_type),
           party_size = COALESCE($5, party_size),
           status = COALESCE($6, status)
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [id, userId, updates.scheduledFor || null, updates.vehicleType || null, updates.partySize || null, updates.status || null]
    );
    return r.rows[0] || null;
  }
  const s = getDemoStore();
  const row = s.scheduled_rides.find((x) => x.id === id && x.user_id === userId);
  if (!row) return null;
  if (updates.scheduledFor) row.scheduled_for = updates.scheduledFor;
  if (updates.vehicleType) row.vehicle_type = updates.vehicleType;
  if (updates.partySize) row.party_size = updates.partySize;
  if (updates.status) row.status = updates.status;
  row.updated_at = nowIso();
  saveDemoStore();
  return row;
}

export async function getDriverDashboardData(userId) {
  if (isPostgresActive()) {
    const dRes = await query(
      `SELECT d.*, u.full_name, u.email, u.phone, v.id AS vehicle_id, v.vehicle_type, v.model_name, v.plate_number, v.capacity, v.eco_rating
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN vehicles v ON v.driver_id = d.id
       WHERE d.user_id = $1 LIMIT 1`,
      [userId]
    );
    const driver = dRes.rows[0];
    if (!driver) return null;
    const ridesRes = await query(
      `SELECT r.*, b.booking_code, b.pickup_area, b.dest_area, b.party_size, b.total_estimated_fare,
              b.confirmed_fare, b.passenger_name, b.passenger_phone, b.share_location_consent,
              b.pickup_lat, b.pickup_lng, b.dest_lat, b.dest_lng
       FROM rides r
       JOIN bookings b ON b.id = r.booking_id
       WHERE r.driver_id = $1 OR r.status = 'searching'
       ORDER BY r.created_at DESC LIMIT 25`,
      [driver.id]
    );
    return { driver, rides: ridesRes.rows };
  }
  const s = getDemoStore();
  const d = s.drivers.find((x) => x.user_id === userId);
  if (!d) return null;
  const u = s.users.find((x) => x.id === userId);
  const v = s.vehicles.find((x) => x.driver_id === d.id);
  const rides = s.rides
    .filter((r) => r.driver_id === d.id || r.status === 'searching')
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((r) => {
      const b = s.bookings.find((x) => x.id === r.booking_id);
      return {
        ...r,
        booking_code: b?.booking_code,
        pickup_area: b?.pickup_area,
        dest_area: b?.dest_area,
        party_size: b?.party_size,
        total_estimated_fare: b?.total_estimated_fare,
        confirmed_fare: b?.confirmed_fare,
        passenger_name: b?.passenger_name,
        passenger_phone: b?.share_location_consent ? b?.passenger_phone : 'Protected',
        pickup_lat: b?.pickup_lat,
        pickup_lng: b?.pickup_lng,
        dest_lat: b?.dest_lat,
        dest_lng: b?.dest_lng,
      };
    });
  return {
    driver: {
      ...d,
      full_name: u?.full_name,
      email: u?.email,
      phone: u?.phone,
      vehicle_id: v?.id,
      vehicle_type: v?.vehicle_type,
      model_name: v?.model_name,
      plate_number: v?.plate_number,
      capacity: v?.capacity,
      eco_rating: v?.eco_rating,
    },
    rides,
  };
}

export async function toggleDriverOnline(userId, isOnline) {
  if (isPostgresActive()) {
    const r = await query('UPDATE drivers SET is_online = $2 WHERE user_id = $1 RETURNING *', [userId, Boolean(isOnline)]);
    return r.rows[0];
  }
  const s = getDemoStore();
  const d = s.drivers.find((x) => x.user_id === userId);
  if (!d) return null;
  d.is_online = Boolean(isOnline);
  d.updated_at = nowIso();
  saveDemoStore();
  return d;
}

export async function getAdminOverview() {
  if (isPostgresActive()) {
    const [users, drivers, bookings, vehicles, incidents, reviews] = await Promise.all([
      query('SELECT id, full_name, email, phone, role, is_active, created_at FROM users ORDER BY created_at DESC'),
      query(`SELECT d.*, u.full_name, u.email, u.phone, v.model_name, v.vehicle_type, v.plate_number
             FROM drivers d JOIN users u ON d.user_id = u.id LEFT JOIN vehicles v ON v.driver_id = d.id ORDER BY d.created_at DESC`),
      query('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100'),
      query('SELECT * FROM vehicles ORDER BY vehicle_type'),
      query('SELECT * FROM safety_incidents ORDER BY created_at DESC LIMIT 50'),
      query(`SELECT rv.*, u.full_name AS user_name FROM reviews rv LEFT JOIN users u ON rv.user_id = u.id ORDER BY rv.created_at DESC LIMIT 50`),
    ]);
    return buildAdminSummary(users.rows, drivers.rows, bookings.rows, vehicles.rows, incidents.rows, reviews.rows);
  }
  const s = getDemoStore();
  const drivers = s.drivers.map((d) => {
    const u = s.users.find((x) => x.id === d.user_id);
    const v = s.vehicles.find((x) => x.driver_id === d.id);
    return { ...d, full_name: u?.full_name, email: u?.email, phone: u?.phone, model_name: v?.model_name, vehicle_type: v?.vehicle_type, plate_number: v?.plate_number };
  });
  const reviews = s.reviews.map((rv) => ({
    ...rv,
    user_name: s.users.find((u) => u.id === rv.user_id)?.full_name || 'User',
  }));
  return buildAdminSummary(s.users.map(publicUser), drivers, s.bookings, s.vehicles, s.safety_incidents, reviews);
}

function buildAdminSummary(users, drivers, bookings, vehicles, incidents, reviews) {
  const activeRides = bookings.filter((b) => ['searching', 'matched', 'confirmed', 'driver_assigned', 'in_progress'].includes(b.status)).length;
  const completedRides = bookings.filter((b) => b.status === 'completed').length;
  const cancelledRides = bookings.filter((b) => b.status === 'cancelled').length;
  const sharedRides = bookings.filter((b) => b.is_shared).length;
  const revenue = bookings
    .filter((b) => b.status === 'completed')
    .reduce((acc, b) => acc + Number(b.confirmed_fare || b.total_estimated_fare || 0), 0);

  const vehicleDistMap = {};
  for (const v of vehicles) {
    vehicleDistMap[v.vehicle_type] = (vehicleDistMap[v.vehicle_type] || 0) + 1;
  }
  const vehicleDistribution = Object.entries(vehicleDistMap).map(([name, count]) => ({
    name: name.toUpperCase(),
    count,
  }));

  return {
    metrics: {
      totalUsers: users.length,
      totalDrivers: drivers.length,
      totalBookings: bookings.length,
      activeRides,
      completedRides,
      cancelledRides,
      sharedRides,
      revenue: Math.round(revenue),
    },
    vehicleDistribution,
    users,
    drivers,
    bookings,
    vehicles,
    incidents,
    reviews,
  };
}

export async function updateDriverVerification(driverId, status) {
  if (isPostgresActive()) {
    const r = await query('UPDATE drivers SET verification_status = $2 WHERE id = $1 RETURNING *', [driverId, status]);
    return r.rows[0] || null;
  }
  const s = getDemoStore();
  const d = s.drivers.find((x) => x.id === driverId);
  if (!d) return null;
  d.verification_status = status;
  d.updated_at = nowIso();
  saveDemoStore();
  return d;
}

export async function resolveSafetyIncident(incidentId, status) {
  if (isPostgresActive()) {
    const r = await query('UPDATE safety_incidents SET status = $2 WHERE id = $1 RETURNING *', [incidentId, status]);
    return r.rows[0] || null;
  }
  const s = getDemoStore();
  const inc = s.safety_incidents.find((x) => x.id === incidentId);
  if (!inc) return null;
  inc.status = status;
  inc.updated_at = nowIso();
  saveDemoStore();
  return inc;
}
