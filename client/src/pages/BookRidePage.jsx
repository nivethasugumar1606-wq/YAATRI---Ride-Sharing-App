import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin, Shield, Users, Sparkles, Route, AlertTriangle, Navigation, CheckCircle2, Globe, Calendar,
} from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { getVehicleById } from '../data/vehicles';
import { LANGUAGE_OPTIONS } from '../data/translations';
import { nearestArea } from '../data/coimbatore';
import StartRidePanel from '../components/StartRidePanel';
import VehicleSelector from '../components/VehicleSelector';
import RouteMap from '../components/RouteMap';

const PHONE_RE = /^[6-9]\d{9}$/;

export default function BookRidePage() {
  const {
    rideState, updateRideState, setPickupByName, setDestByName,
    allAreas, addCustomArea, weather, setSosModalOpen, setActiveRide,
  } = useRide();
  const { user, openAuthModal } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const vParam = searchParams.get('vehicle');
    if (vParam) updateRideState({ vehicleMode: vParam });
    const dParam = searchParams.get('dest');
    if (dParam) setDestByName(dParam);
  }, [searchParams, updateRideState, setDestByName]);

  useEffect(() => {
    apiRequest('/rides/available')
      .then((d) => {
        const map = {};
        (d.vehicles || []).forEach((v) => { map[v.id] = v; });
        setAvailabilityMap(map);
      })
      .catch(() => {});
  }, []);

  const fetchQuote = useCallback(async () => {
    setQuoteLoading(true);
    try {
      const data = await apiRequest('/rides/quote', {
        method: 'POST',
        body: {
          pickupArea: rideState.pickupArea,
          pickupCoords: rideState.pickupCoords,
          destArea: rideState.destArea,
          destCoords: rideState.destCoords,
          vehicleType: rideState.vehicleMode,
          partySize: rideState.partySize,
          routeOption: rideState.routeOption,
          isShared: rideState.isShared,
          customCapacity: rideState.customCapacity,
        },
      });
      setQuote(data);
    } catch {
      // keep previous quote
    } finally {
      setQuoteLoading(false);
    }
  }, [
    rideState.pickupArea, rideState.pickupCoords, rideState.destArea,
    rideState.destCoords, rideState.vehicleMode, rideState.partySize,
    rideState.routeOption, rideState.isShared, rideState.customCapacity,
  ]);

  useEffect(() => {
    const timer = setTimeout(fetchQuote, 180);
    return () => clearTimeout(timer);
  }, [fetchQuote]);

  const selectedVehicle = getVehicleById(rideState.vehicleMode);
  const maxSeats = selectedVehicle.configurable ? (rideState.customCapacity || selectedVehicle.capacity) : selectedVehicle.capacity;
  const overCapacity = rideState.partySize > maxSeats;

  async function handleDetectLocation() {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }
    setDetectingLoc(true);
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 9000 })
      );
      const { latitude: lat, longitude: lng } = pos.coords;
      const localMatch = nearestArea(lat, lng);

      try {
        const res = await apiRequest(`/geo/reverse?lat=${lat}&lng=${lng}`);
        const targetArea = res.useDetectedAsCustom ? res.detectedArea : res.nearestKnownArea?.name || localMatch.area.name;
        if (res.useDetectedAsCustom) {
          addCustomArea({ id: `custom-${Date.now()}`, name: res.detectedArea, lat, lng, zone: 'Detected' });
        }
        setPickupByName(targetArea, { lat, lng });
        showToast(`Location detected: ${targetArea}`, 'success');
      } catch {
        setPickupByName(localMatch.area.name, { lat, lng });
        showToast(`GPS matched nearest Coimbatore area: ${localMatch.area.name}`, 'info');
      }
    } catch (err) {
      const msg =
        err.code === 1
          ? 'Location permission denied. Please choose your pickup area manually.'
          : 'Could not detect GPS location. Check device location services.';
      showToast(msg, 'warning');
    } finally {
      setDetectingLoc(false);
    }
  }

  function validateBooking() {
    const errs = {};
    if (overCapacity) errs.capacity = `Your group needs ${rideState.partySize} seats. Please upgrade your vehicle.`;
    if (rideState.pickupArea === rideState.destArea) errs.route = 'Pickup and destination cannot be the same.';
    if (rideState.bookingFor === 'other') {
      if (!rideState.passengerName?.trim()) errs.passengerName = 'Passenger name is required.';
      if (!PHONE_RE.test(rideState.passengerPhone || '')) errs.passengerPhone = 'Enter a valid 10-digit Indian mobile number (6–9).';
    }
    (rideState.emergencyContactDetails || []).forEach((c, idx) => {
      if (c.contactPhone && !PHONE_RE.test(c.contactPhone)) {
        errs[`ec${idx}`] = `Contact ${idx + 1}: enter valid 10-digit Indian mobile.`;
      }
    });
    if (scheduleMode && (!scheduleAt || new Date(scheduleAt).getTime() < Date.now())) {
      errs.schedule = 'Choose a valid future date & time.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleConfirmBooking() {
    if (!validateBooking()) {
      showToast('Please fix the highlighted fields before booking.', 'error');
      return;
    }
    if (!user) {
      showToast('Please sign in or create an account to confirm your booking.', 'info');
      openAuthModal('login');
      return;
    }

    setSubmitting(true);
    try {
      // Persist any filled emergency contacts silently to user profile
      const validContacts = (rideState.emergencyContactDetails || []).filter((c) => c.contactPhone && PHONE_RE.test(c.contactPhone));
      if (validContacts.length > 0) {
        await apiRequest('/user/emergency-contacts', { method: 'PUT', body: { contacts: rideState.emergencyContactDetails } }).catch(() => {});
      }

      if (scheduleMode) {
        await apiRequest('/rides/scheduled', {
          method: 'POST',
          body: {
            pickupArea: rideState.pickupArea,
            pickupCoords: rideState.pickupCoords,
            destArea: rideState.destArea,
            destCoords: rideState.destCoords,
            vehicleType: rideState.vehicleMode,
            partySize: rideState.partySize,
            scheduledFor: scheduleAt,
          },
        });
        showToast('Ride scheduled successfully! View it in My Trips.', 'success');
        navigate('/trips');
        return;
      }

      const result = await apiRequest('/rides/book', {
        method: 'POST',
        body: {
          vehicleMode: rideState.vehicleMode,
          customCapacity: maxSeats,
          partySize: rideState.partySize,
          withFriends: rideState.withFriends,
          bookingFor: rideState.bookingFor,
          passengerName: rideState.passengerName,
          passengerPhone: rideState.passengerPhone,
          passengerEmail: rideState.passengerEmail,
          pickupArea: rideState.pickupArea,
          pickupCoords: rideState.pickupCoords,
          destArea: rideState.destArea,
          destCoords: rideState.destCoords,
          routeOption: rideState.routeOption,
          isShared: rideState.isShared,
          shareLocationConsent: rideState.shareLocationWithContacts,
        },
      });

      const activePayload = {
        rideId: result.ride.id,
        bookingCode: result.booking.booking_code,
        trackingToken: result.ride.tracking_token,
        trackingUrl: result.trackingUrl,
        status: result.ride.status,
      };
      setActiveRide(activePayload);
      showToast(`Booking Confirmed! #${result.booking.booking_code}`, 'success');
      navigate(`/track/${result.ride.tracking_token}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>Smart Ride Booking</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Plan & Book Your Yaatri</h1>
          <p className="section-sub">Choose your group size, compare vehicles, detect GPS pickup, and lock in safety preferences.</p>
        </div>
        <button className="btn btn-sos" onClick={() => setSosModalOpen(true)}>
          <Shield size={16} /> {t('sos')}
        </button>
      </div>

      <div className="booking-layout">
        {/* LEFT COLUMN: Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Step 1: Start Your Ride */}
          <StartRidePanel />

          {/* Step 2: Pickup & Destination + Current Location */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: '1.12rem' }}>Route & Location</h3>
              <button type="button" className="btn btn-peach btn-sm" onClick={handleDetectLocation} disabled={detectingLoc}>
                <MapPin size={14} /> {detectingLoc ? t('detectingLocation') : `📍 ${t('useMyLocation')}`}
              </button>
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label>{t('pickup')}</label>
                <select className="select" value={rideState.pickupArea} onChange={(e) => setPickupByName(e.target.value)}>
                  {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>{t('destination')}</label>
                <select className="select" value={rideState.destArea} onChange={(e) => setDestByName(e.target.value)}>
                  {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
                </select>
              </div>
            </div>
            {errors.route && <div className="field-error" style={{ marginTop: 8 }}>{errors.route}</div>}

            {/* Route Alternatives */}
            {quote?.routes && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-2)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Route size={14} /> SMART ROUTE ALTERNATIVES
                </div>
                <div className="grid-3" style={{ gap: 8 }}>
                  {Object.values(quote.routes).map((rt) => (
                    <button
                      type="button"
                      key={rt.id}
                      onClick={() => updateRideState({ routeOption: rt.id })}
                      className={`card card-tight`}
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: 10,
                        borderColor: rideState.routeOption === rt.id ? 'var(--orange)' : 'var(--border)',
                        background: rideState.routeOption === rt.id ? 'var(--peach-soft)' : '#fff',
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{rt.label}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-2)', marginTop: 2 }}>{rt.distanceKm} km • ~{rt.durationMin} min</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Schedule toggle */}
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}>
                <input type="checkbox" checked={scheduleMode} onChange={(e) => setScheduleMode(e.target.checked)} />
                <Calendar size={15} /> Schedule this ride for later
              </label>
              {scheduleMode && (
                <input
                  type="datetime-local"
                  className="input"
                  style={{ width: 'auto', padding: '7px 10px' }}
                  value={scheduleAt}
                  min={new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16)}
                  onChange={(e) => setScheduleAt(e.target.value)}
                />
              )}
            </div>
            {errors.schedule && <div className="field-error" style={{ marginTop: 4 }}>{errors.schedule}</div>}
          </div>

          {/* Step 3: Vehicle Selection */}
          <VehicleSelector quoteComparison={quote?.vehicleComparison || []} availabilityMap={availabilityMap} />

          {/* Step 4: Who is this ride for? */}
          <div className="card">
            <h3 style={{ fontSize: '1.12rem', marginBottom: 10 }}>Who is this ride for?</h3>
            <div className="seg-toggle" style={{ marginBottom: 12 }}>
              <button type="button" className={`seg-btn ${rideState.bookingFor === 'self' ? 'active' : ''}`} onClick={() => updateRideState({ bookingFor: 'self' })}>
                Myself
              </button>
              <button type="button" className={`seg-btn ${rideState.bookingFor === 'other' ? 'active' : ''}`} onClick={() => updateRideState({ bookingFor: 'other' })}>
                Someone Else
              </button>
            </div>
            {rideState.bookingFor === 'other' && (
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label>Passenger Name *</label>
                  <input className={`input ${errors.passengerName ? 'input-error' : ''}`} value={rideState.passengerName} onChange={(e) => updateRideState({ passengerName: e.target.value })} placeholder="Full name" />
                  {errors.passengerName && <span className="field-error">{errors.passengerName}</span>}
                </div>
                <div className="field">
                  <label>Passenger Mobile (India) *</label>
                  <input className={`input ${errors.passengerPhone ? 'input-error' : ''}`} maxLength={10} value={rideState.passengerPhone} onChange={(e) => updateRideState({ passengerPhone: e.target.value })} placeholder="9876543210" />
                  {errors.passengerPhone && <span className="field-error">{errors.passengerPhone}</span>}
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Passenger Email (Optional)</label>
                  <input className="input" type="email" value={rideState.passengerEmail} onChange={(e) => updateRideState({ passengerEmail: e.target.value })} placeholder="passenger@example.com" />
                </div>
              </div>
            )}
          </div>

          {/* Step 5: Safety & Preferences */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 7 }}><Shield size={18} color="var(--orange)" /> Safety & Preferences</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Globe size={14} color="var(--text-2)" />
                <select className="select" style={{ padding: '6px 10px', width: 'auto' }} value={language} onChange={(e) => setLanguage(e.target.value, Boolean(user))}>
                  {LANGUAGE_OPTIONS.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[0, 1, 2].map((idx) => {
                const c = rideState.emergencyContactDetails?.[idx] || { contactName: '', contactPhone: '' };
                return (
                  <div key={idx} className="grid-2" style={{ gap: 8 }}>
                    <input
                      className="input"
                      placeholder={`${t('emergencyContact')} ${idx + 1} Name`}
                      value={c.contactName}
                      onChange={(e) => {
                        const next = [...(rideState.emergencyContactDetails || [])];
                        next[idx] = { ...c, contactName: e.target.value };
                        updateRideState({ emergencyContactDetails: next });
                      }}
                    />
                    <div>
                      <input
                        className={`input ${errors[`ec${idx}`] ? 'input-error' : ''}`}
                        maxLength={10}
                        placeholder="10-digit Mobile"
                        value={c.contactPhone}
                        onChange={(e) => {
                          const next = [...(rideState.emergencyContactDetails || [])];
                          next[idx] = { ...c, contactPhone: e.target.value };
                          updateRideState({ emergencyContactDetails: next });
                        }}
                      />
                      {errors[`ec${idx}`] && <span className="field-error">{errors[`ec${idx}`]}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, padding: 12, borderRadius: 14, background: 'var(--success-bg)', border: '1px solid #C4EBD8', fontWeight: 600, fontSize: '0.86rem', color: '#176642', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={rideState.shareLocationWithContacts}
                onChange={(e) => updateRideState({ shareLocationWithContacts: e.target.checked })}
              />
              {t('shareToggleLabel')}
            </label>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Map + Fare Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 88 }}>
          <div className="card" style={{ padding: 14 }}>
            <RouteMap
              pickup={rideState.pickupCoords ? { ...rideState.pickupCoords, area: rideState.pickupArea } : null}
              dest={rideState.destCoords ? { ...rideState.destCoords, area: rideState.destArea } : null}
              routes={quote?.routes}
              selectedRoute={rideState.routeOption}
              height={320}
            />
            {weather && (
              <div style={{ marginTop: 10, fontSize: '0.8rem', color: 'var(--text-2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>{weather.emoji} {Math.round(weather.temperatureC)}°C {weather.condition}</span>
                <span>{quote?.weatherAdvisory ? 'Rain advisory active' : 'Weather clear for travel'}</span>
              </div>
            )}
            {quote?.weatherAdvisory && (
              <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: 'var(--warning-bg)', color: '#92400E', fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={14} /> {quote.weatherAdvisory}
              </div>
            )}
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: '1.12rem' }}>Fare Breakdown</h3>
              <span className="pill pill-muted">{quoteLoading ? 'Updating...' : 'Estimated Fare'}</span>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 12, borderRadius: 14, background: rideState.isShared ? 'var(--peach-soft)' : 'var(--bg)', border: `1.5px solid ${rideState.isShared ? 'var(--orange)' : 'var(--border)'}`, cursor: 'pointer', marginBottom: 14 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem' }}>
                <Users size={16} color="var(--orange-deep)" /> Opt into Smart Co-Rider Sharing
              </span>
              <input type="checkbox" checked={rideState.isShared} onChange={(e) => updateRideState({ isShared: e.target.checked })} />
            </label>

            {quote && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>Distance & Duration</span><strong>{quote.distanceKm} km · ~{quote.durationMin} min</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>Base Fare ({quote.vehicleName})</span><span>₹{quote.breakdown.baseFare}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>Distance Charge</span><span>₹{quote.breakdown.distanceCharge}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>Time, Demand ({quote.demand.label}) & Weather</span><span>₹{quote.breakdown.additionalCharges}</span></div>
                {quote.breakdown.sharedDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', fontWeight: 700 }}>
                    <span>Shared Ride Discount</span><span>-₹{quote.breakdown.sharedDiscount}</span>
                  </div>
                )}
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>Total Estimated Fare</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
                      ₹{quote.breakdown.perPersonEstimate} est. per passenger ({rideState.partySize} {rideState.partySize === 1 ? 'seat' : 'seats'})
                    </div>
                  </div>
                  <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--orange-deep)' }}>
                    ₹{quote.breakdown.totalEstimatedFare}
                  </div>
                </div>

                <div style={{ marginTop: 8, padding: '10px 12px', borderRadius: 12, background: '#171717', color: '#fff', fontSize: '0.8rem', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <Sparkles size={15} color="#F28B24" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span><strong>Smart Fare Insight:</strong> {quote.smartInsight}</span>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                disabled={submitting || overCapacity}
                onClick={handleConfirmBooking}
              >
                <CheckCircle2 size={18} />
                {submitting ? 'Confirming...' : scheduleMode ? 'Schedule Ride' : rideState.isShared ? t('findCoRidersAndBook') : t('bookRide')}
              </button>
              <button type="button" className="btn btn-peach btn-full" onClick={() => navigate('/matching')}>
                <Navigation size={15} /> Preview Compatible Co-Riders First
              </button>
            </div>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-2)', textAlign: 'center', marginTop: 8 }}>
              Estimates are clearly labelled. Final fare is confirmed upon trip completion. Demo payment mode active.
            </p>
          </div>
        </div>
      </div>

      {/* Sticky mobile CTA */}
      <div className="sticky-mobile-cta">
        <button className="btn btn-orange btn-lg btn-full" disabled={submitting || overCapacity} onClick={handleConfirmBooking}>
          {scheduleMode ? 'Schedule Ride' : `Confirm ${selectedVehicle.name} • ₹${quote?.breakdown?.totalEstimatedFare || '--'}`}
        </button>
      </div>
    </div>
  );
}
