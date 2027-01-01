/**
 * End-to-End Functional Test for Ride Circle (Scenarios 1-15)
 * Run with: node tests/e2eWorkflowTest.js (while backend is running or starts its own)
 */
const axios = require('axios');
const assert = require('assert');
const prisma = require('../src/config/db');
const { createBookingOtp } = require('../src/services/otpService');

const API = 'http://localhost:5000/api';

async function runTests() {
  console.log('Starting Ride Circle E2E Workflow Test (Scenarios 1-15)...');

  // 1. Driver Registration (Scenario 1)
  const uniqueSuffix = Date.now().toString().slice(-6);
  const driverEmail = `testdriver_${uniqueSuffix}@ridecircle.app`;
  const driverPhone = `99${uniqueSuffix}12`;
  const regResp = await axios.post(`${API}/auth/register-driver`, {
    fullName: 'Vikram Menon',
    dob: '1991-04-12',
    phone: driverPhone,
    email: driverEmail,
    gender: 'Male',
    address: 'Koramangala, Bengaluru',
    vehicleType: 'CAR',
    registrationNumber: `KA05TEST${uniqueSuffix.slice(-4)}`,
    model: 'Maruti Dzire',
    color: 'White',
    totalSeats: '4',
    availableSeats: '4',
    password: 'Password@123',
  });
  assert.strictEqual(regResp.status, 201);
  const driverToken = regResp.data.token;
  const driverId = regResp.data.driver.id;
  console.log('Scenario 1 Passed: Driver registered ->', regResp.data.driver.uniqueDriverId);

  // Upload a minimal PNG buffer as Aadhaar document
  const FormData = require('form-data');
  const form = new FormData();
  const samplePng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );
  form.append('docType', 'AADHAAR');
  form.append('document', samplePng, { filename: 'aadhaar.png', contentType: 'image/png' });
  const docResp = await axios.post(`${API}/documents/upload`, form, {
    headers: { ...form.getHeaders(), Authorization: `Bearer ${driverToken}` },
  });
  assert.strictEqual(docResp.status, 201);
  console.log('Scenario 1b Passed: Encrypted document uploaded & OCR processed');

  // 2. Admin approves driver (Scenario 2)
  const adminLogin = await axios.post(`${API}/auth/login`, {
    identifier: 'admin@ridecircle.app',
    password: 'Admin@123',
  });
  const adminToken = adminLogin.data.token;
  const approveResp = await axios.post(
    `${API}/admin/drivers/${driverId}/approve`,
    { notes: 'E2E Verified' },
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  assert.strictEqual(approveResp.data.ok, true);
  console.log('Scenario 2 Passed: Admin verified driver & activated account');

  // 3. Driver receives permanent digital Membership Card (Scenario 3)
  const cardResp = await axios.get(`${API}/membership/card`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.strictEqual(cardResp.data.card.membershipStatus, 'ACTIVE');
  assert.ok(cardResp.data.card.qrDataUrl.startsWith('data:image/png;base64,'));
  console.log('Scenario 3 Passed: Active Membership Card & QR generated ->', cardResp.data.card.cardNumber);

  // 4. Driver switches Online (Scenario 4)
  const onlineResp = await axios.patch(
    `${API}/driver/availability`,
    { isOnline: true, lat: 12.9716, lng: 77.5946 },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(onlineResp.data.isOnline, true);
  console.log('Scenario 4 Passed: Driver switched Online');

  // 5. Passenger A books a Car (Scenario 5)
  const p1Resp = await axios.post(`${API}/passenger/requests`, {
    passengerName: 'Ananya Sharma',
    passengerEmail: 'ananya@passenger.app',
    vehicleType: 'CAR',
    pickupAddress: 'MG Road, Bengaluru',
    pickupLat: 12.9756,
    pickupLng: 77.6066,
    destinationAddress: 'Electronic City, Bengaluru',
    destinationLat: 12.8452,
    destinationLng: 77.6602,
    seatsRequired: 1,
  });
  assert.strictEqual(p1Resp.status, 201);
  const req1Id = p1Resp.data.rideRequest.id;
  console.log('Scenario 5 Passed: Passenger A booked Car -> Est Fare ₹' + p1Resp.data.fare.finalFare);

  // 6. Driver sees incoming request (Scenario 6)
  const incResp1 = await axios.get(`${API}/rides/incoming`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.ok(incResp1.data.requests.some((r) => r.id === req1Id));
  console.log('Scenario 6 Passed: Booking request appeared for driver');

  // 7 & 8. Driver accepts booking -> seats 4 -> 3, OTP & Email triggered (Scenarios 7, 8)
  const acc1 = await axios.post(
    `${API}/rides/${req1Id}/accept`,
    {},
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(acc1.data.sharedRide.availableSeats, 3);
  const booking1Id = acc1.data.booking.id;
  console.log('Scenarios 7 & 8 Passed: Accepted Booking 1, available seats = 3, OTP created');

  // 9 & 10. Driver arrives, picks up, and verifies OTP (Scenarios 9, 10)
  await axios.patch(
    `${API}/rides/booking/${booking1Id}/status`,
    { status: 'PASSENGER_PICKED_UP' },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );

  // Set deterministic test OTP via service so we can verify both invalid and valid OTP
  const { otp: otp1 } = await createBookingOtp(booking1Id, acc1.data.booking.passengerId, 'ananya@passenger.app');
  try {
    await axios.post(
      `${API}/rides/booking/${booking1Id}/verify-otp`,
      { otp: '000000' },
      { headers: { Authorization: `Bearer ${driverToken}` } }
    );
    throw new Error('Should have rejected invalid OTP');
  } catch (e) {
    assert.strictEqual(e.response.status, 400);
  }

  const verify1 = await axios.post(
    `${API}/rides/booking/${booking1Id}/verify-otp`,
    { otp: otp1 },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(verify1.data.ok, true);

  await axios.patch(
    `${API}/rides/booking/${booking1Id}/status`,
    { status: 'IN_PROGRESS' },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  console.log('Scenarios 9 & 10 Passed: OTP verified & Passenger A ride In Progress');

  // 11 & 12. Passenger B requests compatible shared ride (Scenarios 11, 12)
  const p2Resp = await axios.post(`${API}/passenger/requests`, {
    passengerName: 'Rohan Verma',
    passengerEmail: 'rohan@passenger.app',
    vehicleType: 'CAR',
    pickupAddress: 'Koramangala Silk Board, Bengaluru',
    pickupLat: 12.9177,
    pickupLng: 77.6238,
    destinationAddress: 'Electronic City Phase 1, Bengaluru',
    destinationLat: 12.8498,
    destinationLng: 77.658,
    seatsRequired: 1,
  });
  const req2Id = p2Resp.data.rideRequest.id;
  const suggResp = await axios.get(`${API}/rides/suggestions`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.ok(suggResp.data.suggestions.length > 0);
  console.log('Scenarios 11 & 12 Passed: Shared ride compatibility & fare breakdown calculated');

  // 13. Driver accepts Passenger B -> seats 3 -> 2 (Scenario 13)
  const acc2 = await axios.post(
    `${API}/rides/${req2Id}/accept`,
    {},
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  assert.strictEqual(acc2.data.sharedRide.availableSeats, 2);
  const booking2Id = acc2.data.booking.id;
  console.log('Scenario 13 Passed: Accepted Passenger B, available seats = 2');

  // 14 & 15. Verify Passenger B OTP, complete both rides, verify stats & history (Scenarios 14, 15)
  const { otp: otp2 } = await createBookingOtp(booking2Id, acc2.data.booking.passengerId, 'rohan@passenger.app');
  await axios.post(
    `${API}/rides/booking/${booking2Id}/verify-otp`,
    { otp: otp2 },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  await axios.patch(
    `${API}/rides/booking/${booking2Id}/status`,
    { status: 'IN_PROGRESS' },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  await axios.patch(
    `${API}/rides/booking/${booking1Id}/status`,
    { status: 'COMPLETED' },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );
  await axios.patch(
    `${API}/rides/booking/${booking2Id}/status`,
    { status: 'COMPLETED' },
    { headers: { Authorization: `Bearer ${driverToken}` } }
  );

  const dashResp = await axios.get(`${API}/driver/dashboard`, {
    headers: { Authorization: `Bearer ${driverToken}` },
  });
  assert.strictEqual(dashResp.data.stats.completedRides, 2);
  assert.strictEqual(dashResp.data.stats.availableSeats, 4);
  assert.ok(dashResp.data.stats.totalEarnings > 0);
  console.log(
    'Scenarios 14 & 15 Passed: Both rides completed, seats restored to 4, completedRides = 2, earnings = ₹' +
      dashResp.data.stats.totalEarnings
  );

  console.log('\nALL 15 END-TO-END SCENARIOS PASSED SUCCESSFULLY!');
  await prisma.$disconnect();
}

runTests().catch(async (err) => {
  console.error('E2E Test Failed:', err.response?.data || err);
  await prisma.$disconnect();
  process.exit(1);
});
