require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  passengerFrontendUrl: process.env.PASSENGER_FRONTEND_URL || 'http://localhost:5174',
  jwtSecret: process.env.JWT_SECRET || 'ride_circle_dev_jwt_secret_2026_key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  documentEncryptionKey: process.env.DOCUMENT_ENCRYPTION_KEY || '9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e',
  carRatePerKm: parseFloat(process.env.CAR_RATE_PER_KM || '80'),
  autoRatePerKm: parseFloat(process.env.AUTO_RATE_PER_KM || '50'),
  sharedDiscountFactor: parseFloat(process.env.SHARED_DISCOUNT_FACTOR || '0.80'),
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  osrmBaseUrl: process.env.OSRM_BASE_URL || 'https://router.project-osrm.org',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'Ride Circle <noreply@ridecircle.app>',
  aadhaarApiUrl: process.env.AADHAAR_VERIFICATION_API_URL || '',
  aadhaarApiKey: process.env.AADHAAR_VERIFICATION_API_KEY || '',
  aiApiKey: process.env.AI_API_KEY || '',
};
