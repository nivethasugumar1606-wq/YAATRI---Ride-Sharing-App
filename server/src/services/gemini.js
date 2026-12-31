import { env } from '../config/env.js';

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey);
}

const YAATRI_KNOWLEDGE_BASE = `
YAATRI 2.0 COMPLETE PLATFORM GUIDE (use these exact facts only):
1. Platform Purpose:
   - YAATRI 2.0 is an AI-powered smart ride-booking platform for Coimbatore with safety-first workflows, live weather intelligence, multi-language support (English, Tamil, Hindi), and real-time Socket.IO tracking.
2. Pages & Navigation:
   - Home (/): Hero with prominent Emergency SOS button at the top (accessible without scrolling), Live Open-Meteo Coimbatore weather widget, Quick Book Ride CTA, and this large YAATRI Smart Companion AI section.
   - Book Ride (/book): A 4-step guided booking wizard:
     * Step 1 – Booking Type: Choose Solo Ride, Travelling With Friends (with passenger count stepper), or Booking for Someone Else. Auto-transitions to Step 2.
     * Step 2 – Travel Details: Full name, mobile number (Indian 10-digit starting 6-9), email, pickup & destination (12 Coimbatore locations + autocomplete + GPS current location detection via Nominatim), distance & ETA calculation, and exactly 3 Emergency Contacts (Contact 1 mandatory; Contacts 2 & 3 optional; name, Indian mobile, relationship).
     * Step 3 – Choose Vehicle: Strictly THREE vehicles ONLY with staggered pop-up cards:
       - AUTO: Max 3 passengers | ₹30 base fare + ₹13/km
       - CAR: Max 4 passengers | ₹50 base fare + ₹17/km
       - SUV: Max 6 passengers | ₹85 base fare + ₹24/km
       (Bikes, vans, EVs, and taxis are NOT offered in YAATRI 2.0.)
     * Step 4 – Payment & Confirmation: Professional invoice (Booking ID, route, distance, base fare, distance charge, additional charges, final payable amount), 4 payment methods: Cash to Driver, Google Pay, Razorpay (test mode if configured, demo otherwise), Other UPI Payment (dedicated UPI screen with demo UPI ID, simulated QR, Pay Now, Transaction ID). After confirmation: animated driver assignment, email confirmation preview (subject: "Your YAATRI Ride Booking is Confirmed!"), backend-validated 6-digit OTP with expiry, and Live Tracking link.
   - Live Tracking (/tracking and /track/:token): Real-time Leaflet + OpenStreetMap map, Socket.IO updates, Share Location link, Driver Details modal, Cancel Ride, Rating modal, and SOS button.
   - Safety Centre (/safety): Manage 3 emergency contacts (1 mandatory, 2 optional), live-location sharing consent toggle, language selector, and Emergency SOS alert system.
   - Weather Intelligence (/weather): Live Open-Meteo Coimbatore weather (auto-refreshes every 10 min) + vehicle comfort recommendations for Auto, Car, and SUV.
   - My Trips (/trips): Active ride, trip history, scheduled rides CRUD, Smart Favourites quick-book buttons, and ride rating.
   - My Wallet (/wallet): Sandbox/demo wallet balance, top-ups, ride payment history, refund records.
   - Rewards (/rewards): Loyalty milestones (First Ride, Five Rides, Ten Rides, Safe Traveller) and redeeming points (10 pts = ₹1 demo credit).
   - Profile (/profile): Account details, saved stats, language switcher, links to Driver & Admin portals.
   - Driver Dashboard (/driver): Role-protected (demo: driver@yaatri.in / Driver@123). Online/offline toggle, accept/reject/start/push GPS step/complete ride, earnings, SOS.
   - Admin Dashboard (/admin): Role-protected (demo: admin@yaatri.in / Admin@123). Recharts analytics, driver verification, users, bookings, safety incidents, feedback.
   - NOTE: The old "Available Rides" and "Co-Riders / Co-Rider Matching" pages were intentionally removed in the YAATRI 2.0 upgrade.
3. Coimbatore Preset Areas:
   - Gandhipuram, Peelamedu, Singanallur, RS Puram, Saibaba Colony, Ukkadam, Town Hall, Saravanampatti, Avinashi Road, Race Course, Coimbatore Railway Station, Airport.
4. Safety / SOS Policy:
   - Emergency SOS is at the top of the Homepage, Navbar, Booking, Safety Centre, Live Tracking, and Driver Dashboard.
   - Prepares Google Maps location link + exact alert message for emergency contacts (masked numbers in demo mode).
   - NEVER claims an SMS was actually delivered or police were auto-dispatched in demo mode. In real emergencies in India, dial 112.
5. Languages Supported:
   - English (en), Tamil (தமிழ் / ta), Hindi (हिंदी / hi) across ALL pages. Saved in localStorage and persists across refresh. Also reply in the user's language (English, Tamil, Hindi, or Tanglish if they ask in Tanglish!).
6. Demo Accounts (safe to share for testing):
   - Passenger: ananya@yaatri.in / Yaatri@123
   - Driver: driver@yaatri.in / Driver@123
   - Admin: admin@yaatri.in / Admin@123
7. Honest Limitations:
   - Payments (UPI/GPay/Razorpay) run in demo mode unless live merchant keys are added to server/.env.
   - Emails & OTP run with backend verification + demo email preview unless SMTP credentials are added to server/.env.
   - Never invent live driver locations, unverified ride IDs, or fake real-time prices beyond the stated base + per-km formula.
`;

