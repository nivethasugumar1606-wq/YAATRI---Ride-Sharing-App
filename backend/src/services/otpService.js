const crypto = require('crypto');
const prisma = require('../config/db');

function generateNumericOtp(length = 6) {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(crypto.randomInt(min, max + 1));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

async function createBookingOtp(bookingId, passengerId, sentToEmail) {
  const otp = generateNumericOtp(6);
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes expiry

  await prisma.otpVerification.upsert({
    where: { bookingId },
    update: {
      otpHash,
      expiresAt,
      attempts: 0,
      isVerified: false,
      verifiedAt: null,
      sentToEmail,
    },
    create: {
      bookingId,
      passengerId,
      otpHash,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      isVerified: false,
      sentToEmail,
    },
  });

  return { otp, expiresAt };
}

async function verifyBookingOtp(bookingId, submittedOtp) {
  const record = await prisma.otpVerification.findUnique({ where: { bookingId } });
  if (!record) {
    return { ok: false, error: 'OTP record not found for this booking' };
  }
  if (record.isVerified) {
    return { ok: false, error: 'OTP has already been used and verified' };
  }
  if (new Date() > record.expiresAt) {
    return { ok: false, error: 'OTP has expired. Please regenerate OTP.' };
  }
  if (record.attempts >= record.maxAttempts) {
    return { ok: false, error: 'Maximum OTP retry attempts exceeded' };
  }

  const submittedHash = hashOtp(String(submittedOtp).trim());
  if (submittedHash !== record.otpHash) {
    const updated = await prisma.otpVerification.update({
      where: { bookingId },
      data: { attempts: { increment: 1 } },
    });
    const remaining = Math.max(0, updated.maxAttempts - updated.attempts);
    return {
      ok: false,
      error: `Invalid OTP. ${remaining} attempt(s) remaining.`,
      attemptsRemaining: remaining,
    };
  }

  await prisma.otpVerification.update({
    where: { bookingId },
    data: {
      isVerified: true,
      verifiedAt: new Date(),
    },
  });

  return { ok: true };
}

module.exports = {
  createBookingOtp,
  verifyBookingOtp,
};
