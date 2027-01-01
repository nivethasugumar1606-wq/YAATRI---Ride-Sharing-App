const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const prisma = require('../config/db');

function maskVehicleReg(reg) {
  const clean = String(reg || '').trim();
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

async function generateOrUpdateMembershipCard(driverId) {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    include: { user: true, vehicle: true, membershipCard: true },
  });

  if (!driver) throw new Error('Driver not found');

  const cardNumber =
    driver.membershipCard?.cardNumber ||
    `RC-MEM-${new Date().getFullYear()}-${driver.uniqueDriverId.slice(-4)}`;

  const maskedVehicleReg = maskVehicleReg(driver.vehicle?.registrationNumber || 'N/A');
  const registrationDate = driver.membershipCard?.registrationDate || driver.createdAt;
  const expiresAt =
    driver.membershipCard?.expiresAt ||
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  const membershipStatus =
    driver.accountStatus === 'SUSPENDED'
      ? 'SUSPENDED'
      : driver.verificationStatus === 'VERIFIED' && driver.accountStatus === 'ACTIVE'
      ? 'ACTIVE'
      : 'PENDING';

  const qrPayload = JSON.stringify({
    platform: 'Ride Circle',
    uniqueDriverId: driver.uniqueDriverId,
    cardNumber,
    driverName: driver.user.fullName,
    vehicleType: driver.vehicle?.vehicleType || 'CAR',
    verificationStatus: driver.verificationStatus,
    membershipStatus,
  });

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    color: { dark: '#0d5c63', light: '#ffffff' },
    width: 240,
    margin: 1,
  });

  const card = await prisma.membershipCard.upsert({
    where: { driverId: driver.id },
    update: {
      driverName: driver.user.fullName,
      vehicleType: driver.vehicle?.vehicleType || 'CAR',
      maskedVehicleReg,
      verificationStatus: driver.verificationStatus,
      membershipStatus,
      qrPayload,
      qrDataUrl,
    },
    create: {
      driverId: driver.id,
      cardNumber,
      uniqueDriverId: driver.uniqueDriverId,
      driverName: driver.user.fullName,
      vehicleType: driver.vehicle?.vehicleType || 'CAR',
      maskedVehicleReg,
      verificationStatus: driver.verificationStatus,
      membershipStatus,
      registrationDate,
      expiresAt,
      qrPayload,
      qrDataUrl,
    },
  });

  return card;
}

function buildMembershipCardPdfStream(card, driver) {
  const doc = new PDFDocument({ size: [460, 290], margin: 24 });

  // Aqua & White Premium Card Layout
  doc.rect(0, 0, 460, 290).fill('#e6f7f8');
  doc.roundedRect(14, 14, 432, 262, 14).fillAndStroke('#ffffff', '#80d8de');

  // Header band
  doc.roundedRect(14, 14, 432, 54, 14).fill('#0d5c63');
  doc.rect(14, 45, 432, 23).fill('#0d5c63');

  doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold').text('RIDE CIRCLE', 30, 28);
  doc.fontSize(10).font('Helvetica').text('OFFICIAL DRIVER MEMBERSHIP CARD', 30, 48);

  // Status badge
  doc.fillColor('#e6f7f8').fontSize(10).font('Helvetica-Bold').text(card.membershipStatus, 355, 34, {
    width: 75,
    align: 'right',
  });

  // Details
  doc.fillColor('#1f2933').fontSize(15).font('Helvetica-Bold').text(card.driverName, 30, 86);
  doc.fillColor('#52606d').fontSize(10).font('Helvetica').text(`Driver ID: ${card.uniqueDriverId}`, 30, 108);
  doc.text(`Card No: ${card.cardNumber}`, 30, 124);
  doc.text(`Vehicle: ${card.vehicleType} (${card.maskedVehicleReg})`, 30, 144);
  doc.text(`Verification: ${card.verificationStatus}`, 30, 162);
  doc.text(`Registered: ${new Date(card.registrationDate).toLocaleDateString()}`, 30, 180);
  doc.text(`Valid Until: ${new Date(card.expiresAt).toLocaleDateString()}`, 30, 198);

  // QR Code image
  if (card.qrDataUrl) {
    const base64 = card.qrDataUrl.replace(/^data:image\/png;base64,/, '');
    doc.image(Buffer.from(base64, 'base64'), 315, 92, { width: 110, height: 110 });
  }

  doc.fillColor('#0d5c63').fontSize(8).text('Scan QR to verify driver authenticity on Ride Circle', 285, 210, {
    width: 150,
    align: 'center',
  });

  doc.end();
  return doc;
}

module.exports = {
  generateOrUpdateMembershipCard,
  buildMembershipCardPdfStream,
  maskVehicleReg,
};
