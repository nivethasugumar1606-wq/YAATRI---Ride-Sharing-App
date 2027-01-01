# Ride Circle – Driver Platform & Shared Backend

A complete, real-time **Driver Ride Sharing Web Application** ("Ride Circle") with a shared Node.js/Express + Socket.IO + Prisma/SQLite backend designed to power both the **Driver Platform** and the separate **Passenger Website**.

## Architecture
- `backend/`: Shared REST API, Socket.IO real-time server, Prisma ORM (SQLite by default, PostgreSQL-ready), OSRM/Google Maps routing, Tesseract OCR + AES-256 encrypted document storage, OTP verification, Nodemailer email service, and PDF/QR Membership Card generator.
- `frontend/`: React + TypeScript + Tailwind CSS + Leaflet + Recharts + Socket.IO-client Driver Platform & Admin Verification Portal.

## Setup Instructions

### 1. Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```
Backend runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Environment Variables (`backend/.env`)
- `PORT=5000`
- `DATABASE_URL="file:./dev.db"`
- `JWT_SECRET` & `DOCUMENT_ENCRYPTION_KEY` (64-char hex)
- `GOOGLE_MAPS_API_KEY` (optional; uses OSRM real road routing when omitted)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (optional; auto-uses Ethereal test SMTP when omitted)
- `AADHAAR_VERIFICATION_API_URL`, `AADHAAR_VERIFICATION_API_KEY` (optional authorized KYC provider; falls back to manual admin review)
- `AI_API_KEY` (optional LLM key for enhanced route suggestions)

## Demo Credentials (Seeded)
- **Verified Driver**: `driver@ridecircle.app` / `Driver@123`
- **Admin Portal (`/admin`)**: `admin@ridecircle.app` / `Admin@123`

## Shared Passenger Website API
The Passenger Website connects to the same backend on `http://localhost:5000`:
- `GET /api/passenger/drivers/online` — list online verified drivers
- `POST /api/passenger/requests` — create a Car (`₹80/km`) or Auto (`₹50/km`) ride request and notify drivers in real time via Socket.IO (`ride:new_request`)
- `GET /api/passenger/requests/:requestId` — poll/view booking & assigned driver details
- `POST /api/passenger/bookings/:bookingId/cancel` — cancel booking and release seats immediately
- Socket.IO events emitted to `passenger:<passengerId>`: `booking:accepted`, `driver:location`, `booking:status_changed`
