const nodemailer = require('nodemailer');
const env = require('../config/env');

let cachedTransporter = null;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
    return cachedTransporter;
  }

  // Fallback to Ethereal test SMTP when real SMTP credentials are not configured
  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    return cachedTransporter;
  } catch (err) {
    console.warn('[Email] Ethereal unavailable (offline):', err.message);
    return null;
  }
}

async function sendBookingConfirmationEmail({
  toEmail,
  passengerName,
  bookingCode,
  pickupAddress,
  destinationAddress,
  driverName,
  driverPhone,
  vehicleType,
  vehicleModel,
  vehicleReg,
  estimatedFare,
  otp,
}) {
  const subject = `Ride Circle Booking Confirmed (${bookingCode}) – Your Ride OTP: ${otp}`;
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #d1e9eb; border-radius: 12px; overflow: hidden;">
      <div style="background: #0d5c63; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">Ride Circle – Booking Confirmed</h2>
        <p style="margin: 4px 0 0; opacity: 0.9; font-size: 13px;">Booking ID: ${bookingCode}</p>
      </div>
      <div style="padding: 24px; background: #ffffff; color: #1f2933;">
        <p>Hello <strong>${passengerName}</strong>,</p>
        <p>Your ride has been accepted by a verified Ride Circle driver. Share the OTP below with your driver at pickup to start your trip:</p>
        <div style="background: #e6f7f8; border: 1px solid #80d8de; border-radius: 10px; padding: 16px; text-align: center; margin: 18px 0;">
          <div style="font-size: 12px; color: #0d5c63; text-transform: uppercase; letter-spacing: 1px;">Your Verification OTP</div>
          <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #0d5c63; margin-top: 6px;">${otp}</div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #52606d;">Pickup:</td><td style="padding: 6px 0; font-weight: 600;">${pickupAddress}</td></tr>
          <tr><td style="padding: 6px 0; color: #52606d;">Destination:</td><td style="padding: 6px 0; font-weight: 600;">${destinationAddress}</td></tr>
          <tr><td style="padding: 6px 0; color: #52606d;">Driver:</td><td style="padding: 6px 0; font-weight: 600;">${driverName} (${driverPhone})</td></tr>
          <tr><td style="padding: 6px 0; color: #52606d;">Vehicle:</td><td style="padding: 6px 0; font-weight: 600;">${vehicleType} – ${vehicleModel} (${vehicleReg})</td></tr>
          <tr><td style="padding: 6px 0; color: #52606d;">Estimated Fare:</td><td style="padding: 6px 0; font-weight: 700; color: #0d5c63;">₹${estimatedFare}</td></tr>
        </table>
      </div>
    </div>
  `;

  try {
    const transporter = await getTransporter();
    if (!transporter) {
      return { sent: false, mode: 'disabled_offline', previewUrl: null };
    }
    const info = await transporter.sendMail({
      from: env.smtpFrom,
      to: toEmail,
      subject,
      html,
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    if (previewUrl) {
      console.log(`[Email] Ethereal preview for ${bookingCode}: ${previewUrl}`);
    }
    return { sent: true, messageId: info.messageId, previewUrl };
  } catch (err) {
    console.warn('[Email] Failed to send confirmation email:', err.message);
    return { sent: false, error: err.message, previewUrl: null };
  }
}

module.exports = {
  sendBookingConfirmationEmail,
};
