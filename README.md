# YAATRI 2.0 — AI-Powered Smart Mobility Platform

YAATRI 2.0 is a full-stack ride-booking and intelligent ride-sharing platform built for Coimbatore with a warm, modern orange-peach-cream design language.

## Key Features
- **Smart Ride Booking** with Solo / With Friends stepper, automatic vehicle capacity validation, and upgrade recommendations (`Auto: 3`, `Car: 4`, `SUV: 6`, `Taxi: 4`, `Bike: 1`, `Van: configurable 7–12`, `EV: configurable 4–5`).
- **7 Vehicle Types & Comparison** using cohesive studio vehicle photography, live fare/ETA updates, eco ratings, and side-by-side comparison.
- **Book for Myself or Someone Else** with strict Indian mobile number validation (`/^[6-9]\d{9}$/`).
- **Automatic Location Detection** via browser GPS + throttled OpenStreetMap Nominatim reverse geocoding mapped to 12 Coimbatore landmarks.
- **AI Smart Co-Rider Matching** scoring pickup proximity, destination heading angle, detour factor, and open vehicle seats with privacy-safe initials.
- **AI Fare & Route Intelligence** displaying base/distance/time/demand/weather/shared-discount breakdown and Fastest / Shortest / Budget route alternatives on Leaflet + OpenStreetMap.
- **Live Ride Tracking (Socket.IO)** using unguessable tracking tokens, live vehicle position updates, location sharing consent, cancellation, and post-ride rating/feedback.
- **Safety Centre & Honest SOS System** supporting 3 emergency contacts, live-location sharing toggle, English/Tamil/Hindi translation dictionary, and manual-confirm Google Maps / share-sheet / SMS emergency preparation.
- **Live Weather Intelligence** powered by Open-Meteo (auto-refreshes every 10 minutes) with fallback clearly labelled.
- **Yaatri Smart Companion** floating AI chat powered by Gemini API (with clearly labelled Demo AI Mode when `GEMINI_API_KEY` is blank).
- **Passenger, Driver & Admin Portals** including My Trips, Ride Scheduler, Smart Favourites, Demo Wallet, Rewards & Loyalty, Driver Online/Offline & GPS dispatch, and RBAC-protected Admin Analytics with Recharts.

## Demo Accounts (Seeded in PostgreSQL & Demo Storage)
| Role | Email | Password |
|------|-------|----------|
| Passenger | `ananya@yaatri.in` | `Yaatri@123` |
| Driver | `driver@yaatri.in` | `Driver@123` |
| Admin | `admin@yaatri.in` | `Admin@123` |

## Transparency & Honest Modes
- **Database**: Connects to PostgreSQL (`yaatri_db`) using the 17-table relational schema in `server/src/db/schema.sql`. If PostgreSQL is unavailable during local dev and `DEMO_DB_FALLBACK=true`, the server transparently persists to `server/data/yaatri-demo.json` and displays a **Demo Storage Mode** banner.
- **Gemini AI**: Live when `GEMINI_API_KEY` is configured in `server/.env`; otherwise clearly labelled **Demo AI Mode**.
- **Payments**: Clearly labelled **Sandbox / Demo Mode** (no real charges).
- **SOS**: Prepares shareable Google Maps alert messages and user-initiated SMS links; does **not** claim automatic police dispatch.

## Documentation
- [Setup & Testing Guide](docs/SETUP_AND_TESTING.md)
- [REST API & Socket.IO Reference](docs/API.md)
