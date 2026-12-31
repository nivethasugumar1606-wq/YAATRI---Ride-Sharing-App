export const HOW_IT_WORKS = [
  { step: '01', title: 'Tell Us Your Group', desc: 'Pick Solo or With Friends and set your exact seat count—Yaatri validates vehicle fit instantly.' },
  { step: '02', title: 'Match Smart Co-Riders', desc: 'Our route-compatibility engine pairs passengers travelling along the same Coimbatore corridor.' },
  { step: '03', title: 'Compare Fares & Routes', desc: 'Inspect Fastest, Shortest, and Budget routes with weather-aware fare estimates.' },
  { step: '04', title: 'Track & Stay Protected', desc: 'Follow live Socket.IO tracking, share secure links with 3 contacts, and keep SOS one tap away.' },
];

export const WHY_CHOOSE = [
  { title: 'Route-Aware Co-Riding', desc: 'Matches are scored on pickup proximity, destination bearing, and detour ratio—not just matching names.' },
  { title: 'Built-in 3-Contact Safety', desc: 'Live location sharing toggle, encrypted tracking tokens, and honest manual-confirm SOS workflows.' },
  { title: 'Live Weather Intelligence', desc: 'Open-Meteo updates every 10 minutes automatically adapt vehicle recommendations during rain or heat.' },
  { title: 'Multi-Language Support', desc: 'Switch effortlessly between English, Tamil (தமிழ்), and Hindi (हिंदी) with profile persistence.' },
  { title: 'Transparent Fare Engine', desc: 'Clear base, distance, peak, weather, and shared-ride discount breakdown before confirming.' },
  { title: 'Eco-First EV Options', desc: 'Choose zero-emission Bikes and EVs and earn Safe Traveller & Shared Ride reward points.' },
];

export const TESTIMONIALS = [
  { name: 'Priya S.', role: 'IT Analyst, Saravanampatti', quote: 'Co-rider matching cut my daily RS Puram to Saravanampatti commute cost significantly while showing only verified initials before confirmation.' },
  { name: 'Raghav K.', role: 'Final-Year Student, Peelamedu', quote: 'The group stepper immediately told our 5-person group to upgrade from Car to SUV. Zero awkward cancellations at pickup.' },
  { name: 'Lakshmi N.', role: 'Architect, Race Course', quote: 'Being able to switch labels into Tamil and share a secure live link with all three family contacts gives real peace of mind.' },
];

export const FAQS = [
  { q: 'How does Yaatri 2.0 match co-riders safely?', a: 'Matches are scored using haversine pickup proximity, destination similarity, travel heading angle, detour ratio, and spare vehicle seats. Private phone numbers are never shown before booking confirmation and consent.' },
  { q: 'Does the SOS button automatically call police?', a: 'No. Because automatic emergency-service dispatch is not connected in this web platform, SOS prepares your Google Maps location URL and message for user-initiated sharing via your device share sheet or SMS apps.' },
  { q: 'Are fares estimated or final?', a: 'Before trip completion, fares are clearly labelled as estimates based on route distance, duration, vehicle type, demand, and weather. Final confirmed fare is recorded when the driver completes the trip.' },
  { q: 'Is Gemini AI live out of the box?', a: 'If GEMINI_API_KEY is configured in server/.env, Yaatri Smart Companion uses Gemini live. Otherwise it runs a clearly labelled Demo AI Mode without fabricating availability or prices.' },
  { q: 'What happens if PostgreSQL is not configured yet?', a: 'The complete 17-table PostgreSQL schema (yaatri_db) is included in server/src/db/schema.sql. If Postgres is unreachable in dev, DEMO_DB_FALLBACK=true enables clearly labelled persistent local demo storage.' },
];
