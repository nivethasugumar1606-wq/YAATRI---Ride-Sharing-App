const bcrypt = require('bcryptjs');
const prisma = require('../src/config/db');
const { generateOrUpdateMembershipCard } = require('../src/services/membershipService');

async function seed() {
  console.log('Seeding Ride Circle database...');

  // 1. Pricing Rules
  await prisma.pricingRule.upsert({
    where: { vehicleType: 'CAR' },
    update: { ratePerKm: 80, sharedDiscountFactor: 0.8 },
    create: { vehicleType: 'CAR', ratePerKm: 80, baseFare: 0, sharedDiscountFactor: 0.8 },
  });
  await prisma.pricingRule.upsert({
    where: { vehicleType: 'AUTO' },
    update: { ratePerKm: 50, sharedDiscountFactor: 0.8 },
    create: { vehicleType: 'AUTO', ratePerKm: 50, baseFare: 0, sharedDiscountFactor: 0.8 },
  });

  // 2. Admin User
  const adminHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@ridecircle.app' },
    update: {},
    create: {
      email: 'admin@ridecircle.app',
      phone: '9000000001',
      passwordHash: adminHash,
      fullName: 'Ride Circle Verification Admin',
      role: 'ADMIN',
    },
  });

  // 3. Verified Sample Driver
  const driverHash = await bcrypt.hash('Driver@123', 10);
  const driverUser = await prisma.user.upsert({
    where: { email: 'driver@ridecircle.app' },
    update: {},
    create: {
      email: 'driver@ridecircle.app',
      phone: '9876543210',
      passwordHash: driverHash,
      fullName: 'Arjun Nair',
      role: 'DRIVER',
    },
  });

  let driver = await prisma.driver.findUnique({ where: { userId: driverUser.id } });
  if (!driver) {
    driver = await prisma.driver.create({
      data: {
        userId: driverUser.id,
        uniqueDriverId: 'RC-DRV-482910',
        dob: '1992-06-15',
        gender: 'Male',
        address: 'Indiranagar, Bengaluru, Karnataka',
        isOnline: false,
        currentLat: 12.9716,
        currentLng: 77.5946,
        totalRides: 2,
        completedRides: 2,
        totalEarnings: 1480,
        totalDistanceKm: 18.5,
        averageRating: 4.9,
        accountStatus: 'ACTIVE',
        verificationStatus: 'VERIFIED',
      },
    });

    await prisma.vehicle.create({
      data: {
        driverId: driver.id,
        vehicleType: 'CAR',
        registrationNumber: 'KA01AB4829',
        model: 'Honda City ZX',
        color: 'Pearl White',
        totalSeats: 4,
        availableSeats: 4,
      },
    });

    await prisma.driverVerification.create({
      data: {
        driverId: driver.id,
        overallStatus: 'VERIFIED',
        aadhaarProviderStatus: 'VERIFIED',
        adminNotes: 'Seeded verified driver account',
        verifiedAt: new Date(),
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
  }
  await generateOrUpdateMembershipCard(driver.id);

  // 4. Sample Passengers
  const passHash = await bcrypt.hash('Passenger@123', 10);
  const samplePassengers = [
    { email: 'ananya@passenger.app', phone: '9811111111', fullName: 'Ananya Sharma' },
    { email: 'rohan@passenger.app', phone: '9822222222', fullName: 'Rohan Verma' },
    { email: 'meera@passenger.app', phone: '9833333333', fullName: 'Meera Krishnan' },
  ];

  const passengerProfiles = [];
  for (const p of samplePassengers) {
    const u = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: {
        email: p.email,
        phone: p.phone,
        passwordHash: passHash,
        fullName: p.fullName,
        role: 'PASSENGER',
        passengerProfile: { create: {} },
      },
      include: { passengerProfile: true },
    });
    passengerProfiles.push({ ...u.passengerProfile, user: u });
  }

  // 5. Seed 2 historical completed rides for dashboard/history visualization
  const existingHist = await prisma.rideHistory.count({ where: { driverId: driver.id } });
  if (existingHist === 0 && passengerProfiles.length > 0) {
    const p1 = passengerProfiles[0];
    const req1 = await prisma.rideRequest.create({
      data: {
        passengerId: p1.id,
        vehicleType: 'CAR',
        pickupAddress: 'MG Road Metro Station, Bengaluru',
        pickupLat: 12.9756,
        pickupLng: 77.6066,
        destinationAddress: 'Koramangala 4th Block, Bengaluru',
        destinationLat: 12.9352,
        destinationLng: 77.6245,
        seatsRequired: 1,
        estimatedDistanceKm: 8.5,
        estimatedDurationMin: 22,
        estimatedFare: 680,
        status: 'ACCEPTED',
        assignedDriverId: driver.id,
      },
    });
    const b1 = await prisma.booking.create({
      data: {
        bookingCode: 'RC-910201',
        rideRequestId: req1.id,
        passengerId: p1.id,
        driverId: driver.id,
        vehicleType: 'CAR',
        seatsBooked: 1,
        pickupAddress: req1.pickupAddress,
        pickupLat: req1.pickupLat,
        pickupLng: req1.pickupLng,
        destinationAddress: req1.destinationAddress,
        destinationLat: req1.destinationLat,
        destinationLng: req1.destinationLng,
        baseDistanceKm: 8.5,
        estimatedFare: 680,
        finalFare: 680,
        status: 'COMPLETED',
        completedAt: new Date(Date.now() - 86400000),
      },
    });
    await prisma.rideHistory.create({
      data: {
        bookingId: b1.id,
        driverId: driver.id,
        passengerId: p1.id,
        bookingCode: 'RC-910201',
        passengerName: p1.user.fullName,
        vehicleType: 'CAR',
        pickupAddress: req1.pickupAddress,
        destinationAddress: req1.destinationAddress,
        distanceKm: 8.5,
        fare: 680,
        status: 'COMPLETED',
        rideDate: new Date(Date.now() - 86400000),
        completedAt: new Date(Date.now() - 86400000),
      },
    });
    await prisma.driverEarning.create({
      data: {
        driverId: driver.id,
        bookingId: b1.id,
        amount: 680,
        platformFee: 0,
        netEarning: 680,
        earnedAt: new Date(Date.now() - 86400000),
      },
    });
  }

  console.log('Seed completed successfully.');
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
