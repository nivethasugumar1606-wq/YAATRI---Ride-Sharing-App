/**
 * YAATRI Integrated Passenger + Driver Workflow Test (Phase 10)
 */
const axios = require('axios');
const assert = require('assert');
const prisma = require('../src/config/db');
const { createBookingOtp } = require('../src/services/otpService');

const API = 'http://localhost:5000/api';

async function runIntegrationTest() {
  console.log('Starting YAATRI Passenger + Driver Integration Test...');

  // 1. Driver login & go Online
  const drvLogin = await axios.post(`${API}/auth/login`, {
    identifier: 'driver@ridecircle.app',
    password: 'Driver@123',
  });
  const driverToken = drvLogin.data.token;
  await axios.patch(
    `${API}/driver/availability`,
    { isOnline: true, lat: 11.0168, lng: 76.9558 },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  console.log('1. Driver logged in & Online');

  // 2. Passenger 1 signup & book Car via /api/rides/book
  const ts = Date.now().toString().slice(-6);
  const p1Signup = await axios.post(`${API}/auth/signup`, {
    name: 'Passenger One',
    email: `p1_${ts}@yaatri.app`,
    phone: `91${ts}01`,
    password: 'Password@123',
  });
  const p1Token = p1Signup.data.token;

  const quote1 = await axios.post(`${API}/rides/quote`, {
    pickupCoords: { lat: 11.0183, lng: 76.9685 },
    destCoords: { lat: 11.03, lng: 77.0434 },
    partySize: 1,
  });
  assert.ok(quote1.data.distanceKm > 0);

  const book1 = await axios.post(
    `${API}/rides/book`,
    {
      vehicleMode: 'car',
      partySize: 1,
      pickupArea: 'Gandhipuram',
      pickupCoords: { lat: 11.0183, lng: 76.9685 },
      destArea: 'Airport',
      destCoords: { lat: 11.03, lng: 77.0434 },
    },
    { headers: { Authorization: `Bearer ${p1Token}` } }
  );
  const p1ReqId = book1.data.ride.id;
  const p1Tracking = book1.data.ride.tracking_token;
  console.log('2. Passenger 1 booked Car:', p1Tracking, 'Est Fare ₹' + book1.data.ride.estimated_fare);

  // 3. Driver sees Passenger 1 in /rides/incoming & accepts
  const inc1 = await axios.get(`${API}/rides/incoming`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.ok(inc1.data.requests.some((r) => r.id === p1ReqId));

  const acc1 = await axios.post(
    `${API}/rides/${p1ReqId}/accept`,
    {},
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(acc1.data.sharedRide.availableSeats, 3);
  const booking1Id = acc1.data.booking.id;
  const sharedRideId = acc1.data.sharedRide.id;
  console.log('3. Driver accepted Passenger 1 -> Available seats: 3');

  // 4. Passenger 1 tracks ride via /api/rides/track/:token
  const track1 = await axios.get(`${API}/rides/track/${p1Tracking}`);
  assert.strictEqual(track1.data.status, 'accepted');
  assert.ok(track1.data.driver?.name);
  assert.strictEqual(track1.data.availableSeats, 3);

  // 5. Passenger 2 signup, finds shared ride via /api/rides/matches, and joins
  const p2Signup = await axios.post(`${API}/auth/signup`, {
    name: 'Passenger Two',
    email: `p2_${ts}@yaatri.app`,
    phone: `92${ts}02`,
    password: 'Password@123',
  });
  const p2Token = p2Signup.data.token;

  const matches = await axios.post(`${API}/rides/matches`, {
    pickupArea: 'Peelamedu',
    pickupCoords: { lat: 11.024, lng: 77.002 },
    destArea: 'Sitra',
    destCoords: { lat: 11.032, lng: 77.038 },
    partySize: 1,
    vehicleMode: 'car',
  });
  assert.ok(matches.data.matches.length > 0);
  const match = matches.data.matches.find((m) => m.sharedRideId === sharedRideId);
  assert.ok(match, 'Should match the active shared ride');

  const book2 = await axios.post(
    `${API}/rides/book`,
    {
      vehicleMode: 'car',
      partySize: 1,
      pickupArea: 'Peelamedu',
      pickupCoords: { lat: 11.024, lng: 77.002 },
      destArea: 'Sitra',
      destCoords: { lat: 11.032, lng: 77.038 },
      sharedRideId,
    },
    { headers: { Authorization: `Bearer ${p2Token}` } }
  );
  const p2ReqId = book2.data.ride.id;
  const p2Tracking = book2.data.ride.tracking_token;
  console.log('4. Passenger 2 requested to join shared ride:', p2Tracking, 'Individual Fare ₹' + book2.data.ride.estimated_fare);

  // 6. Driver accepts Passenger 2 -> Available seats: 2
  const acc2 = await axios.post(
    `${API}/rides/${p2ReqId}/accept`,
    {},
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(acc2.data.sharedRide.availableSeats, 2);
  const booking2Id = acc2.data.booking.id;
  console.log('5. Driver accepted Passenger 2 -> Available seats: 2');

  // Verify separate booking records & separate fares
  assert.notStrictEqual(booking1Id, booking2Id);
  assert.notStrictEqual(acc1.data.booking.finalFare, acc2.data.booking.finalFare);

  // 7. Verify both pickups in Driver management, verify OTPs, start & complete both rides
  const mgmt = await axios.get(`${API}/rides/management`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.strictEqual(mgmt.data.activeSharedRide.bookings.length, 2);

  for (const b of [acc1.data.booking, acc2.data.booking]) {
    const { otp } = await createBookingOtp(b.id, b.passengerId, 'test@yaatri.app');
    await axios.post(
      `${API}/rides/booking/${b.id}/verify-otp`,
      { otp },
      { headers: { Authorization: `Bearer ${driverToken}` } }
    );
    await axios.patch(
      `${API}/rides/booking/${b.id}/status`,
      { status: 'IN_PROGRESS' },
      { headers: { Authorization: `Bearer ${driverToken}` } }
    );
    await axios.patch(
      `${API}/rides/booking/${b.id}/status`,
      { status: 'COMPLETED' },
      { headers: { Authorization: `Bearer ${driverToken}` } }
    );
  }

  const finalTrack1 = await axios.get(`${API}/rides/track/${p1Tracking}`);
  const finalTrack2 = await axios.get(`${API}/rides/track/${p2Tracking}`);
  assert.strictEqual(finalTrack1.data.status, 'completed');
  assert.strictEqual(finalTrack2.data.status, 'completed');

  const dash = await axios.get(`${API}/driver/dashboard`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.strictEqual(dash.data.stats.availableSeats, 4);
  console.log('6. Both rides completed, seats restored to 4/4, tracking synced!');

  console.log('\nALL YAATRI PASSENGER + DRIVER INTEGRATION CHECKS PASSED!');
  await prisma.$disconnect();
}

runIntegrationTest().catch(async (err) => {
  console.error('Integration Test Failed:', err.response?.data || err);
  await prisma.$disconnect();
  process.exit(1);
});