function buildRuleBasedReply(message, context = {}) {
  const q = String(message || '').toLowerCase();
  const party = Number(context.partySize || 1);
  const weather = context.weather || {};

  if (q.includes('vehicle') || q.includes('auto') || q.includes('car') || q.includes('suv') || q.includes('group') || q.includes('seat') || q.includes('friend')) {
    if (party <= 3) {
      return `YAATRI 2.0 offers 3 vehicles: AUTO (max 3 seats, ₹30 + ₹13/km), CAR (max 4 seats, ₹50 + ₹17/km), and SUV (max 6 seats, ₹85 + ₹24/km). For ${party} passenger(s), ${weather.category === 'rain' ? 'CAR is recommended due to rain' : 'AUTO is most economical, while CAR offers AC comfort'}.`;
    }
    if (party === 4) {
      return 'For 4 passengers, AUTO (max 3) is too small. Choose CAR (max 4 seats, ₹50 + ₹17/km) or upgrade to SUV (max 6 seats, ₹85 + ₹24/km) for extra space.';
    }
    return `For ${party} passengers, select SUV (max 6 seats, ₹85 base + ₹24/km) in Step 3 of the 4-step booking wizard.`;
  }

  if (q.includes('pay') || q.includes('upi') || q.includes('gpay') || q.includes('razorpay') || q.includes('cash') || q.includes('invoice') || q.includes('bill')) {
    return 'In Step 4 (Payment & Confirmation), you receive a full invoice and can choose from 4 payment options: Cash to Driver, Google Pay, Razorpay, or Other UPI Payment. GPay/UPI open a dedicated demo UPI screen with QR code, Pay Now, and transaction ID (demo mode — no real money charged).';
  }

  if (q.includes('otp') || q.includes('email') || q.includes('confirm')) {
    return 'After confirming your booking in Step 4, YAATRI generates a backend-validated 6-digit OTP with expiry and prepares a confirmation email preview ("Your YAATRI Ride Booking is Confirmed!"). If SMTP credentials are not set in server/.env, it clearly runs in Demo Email & OTP mode.';
  }

  if (q.includes('book') || q.includes('step') || q.includes('wizard') || q.includes('how')) {
    return 'Open Book Ride (/book) to use the 4-step wizard: (1) Booking Type (Solo, With Friends, Someone Else), (2) Travel Details + 3 Emergency Contacts (1st mandatory), (3) Choose Vehicle (AUTO, CAR, or SUV with pop-up cards), and (4) Invoice, Payment & Confirmation with Driver Assignment.';
  }

  if (q.includes('sos') || q.includes('safety') || q.includes('emergency') || q.includes('contact')) {
    return 'Tap the Emergency SOS button at the top of the Homepage or Navigation bar anytime. You must add Contact 1 (mandatory), while Contacts 2 and 3 are optional. SOS captures GPS, builds a Google Maps link, prepares the emergency message, and shows masked numbers with simulated status in demo mode (for real emergencies in India, dial 112).';
  }

  if (q.includes('tamil') || q.includes('hindi') || q.includes('language')) {
    return 'Use the language selector in the top navigation bar to switch the entire website instantly between English, Tamil (தமிழ்), and Hindi (हिंदी). Your choice is saved in localStorage and stays active across refreshes.';
  }

  if (q.includes('weather') || q.includes('rain')) {
    return `Current Coimbatore weather: ${weather.temperatureC ?? '--'}°C, ${weather.condition || 'unavailable'}. ${weather.recommendation || 'Check the live Open-Meteo widget on the Homepage or /weather page.'}`;
  }

  if (q.includes('driver') || q.includes('admin') || q.includes('login') || q.includes('demo') || q.includes('account')) {
    return 'Demo accounts: Passenger (ananya@yaatri.in / Yaatri@123), Driver (driver@yaatri.in / Driver@123 — /driver), and Admin (admin@yaatri.in / Admin@123 — /admin).';
  }

  if (q.includes('co-rider') || q.includes('available')) {
    return 'The old Available Rides and Co-Riders pages have been removed in the upgraded YAATRI 2.0. You can book directly anytime via the 4-step wizard on Book Ride (/book)!';
  }

  return 'I am YAATRI Smart Companion (Demo AI Mode — configure GEMINI_API_KEY in server/.env for live Gemini AI). Ask me anything about booking steps, AUTO/CAR/SUV fares, payments (Cash/GPay/Razorpay/UPI), OTP & email confirmation, SOS safety, weather, Tamil/Hindi switching, or Driver/Admin portals!';
}

