# YAATRI 2.0 — API & Socket.IO Documentation

Base URL: `http://localhost:5000/api`

## Health
- `GET /health` — Server status, database mode (`postgresql` | `demo-file`), AI mode (`live` | `demo`), payment mode.

## Authentication (`/api/auth`)
- `POST /auth/signup` — Create account (`fullName`, `email`, `phone`, `password`, `confirmPassword`, optional `emergencyContactName`, `emergencyContactPhone`). Returns JWT + sets HttpOnly cookie.
- `POST /auth/login` — Authenticate using `identifier` (email or 10-digit mobile) and `password`. Returns `missingEmergencyContact` & safety prompt if none exist.
- `POST /auth/logout` — Clear auth cookie.
- `GET /auth/me` — Authenticated user profile and emergency contacts.

## Geolocation & Weather (`/api/geo`)
- `GET /geo/areas` — Returns 12 Coimbatore landmarks with coordinates.
- `GET /geo/reverse?lat=&lng=` — Throttled OpenStreetMap Nominatim reverse geocoding + nearest Coimbatore match.
- `GET /geo/weather?refresh=1` — Open-Meteo Coimbatore live weather (10-minute cache; explicitly flags fallback data).

## Rides, Matching & Tracking (`/api/rides`)
- `GET /rides/available` — Fleet availability matrix & popular Coimbatore corridors.
- `POST /rides/quote` — Intelligent fare breakdown, Fastest/Shortest/Budget routes, weather advisory, and vehicle comparison.
- `POST /rides/matches` — Route-compatibility co-rider matching (pickup/dest proximity, bearing delta, detour ratio).
- `POST /rides/book` *(Auth)* — Validates seat capacity, passenger phone, creates persistent booking & ride with unique tracking token.
- `GET /rides/my-trips` *(Auth)* — User trip history.
- `GET /rides/scheduled` / `POST /rides/scheduled` / `PUT /rides/scheduled/:id` *(Auth)* — Ride scheduling CRUD (blocks past dates).
- `GET /rides/track/:token` — Secure token-gated live tracking data (respects `share_location_consent` and hides private phones from non-owners).
- `POST /rides/:token/cancel` *(Auth)* — Cancel ride with reason & demo refund record.
- `POST /rides/:token/review` *(Auth)* — Save 5-star rating, safety score, behaviour tag, comment, and optional issue report.
- `POST /rides/sos` — Log SOS event, return Google Maps link & prepared message + emergency-services disclaimer.

## User Profile, Safety, Wallet & Rewards (`/api/user`, Auth)
- `GET /user/profile` / `PUT /user/profile` — Manage profile, language (`en` | `ta` | `hi`), default live-location sharing.
- `GET /user/emergency-contacts` / `PUT /user/emergency-contacts` — Manage up to 3 validated emergency contacts.
- `GET /user/wallet` / `POST /user/wallet/topup` — Demo wallet balance & transactions.
- `GET /user/rewards` / `POST /user/rewards/redeem` — Loyalty badges & point redemption (10 pts = ₹1 demo credit).
- `GET /user/notifications` / `POST /user/notifications/read` — In-app notification history & read state.
- `GET /user/saved-locations` / `POST /user/saved-locations` / `DELETE /user/saved-locations/:id` — Smart Favourites.

## Driver Portal (`/api/driver`, Role: `driver` | `admin`)
- `GET /driver/dashboard` — Driver profile, verification status, earnings, incoming & active rides.
- `POST /driver/toggle-online` — Toggle driver online/offline status.
- `POST /driver/ride/:token/action` — `accept`, `reject`, `start`, `location` (`lat`, `lng`), or `complete`. Broadcasts Socket.IO events.

## Admin Portal (`/api/admin`, Role: `admin`)
- `GET /admin/overview` — Real DB KPIs, vehicle distribution, bookings, users, drivers, safety incidents, reviews.
- `PUT /admin/drivers/:id/verify` — Update driver verification status.
- `PUT /admin/incidents/:id` — Resolve/update safety incident.

## AI Companion (`/api/ai`)
- `GET /ai/status` — Gemini configuration & demand status.
- `POST /ai/chat` — Yaatri Smart Companion chat (Gemini live or clearly labelled Demo AI Mode).

## Socket.IO Events
- Client emits `ride:join` / `ride:leave` with `trackingToken`.
- Server emits `ride:location` (`{ lat, lng, etaMinutes }`), `ride:update` (`{ status, etaMinutes }`), `notification:new`, `driver:new_request`, `admin:safety_alert`.
