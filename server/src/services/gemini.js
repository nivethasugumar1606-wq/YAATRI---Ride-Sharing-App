import { env } from '../config/env.js';
import { VEHICLE_CATALOG } from './locations.js';

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey);
}

function buildRuleBasedReply(message, context = {}) {
  const q = String(message || '').toLowerCase();
  const party = Number(context.partySize || 1);
  const weather = context.weather || {};

  if (q.includes('vehicle') || q.includes('group') || q.includes('seat') || q.includes('friend')) {
    if (party === 1) {
      return weather.category === 'rain'
        ? 'Since rain is reported, a covered Auto, Car, or zero-emission EV is safer than a Bike for a solo trip.'
        : 'For 1 passenger, Bike (1 seat) is the fastest budget choice, EV (4 seats) is the cleanest AC option, and Auto (3 seats) balances affordability.';
    }
    if (party <= 3) return `For ${party} riders, Auto (3 seats) is economical, while Car/EV/Taxi (4 seats) offers AC comfort.`;
    if (party === 4) return 'For 4 riders, select Car, Taxi, or EV (4 seats), or upgrade to SUV (6 seats) for extra luggage space.';
    if (party <= 6) return `For ${party} riders, an SUV (6 seats) or Van (8 seats) fits your entire group comfortably.`;
    return `For ${party} riders, choose a Van (8 seats) so everyone rides together.`;
  }

  if (q.includes('cost') || q.includes('cheap') || q.includes('save') || q.includes('reduce') || q.includes('fare')) {
    return 'To lower your estimated fare: (1) opt into Smart Co-Rider Matching on Cars/SUVs/Vans to save roughly 24%–34%, (2) pick the Budget Route, (3) redeem eligible reward points in your Wallet, and (4) avoid peak hours (8–10 AM, 5–8 PM) when possible.';
  }

  if (q.includes('shared') || q.includes('co-rider') || q.includes('pool')) {
    return 'You can check compatible co-riders on the Co-Rider Matching page after choosing your pickup and destination. Note: availability is computed from route corridors and seat capacity—I will not fabricate live passenger bookings.';
  }

  if (q.includes('time') || q.includes('when') || q.includes('weather')) {
    return `Off-peak travel (11 AM–4 PM) typically has lower demand multipliers. Current weather advisory: ${weather.recommendation || 'Check the live Open-Meteo widget on the Home page.'}`;
  }

  if (q.includes('schedule') || q.includes('later') || q.includes('tomorrow')) {
    return 'Yes! Open My Trips → Schedule Ride (or the Scheduler tab inside Book Ride) to set a future date, time, vehicle, and passenger count. Past dates are automatically blocked.';
  }

  if (q.includes('safety') || q.includes('sos') || q.includes('emergency')) {
    return 'To maximize safety: (1) save all 3 emergency contacts in Safety Centre, (2) keep "Share Live Location with These 3 Contacts" toggled ON, (3) share your unique tracking link with trusted recipients, and (4) use the SOS button to prepare a Google Maps alert message. Note: browser share sheets and SMS require manual confirmation, and SOS does not auto-dispatch police.';
  }

  return 'I am Yaatri Smart Companion (Demo Assistant Mode — add GEMINI_API_KEY in server/.env for live Gemini AI). Ask me about choosing a vehicle for your group, lowering fares, scheduling rides, weather recommendations, or safety best practices!';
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
    const systemInstruction = `You are "Yaatri Smart Companion", the AI travel assistant for YAATRI 2.0 (Coimbatore smart mobility & ride-sharing platform).
Rules:
- Never fabricate live vehicle availability, exact real-time prices, driver names/phone numbers, or live GPS coordinates.
- Clearly distinguish estimated guidance from confirmed bookings.
- Vehicle capacities: Bike (1), Auto (3), Car (4), Taxi (4), EV (4), SUV (6), Van (8).
- For SOS, always remind users that SMS/share requires manual action and automatic police dispatch is not connected.
- Keep responses concise, helpful, and friendly (under 110 words).
Current booking context: ${JSON.stringify({
      partySize: context.partySize || 1,
      vehicleMode: context.vehicleMode || 'auto',
      pickupArea: context.pickupArea || 'unset',
      destArea: context.destArea || 'unset',
      weather: context.weather ? { condition: context.weather.condition, temperatureC: context.weather.temperatureC } : null,
      vehicles: Object.keys(VEHICLE_CATALOG),
    })}`;

    // Normalize history: avoid duplicate trailing user message and ensure conversation starts with 'user'
    const normalized = history
      .slice(-6)
      .filter((h) => h && String(h.text || '').trim())
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(h.text).trim() }],
      }));
    if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user' && normalized[normalized.length - 1].parts[0].text === String(message).trim()) {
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
        generationConfig: { temperature: 0.4, maxOutputTokens: 260 },
      }),
      signal: AbortSignal.timeout(10000),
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
