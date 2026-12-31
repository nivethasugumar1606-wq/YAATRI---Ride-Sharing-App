import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicTrackingBaseUrl: process.env.PUBLIC_TRACKING_BASE_URL || 'http://localhost:5173/track',
  jwtSecret: process.env.JWT_SECRET || 'yaatri_dev_fallback_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  databaseUrl: process.env.DATABASE_URL,
  pgHost: process.env.PGHOST || 'localhost',
  pgPort: Number(process.env.PGPORT || 5432),
  pgUser: process.env.PGUSER || 'postgres',
  pgPassword: process.env.PGPASSWORD || 'postgres',
  pgDatabase: process.env.PGDATABASE || 'yaatri_db',
  demoDbFallback: String(process.env.DEMO_DB_FALLBACK || 'true').toLowerCase() === 'true',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  openMeteoBaseUrl: process.env.OPEN_METEO_BASE_URL || 'https://api.open-meteo.com/v1/forecast',
  nominatimBaseUrl: process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org',
  nominatimUserAgent: process.env.NOMINATIM_USER_AGENT || 'Yaatri2MobilityPlatform/2.0 (support@yaatri.in)',
  paymentMode: process.env.PAYMENT_MODE || 'demo',
};
