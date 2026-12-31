# Setup, PostgreSQL & Testing Instructions

## 1. Prerequisites
- Node.js 18+ (tested on Node v24.20.0)
- PostgreSQL 15+ (PostgreSQL 18 detected on this machine at `C:\Program Files\PostgreSQL\18`)

## 2. Environment Setup
1. Copy `server/.env.example` to `server/.env` (already prepared for local dev).
2. Update `PGUSER`, `PGPASSWORD`, `DATABASE_URL`, and `JWT_SECRET`.
3. Optionally add `GEMINI_API_KEY` to switch Yaatri Smart Companion from Demo AI Mode to live Gemini.

## 3. PostgreSQL Database Setup (`yaatri_db`)
```powershell
# Using PostgreSQL 18 psql (adjust password/path as needed)
"C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE yaatri_db;"

# Apply all 17 tables, indexes, triggers, and seed data
npm.cmd --prefix server run db:init
```

If PostgreSQL is temporarily unavailable during local testing, `DEMO_DB_FALLBACK=true` in `server/.env` keeps the full app operational using `server/data/yaatri-demo.json` with a visible **Demo Storage Mode** banner.

## 4. Running Locally
Open two terminals:
```powershell
# Terminal 1: Backend API + Socket.IO (http://localhost:5000)
npm.cmd --prefix server run dev

# Terminal 2: Frontend Vite dev server (http://localhost:5173)
npm.cmd --prefix client run dev
```

## 5. Production Build Check
```powershell
npm.cmd --prefix client run build
```

## 6. Manual End-to-End Test Checklist
1. Open `http://localhost:5173` — confirm hero, quick search, live Open-Meteo weather widget, services, co-rider spotlight, safety, testimonials, FAQ, and footer render cleanly.
2. Open **Book Ride**:
   - Toggle **With Friends**, set party size to **5**, keep **Auto** (3 seats) selected → verify inline error & upgrade button to **SUV (6 seats)**; confirm booking button is disabled until upgraded.
   - Click **Use My Current Location** → verify GPS/Nominatim flow or friendly error toast if denied.
   - Toggle **Someone Else** → test invalid phone validation vs valid 10-digit Indian phone.
   - Switch language to **Tamil (தமிழ்)** and **Hindi (हिंदी)** → verify core labels translate without translating entered names.
3. Click **Login** → use quick-fill **Passenger** (`ananya@yaatri.in` / `Yaatri@123`) → confirm booking → redirects to `/track/:token`.
4. Copy **Share Location** link, open **Driver Details** modal, test **SOS** confirmation modal (verify manual-confirm notice, Google Maps link, SMS links, and cancel SOS banner).
5. In a second window/session, log in as **Driver** (`driver@yaatri.in` / `Driver@123`) → Accept ride → Start ride → Push GPS Step → watch passenger Live Tracking update via Socket.IO → Complete ride → submit 5-star review.
6. Log in as **Admin** (`admin@yaatri.in` / `Admin@123`) → verify Recharts visualizations, driver verification toggle, bookings, and safety incidents.
7. Open **Yaatri Smart Companion** floating chat → ask a group-vehicle or cost-saving question.