export async function chatWithCompanion({ message, history = [], context = {} }) {
  if (!isGeminiConfigured()) {
    return {
      mode: 'demo',
      model: 'yaatri-rule-assistant',
      notice: 'Demo AI Mode active. Add GEMINI_API_KEY to server/.env to enable live Gemini API responses.',
      reply: buildRuleBasedReply(message, context),
    };
  }

  try {
    const systemInstruction = `You are "YAATRI Smart Companion", the intelligent AI assistant built into YAATRI 2.0.
Answer ANY question or query the user asks about this website accurately, clearly, and concisely (under 140 words unless detailed steps are requested).
Reply in the same language style the user uses (English, Tamil, Hindi, or Tanglish).
${YAATRI_KNOWLEDGE_BASE}
Current live user context: ${JSON.stringify({
      partySize: context.partySize || 1,
      vehicleMode: context.vehicleMode || 'auto',
      pickupArea: context.pickupArea || 'Gandhipuram',
      destArea: context.destArea || 'Airport',
      language: context.language || 'en',
      weather: context.weather
        ? {
            source: context.weather.source,
            condition: context.weather.condition,
            temperatureC: context.weather.temperatureC,
            recommendation: context.weather.recommendation,
          }
        : null,
    })}`;

    const normalized = history
      .slice(-8)
      .filter((h) => h && String(h.text || '').trim())
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(h.text).trim() }],
      }));
    if (
      normalized.length > 0 &&
      normalized[normalized.length - 1].role === 'user' &&
      normalized[normalized.length - 1].parts[0].text === String(message).trim()
    ) {
      normalized.pop();
    }
    while (normalized.length > 0 && normalized[0].role === 'model') {
      normalized.shift();
    }
    const contents = [
      ...normalized,
      { role: 'user', parts: [{ text: String(message).trim() }] },
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { temperature: 0.35, maxOutputTokens: 360 },
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!resp.ok) {
      throw new Error(`Gemini API HTTP ${resp.status}`);
    }

    const data = await resp.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || buildRuleBasedReply(message, context);
    return {
      mode: 'live',
      model: env.geminiModel,
      notice: `Powered by Gemini (${env.geminiModel})`,
      reply,
    };
  } catch (err) {
    return {
      mode: 'demo-fallback',
      model: 'yaatri-rule-assistant',
      notice: `Gemini unavailable (${err.message}). Using Demo AI Mode.`,
      reply: buildRuleBasedReply(message, context),
    };
  }
}
