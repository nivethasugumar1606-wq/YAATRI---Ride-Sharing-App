import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User, Users, UserPlus, Check, ArrowLeft, ArrowRight, MapPin, Shield,
  Clock, Receipt, Banknote, Smartphone, CreditCard, QrCode, CheckCircle2,
  Car, Star, Mail, KeyRound, Loader2, Navigation, AlertTriangle, Minus, Plus,
} from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import { VEHICLES, getVehicleById } from '../data/vehicles';
import { nearestArea } from '../data/coimbatore';
import RouteMap from '../components/RouteMap';

const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SimulatedQrSvg() {
  // Crisp decorative demo QR SVG (strictly for demo UPI checkout preview)
  const cells = [
    '1111111010101111111',
    '1000001001001000001',
    '1011101011101011101',
    '1011101000101011101',
    '1011101010001011101',
    '1000001001101000001',
    '1111111010101111111',
    '0000000011000000000',
    '1011011101101101010',
    '0100100010010010101',
    '1101101110110110110',
    '0000000010101001011',
    '1111111011010110100',
    '1000001000111001110',
    '1011101010100110101',
    '1011101001110101011',
    '1011101011001011100',
    '1000001000101100101',
    '1111111010110111011',
  ];
  return (
    <svg viewBox="0 0 190 190" width="160" height="160" aria-label="Simulated Demo QR Code" style={{ borderRadius: 12, border: '1px solid var(--border)', background: '#fff', padding: 8 }}>
      {cells.map((row, r) =>
        row.split('').map((c, col) =>
          c === '1' ? <rect key={`${r}-${col}`} x={col * 10} y={r * 10} width="10" height="10" fill="#171717" /> : null
        )
      )}
    </svg>
  );
}

export default function BookRidePage() {
  const {
    rideState, updateRideState, setPickupByName, setDestByName,
    allAreas, addCustomArea, weather, setSosModalOpen, setActiveRide,
  } = useRide();
  const { user, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [step, setStep] = useState(1);
  const [maxCompletedStep, setMaxCompletedStep] = useState(0);
  const [dir, setDir] = useState(1);

  // Form states preserved across back/forward navigation
  const [bookingCategory, setBookingCategory] = useState('solo'); // solo | friends | other
  const [traveler, setTraveler] = useState({
    fullName: user?.fullName || '',
    mobile: user?.phone || '',
    email: user?.email || '',
    actualName: '',
    actualPhone: '',
  });
  const [pickupText, setPickupText] = useState(rideState.pickupArea || 'Gandhipuram');
  const [destText, setDestText] = useState(rideState.destArea || 'Airport');
  const [contacts, setContacts] = useState([
    { contactName: rideState.emergencyContactDetails?.[0]?.contactName || '', contactPhone: rideState.emergencyContactDetails?.[0]?.contactPhone || '', relationship: rideState.emergencyContactDetails?.[0]?.relationship || 'Family' },
    { contactName: rideState.emergencyContactDetails?.[1]?.contactName || '', contactPhone: rideState.emergencyContactDetails?.[1]?.contactPhone || '', relationship: rideState.emergencyContactDetails?.[1]?.relationship || 'Friend' },
    { contactName: rideState.emergencyContactDetails?.[2]?.contactName || '', contactPhone: rideState.emergencyContactDetails?.[2]?.contactPhone || '', relationship: rideState.emergencyContactDetails?.[2]?.relationship || 'Colleague' },
  ]);
  const [errors, setErrors] = useState({});
  const [detectingLoc, setDetectingLoc] = useState(false);

  // Backend quote & vehicle fares
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Step 4 payment & confirmation state
  const [invoiceId] = useState(() => `YTR-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`);
  const [paymentMethod, setPaymentMethod] = useState('cash'); // cash | gpay | razorpay | upi
  const [upiScreenOpen, setUpiScreenOpen] = useState(false);
  const [payProcessing, setPayProcessing] = useState(false);
  const [paidInfo, setPaidInfo] = useState(null);
  const [driverSearching, setDriverSearching] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpStatus, setOtpStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setTraveler((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || '',
        mobile: prev.mobile || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (rideState.emergencyContactDetails?.[0]?.contactPhone) {
      setContacts((prev) =>
        [0, 1, 2].map((i) => ({
          contactName: prev[i].contactName || rideState.emergencyContactDetails[i]?.contactName || '',
          contactPhone: prev[i].contactPhone || rideState.emergencyContactDetails[i]?.contactPhone || '',
          relationship: prev[i].relationship || rideState.emergencyContactDetails[i]?.relationship || 'Trusted',
        }))
      );
    }
  }, [rideState.emergencyContactDetails]);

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
          vehicleType: ['auto', 'car', 'suv'].includes(rideState.vehicleMode) ? rideState.vehicleMode : 'auto',
          partySize: rideState.partySize,
          routeOption: 'fastest',
          isShared: false,
        },
      });
      setQuote(data);
    } catch {
      // keep previous quote
    } finally {
      setQuoteLoading(false);
    }
  }, [rideState.pickupArea, rideState.pickupCoords, rideState.destArea, rideState.destCoords, rideState.vehicleMode, rideState.partySize]);

  useEffect(() => {
    const timer = setTimeout(fetchQuote, 180);
    return () => clearTimeout(timer);
  }, [fetchQuote]);

  const stepDefs = [
    { num: 1, label: t('step1Label') },
    { num: 2, label: t('step2Label') },
    { num: 3, label: t('step3Label') },
    { num: 4, label: t('step4Label') },
  ];

  function goToStep(target) {
    if (target < 1 || target > 4) return;
    if (target > maxCompletedStep + 1) return;
    setDir(target >= step ? 1 : -1);
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectBookingType(type) {
    setBookingCategory(type);
    if (type === 'solo') {
      updateRideState({ withFriends: false, partySize: 1, bookingFor: 'self' });
      setMaxCompletedStep((m) => Math.max(m, 1));
      setDir(1);
      setTimeout(() => setStep(2), 200);
    } else if (type === 'other') {
      updateRideState({ withFriends: false, partySize: 1, bookingFor: 'other' });
      setMaxCompletedStep((m) => Math.max(m, 1));
      setDir(1);
      setTimeout(() => setStep(2), 200);
    } else {
      updateRideState({ withFriends: true, partySize: Math.max(2, rideState.partySize), bookingFor: 'self' });
      setMaxCompletedStep((m) => Math.max(m, 1));
    }
  }

  function resolveAreaInput(val, setter) {
    const matched = allAreas.find((a) => a.name.toLowerCase() === String(val).trim().toLowerCase());
    if (matched) setter(matched.name, { lat: matched.lat, lng: matched.lng });
    else if (val.trim()) setter(val.trim());
  }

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
        setPickupText(targetArea);
        setPickupByName(targetArea, { lat, lng });
        showToast(`GPS detected: ${targetArea}`, 'success');
      } catch {
        setPickupText(localMatch.area.name);
        setPickupByName(localMatch.area.name, { lat, lng });
        showToast(`Matched nearest area: ${localMatch.area.name}`, 'info');
      }
    } catch {
      showToast('Location permission denied or GPS unavailable. Select pickup manually.', 'warning');
    } finally {
      setDetectingLoc(false);
    }
  }

  function validateStep2() {
    const errs = {};
    if (!traveler.fullName.trim()) errs.fullName = t('errName');
    if (!PHONE_RE.test(traveler.mobile.trim())) errs.mobile = t('errPhone');
    if (!EMAIL_RE.test(traveler.email.trim())) errs.email = t('errEmail');
    if (bookingCategory === 'other') {
      if (!traveler.actualName.trim()) errs.actualName = t('errName');
      if (!PHONE_RE.test(traveler.actualPhone.trim())) errs.actualPhone = t('errPhone');
    }
    if (!pickupText.trim() || !destText.trim() || pickupText.trim().toLowerCase() === destText.trim().toLowerCase()) {
      errs.route = t('errSameRoute');
    }
    // Contact 1 MANDATORY
    if (!contacts[0].contactName.trim() || !PHONE_RE.test(contacts[0].contactPhone.trim())) {
      errs.c0 = t('errContact1');
    }
    // Contacts 2 & 3 OPTIONAL (validate if filled)
    [1, 2].forEach((i) => {
      if (contacts[i].contactPhone.trim() && !PHONE_RE.test(contacts[i].contactPhone.trim())) {
        errs[`c${i}`] = t('errContactOpt');
      }
    });

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      showToast('Please fix the highlighted fields to continue.', 'error');
      return false;
    }

    resolveAreaInput(pickupText, setPickupByName);
    resolveAreaInput(destText, setDestByName);
    updateRideState({
      bookingFor: bookingCategory === 'other' ? 'other' : 'self',
      passengerName: bookingCategory === 'other' ? traveler.actualName : traveler.fullName,
      passengerPhone: bookingCategory === 'other' ? traveler.actualPhone : traveler.mobile,
      passengerEmail: traveler.email,
      emergencyContactDetails: contacts,
    });
    setMaxCompletedStep((m) => Math.max(m, 2));
    setDir(1);
    setStep(3);
    return true;
  }

  function validateStep3AndContinue() {
    const veh = getVehicleById(rideState.vehicleMode);
    if (rideState.partySize > veh.capacity) {
      showToast(t('errVehicle'), 'error');
      return;
    }
    setMaxCompletedStep((m) => Math.max(m, 3));
    setDir(1);
    setStep(4);
  }

  const selectedVehicle = getVehicleById(rideState.vehicleMode);
  const selectedVehQuote = quote?.vehicleComparison?.find((x) => x.id === selectedVehicle.id);
  const distanceKm = quote?.distanceKm ?? 8.5;
  const durationMin = quote?.durationMin ?? 22;
  const baseFare = selectedVehicle.baseFare;
  const distanceCharge = Number((distanceKm * selectedVehicle.perKm).toFixed(2));
  const finalAmount = selectedVehQuote?.estimatedFare ?? Math.round(baseFare + distanceCharge);
  const additionalCharges = Math.max(0, Math.round(finalAmount - (baseFare + distanceCharge)));

  async function finalizeBookingOnBackend(method, status, txId) {
    if (submitting || bookingResult) return;
    if (!user) {
      showToast('Please sign in to confirm your booking and save your invoice.', 'info');
      openAuthModal('login');
      return;
    }
    setSubmitting(true);
    setDriverSearching(true);

    try {
      const validContacts = contacts.filter((c) => c.contactPhone && PHONE_RE.test(c.contactPhone));
      if (validContacts.length > 0) {
        await apiRequest('/user/emergency-contacts', { method: 'PUT', body: { contacts } }).catch(() => {});
      }

      const res = await apiRequest('/rides/book', {
        method: 'POST',
        body: {
          vehicleMode: selectedVehicle.id,
          partySize: rideState.partySize,
          withFriends: bookingCategory === 'friends',
          bookingFor: bookingCategory === 'other' ? 'other' : 'self',
          passengerName: bookingCategory === 'other' ? traveler.actualName : traveler.fullName,
          passengerPhone: bookingCategory === 'other' ? traveler.actualPhone : traveler.mobile,
          passengerEmail: traveler.email,
          pickupArea: rideState.pickupArea,
          pickupCoords: rideState.pickupCoords,
          destArea: rideState.destArea,
          destCoords: rideState.destCoords,
          routeOption: 'fastest',
          isShared: false,
          shareLocationConsent: rideState.shareLocationWithContacts,
          paymentMethod: method,
          paymentStatus: status,
          transactionId: txId,
        },
      });

      // Short smooth driver-searching transition
      await new Promise((r) => setTimeout(r, 1500));

      setBookingResult(res);
      setActiveRide({
        rideId: res.ride.id,
        bookingCode: res.booking.booking_code,
        trackingToken: res.ride.tracking_token,
        trackingUrl: res.trackingUrl,
        status: res.ride.status,
      });
      setMaxCompletedStep(4);
      setUpiScreenOpen(false);
      showToast(`${t('bookingConfirmedTitle')} #${res.booking.booking_code}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDriverSearching(false);
      setSubmitting(false);
    }
  }

  async function handlePaymentAction() {
    if (paymentMethod === 'cash') {
      await finalizeBookingOnBackend('cash', 'cash_pending', null);
      return;
    }
    if (paymentMethod === 'razorpay') {
      const ord = await apiRequest('/rides/payments/razorpay-order', {
        method: 'POST',
        body: { amount: finalAmount, bookingRef: invoiceId },
      }).catch(() => ({ mode: 'demo', orderId: `order_demo_${Date.now()}` }));
      showToast(ord.notice || t('razorpayDemoNote'), 'info');
      setUpiScreenOpen(true);
      return;
    }
    // GPay or Other UPI opens dedicated UPI screen
    setUpiScreenOpen(true);
  }

  async function handleSimulateUpiPay() {
    setPayProcessing(true);
    await new Promise((r) => setTimeout(r, 1400));
    const txId = `TXN${Date.now().toString().slice(-8)}${Math.floor(10 + Math.random() * 89)}`;
    setPaidInfo({ txId, method: paymentMethod, status: 'demo_paid' });
    setPayProcessing(false);
    showToast(`${t('paymentSuccessTitle')} — ${txId}`, 'success');
    await finalizeBookingOnBackend(paymentMethod, 'demo_paid', txId);
  }

  async function handleVerifyOtp() {
    if (!bookingResult?.booking?.booking_code || otpInput.length !== 6) return;
    try {
      await apiRequest('/rides/verify-otp', {
        method: 'POST',
        body: { bookingCode: bookingResult.booking.booking_code, otp: otpInput },
      });
      setOtpStatus({ ok: true, msg: t('otpVerifiedSuccess') });
      showToast(t('otpVerifiedSuccess'), 'success');
    } catch (err) {
      setOtpStatus({ ok: false, msg: err.message });
    }
  }

  const progressPct = ((step - 1) / 3) * 100;

  return (
    <div className="container page-shell">
      {/* Header */}
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>{t('wizardBadge')}</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('wizardTitle')}</h1>
          <p className="section-sub">{t('wizardSub')}</p>
        </div>
        <button className="btn btn-sos" onClick={() => setSosModalOpen(true)}>
          <Shield size={16} /> {t('emergencySos')}
        </button>
      </div>

      {/* ELEGANT YAATRI-THEMED 4-STEP PROGRESS INDICATOR BOX */}
      <div
        className="card"
        style={{
          marginBottom: 22,
          background: 'linear-gradient(180deg, #FFF7F0 0%, #FFFFFF 100%)',
          border: '1.5px solid #F4D2B0',
          padding: '22px 24px',
        }}
      >
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {/* Base rail */}
          <div style={{ position: 'absolute', top: 20, left: '12.5%', right: '12.5%', height: 4, background: '#EFE6DC', borderRadius: 4, zIndex: 0 }}>
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              style={{ height: '100%', background: 'linear-gradient(90deg, var(--orange), var(--orange-deep))', borderRadius: 4 }}
            />
          </div>

          {stepDefs.map((s) => {
            const done = s.num < step || (s.num <= maxCompletedStep && s.num !== step);
            const active = s.num === step;
            const clickable = s.num <= maxCompletedStep + 1 && !bookingResult;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => clickable && goToStep(s.num)}
                disabled={!clickable}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: clickable ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  zIndex: 1,
                  padding: 0,
                }}
              >
                <motion.div
                  animate={{ scale: active ? 1.1 : 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    fontSize: '0.96rem',
                    border: `2.5px solid ${active || done ? 'var(--orange)' : '#DDD4CB'}`,
                    background: active ? 'linear-gradient(135deg, var(--orange), var(--orange-deep))' : done ? '#171717' : '#FFFFFF',
                    color: active || done ? '#FFFFFF' : 'var(--text-2)',
                    boxShadow: active ? '0 8px 20px rgba(242, 139, 36, 0.32)' : 'none',
                  }}
                >
                  {done && !active ? <Check size={18} strokeWidth={3} /> : s.num}
                </motion.div>
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: active ? 800 : 600,
                    color: active ? 'var(--orange-deep)' : done ? 'var(--text)' : 'var(--text-2)',
                    textAlign: 'center',
                    lineHeight: 1.25,
                  }}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* WIZARD STEP CONTENT WITH FRAMER MOTION HORIZONTAL TRANSITIONS */}
      <AnimatePresence mode="wait" initial={false}>
        {/* ================= STEP 1: BOOKING TYPE ================= */}
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: dir * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * 32 }}
            transition={{ duration: 0.28 }}
            className="card"
            style={{ padding: 28 }}
          >
            <h2 style={{ fontSize: '1.45rem' }}>{t('step1Title')}</h2>
            <p style={{ color: 'var(--text-2)', marginTop: 4, marginBottom: 22 }}>{t('step1Sub')}</p>

            <div className="grid-3" style={{ gap: 16 }}>
              {[
                { id: 'solo', icon: User, title: t('btSoloTitle'), desc: t('btSoloDesc') },
                { id: 'friends', icon: Users, title: t('btFriendsTitle'), desc: t('btFriendsDesc') },
                { id: 'other', icon: UserPlus, title: t('btOtherTitle'), desc: t('btOtherDesc') },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = bookingCategory === opt.id;
                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileHover={{ y: -4, scale: 1.015 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSelectBookingType(opt.id)}
                    className="card"
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: `2px solid ${active ? 'var(--orange)' : 'var(--border)'}`,
                      background: active ? 'var(--peach-soft)' : '#FFFFFF',
                      boxShadow: active ? '0 12px 28px rgba(242, 139, 36, 0.16)' : 'var(--shadow-sm)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      padding: 22,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <div style={{ width: 52, height: 52, borderRadius: 16, background: active ? 'var(--orange)' : 'var(--peach)', color: active ? '#fff' : 'var(--orange-deep)', display: 'grid', placeItems: 'center' }}>
                        <Icon size={25} />
                      </div>
                      {active && <span className="pill pill-orange"><Check size={12} /> {t('selectedVehicleBtn')}</span>}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.14rem' }}>{opt.title}</h3>
                      <p style={{ fontSize: '0.86rem', color: 'var(--text-2)', marginTop: 5 }}>{opt.desc}</p>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {bookingCategory === 'friends' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  marginTop: 22,
                  padding: 18,
                  borderRadius: 18,
                  background: 'var(--peach-soft)',
                  border: '1.5px solid #F5CFA9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{t('groupSizeLabel')}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--orange-deep)', fontWeight: 600 }}>
                    AUTO (max 3) · CAR (max 4) · SUV (max 6)
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div className="stepper">
                    <button type="button" className="stepper-btn" onClick={() => updateRideState({ partySize: Math.max(2, rideState.partySize - 1) })}><Minus size={15} /></button>
                    <strong style={{ minWidth: 26, textAlign: 'center', fontSize: '1.15rem' }}>{rideState.partySize}</strong>
                    <button type="button" className="stepper-btn" onClick={() => updateRideState({ partySize: Math.min(6, rideState.partySize + 1) })}><Plus size={15} /></button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setMaxCompletedStep((m) => Math.max(m, 1));
                      setDir(1);
                      setStep(2);
                    }}
                  >
                    {t('proceedStep2')} <ArrowRight size={16} />
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* ================= STEP 2: TRAVEL DETAILS ================= */}
        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: dir * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * 32 }}
            transition={{ duration: 0.28 }}
            className="booking-layout"
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Passenger Details */}
              <div className="card">
                <h2 style={{ fontSize: '1.22rem', marginBottom: 14 }}>{t('passengerSection')}</h2>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>{t('fullName')} *</label>
                    <input className={`input ${errors.fullName ? 'input-error' : ''}`} value={traveler.fullName} onChange={(e) => setTraveler((p) => ({ ...p, fullName: e.target.value }))} placeholder="Ananya Krishnan" />
                    {errors.fullName && <span className="field-error">{errors.fullName}</span>}
                  </div>
                  <div className="field">
                    <label>{t('mobileNumber')} *</label>
                    <input className={`input ${errors.mobile ? 'input-error' : ''}`} maxLength={10} value={traveler.mobile} onChange={(e) => setTraveler((p) => ({ ...p, mobile: e.target.value }))} placeholder="9876543210" />
                    {errors.mobile && <span className="field-error">{errors.mobile}</span>}
                  </div>
                  <div className="field">
                    <label>{t('emailAddress')} *</label>
                    <input className={`input ${errors.email ? 'input-error' : ''}`} type="email" value={traveler.email} onChange={(e) => setTraveler((p) => ({ ...p, email: e.target.value }))} placeholder="you@example.com" />
                    {errors.email && <span className="field-error">{errors.email}</span>}
                  </div>
                  <div className="field">
                    <label>{t('passengerCount')} / {t('bookingType')}</label>
                    <div className="input" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, background: 'var(--peach-soft)', borderColor: '#F5CFA8' }}>
                      <span>{bookingCategory === 'solo' ? t('btSoloTitle') : bookingCategory === 'friends' ? t('btFriendsTitle') : t('btOtherTitle')}</span>
                      <span className="pill pill-orange">{rideState.partySize} pax</span>
                    </div>
                  </div>
                </div>

                {bookingCategory === 'other' && (
                  <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: 'var(--peach-soft)', border: '1px solid #F5CFA9' }}>
                    <div className="grid-2" style={{ gap: 10 }}>
                      <div className="field">
                        <label>{t('actualPassengerName')} *</label>
                        <input className={`input ${errors.actualName ? 'input-error' : ''}`} value={traveler.actualName} onChange={(e) => setTraveler((p) => ({ ...p, actualName: e.target.value }))} placeholder="Passenger name" />
                        {errors.actualName && <span className="field-error">{errors.actualName}</span>}
                      </div>
                      <div className="field">
                        <label>{t('actualPassengerPhone')} *</label>
                        <input className={`input ${errors.actualPhone ? 'input-error' : ''}`} maxLength={10} value={traveler.actualPhone} onChange={(e) => setTraveler((p) => ({ ...p, actualPhone: e.target.value }))} placeholder="9876543210" />
                        {errors.actualPhone && <span className="field-error">{errors.actualPhone}</span>}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Journey Details */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ fontSize: '1.22rem' }}>{t('journeySection')}</h2>
                  <button type="button" className="btn btn-peach btn-sm" onClick={handleDetectLocation} disabled={detectingLoc}>
                    <MapPin size={14} /> {detectingLoc ? t('detectingLocation') : t('useMyLocation')}
                  </button>
                </div>

                <datalist id="yaatri-cbe-list">
                  {allAreas.map((a) => <option key={a.name} value={a.name} />)}
                </datalist>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>{t('pickup')} *</label>
                    <input
                      list="yaatri-cbe-list"
                      className="input"
                      value={pickupText}
                      onChange={(e) => {
                        setPickupText(e.target.value);
                        resolveAreaInput(e.target.value, setPickupByName);
                      }}
                      placeholder="Gandhipuram"
                    />
                  </div>
                  <div className="field">
                    <label>{t('destination')} *</label>
                    <input
                      list="yaatri-cbe-list"
                      className="input"
                      value={destText}
                      onChange={(e) => {
                        setDestText(e.target.value);
                        resolveAreaInput(e.target.value, setDestByName);
                      }}
                      placeholder="Airport"
                    />
                  </div>
                </div>
                {errors.route && <div className="field-error" style={{ marginTop: 6 }}>{errors.route}</div>}

                <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
                  <span className="pill pill-orange"><Navigation size={12} /> {t('distanceLbl')}: {distanceKm} km</span>
                  <span className="pill pill-muted"><Clock size={12} /> {t('etaLbl')}: ~{durationMin} min</span>
                </div>
              </div>

              {/* Exactly 3 Emergency Contacts (Contact 1 Mandatory, 2 & 3 Optional) */}
              <div className="card">
                <h2 style={{ fontSize: '1.22rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Shield size={18} color="var(--orange)" /> {t('emergencySection')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[0, 1, 2].map((i) => {
                    const isReq = i === 0;
                    return (
                      <div key={i} style={{ padding: 14, borderRadius: 15, background: isReq ? 'var(--peach-soft)' : 'var(--bg)', border: `1px solid ${errors[`c${i}`] ? 'var(--emergency)' : isReq ? '#F4CFA9' : 'var(--border)'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <strong style={{ fontSize: '0.88rem' }}>{t(`contact${i + 1}Title`)}</strong>
                          <span className={`pill ${isReq ? 'pill-danger' : 'pill-muted'}`} style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                            {isReq ? t('emergencyMandatory') : t('emergencyOptional')}
                          </span>
                        </div>
                        <div className="grid-3" style={{ gap: 8 }}>
                          <input
                            className="input"
                            style={{ background: '#fff' }}
                            placeholder={t('contactName')}
                            value={contacts[i].contactName}
                            onChange={(e) => setContacts((prev) => prev.map((c, idx) => idx === i ? { ...c, contactName: e.target.value } : c))}
                          />
                          <input
                            className="input"
                            style={{ background: '#fff' }}
                            maxLength={10}
                            placeholder={t('mobileNumber')}
                            value={contacts[i].contactPhone}
                            onChange={(e) => setContacts((prev) => prev.map((c, idx) => idx === i ? { ...c, contactPhone: e.target.value } : c))}
                          />
                          <input
                            className="input"
                            style={{ background: '#fff' }}
                            placeholder={t('relationship')}
                            value={contacts[i].relationship}
                            onChange={(e) => setContacts((prev) => prev.map((c, idx) => idx === i ? { ...c, relationship: e.target.value } : c))}
                          />
                        </div>
                        {errors[`c${i}`] && <div className="field-error" style={{ marginTop: 6 }}>{errors[`c${i}`]}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => goToStep(1)}>
                  <ArrowLeft size={16} /> {t('back')}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={validateStep2}>
                  {t('proceedStep3')} <ArrowRight size={16} />
                </button>
              </div>
            </div>

            {/* Live Route Preview Map */}
            <div className="card" style={{ padding: 14, position: 'sticky', top: 88 }}>
              <RouteMap
                pickup={rideState.pickupCoords ? { ...rideState.pickupCoords, area: rideState.pickupArea } : null}
                dest={rideState.destCoords ? { ...rideState.destCoords, area: rideState.destArea } : null}
                routes={quote?.routes}
                selectedRoute="fastest"
                height={360}
              />
              {weather && (
                <div style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--text-2)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{weather.emoji} {Math.round(weather.temperatureC)}°C {weather.condition}</span>
                  <strong>{quoteLoading ? t('loading') : `${distanceKm} km · ~${durationMin} min`}</strong>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ================= STEP 3: PREMIUM VEHICLE SELECTION (AUTO, CAR, SUV ONLY) ================= */}
        {step === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, x: dir * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * 32 }}
            transition={{ duration: 0.28 }}
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              style={{ marginBottom: 20, textAlign: 'center' }}
            >
              <span className="pill pill-orange" style={{ marginBottom: 8 }}>
                {rideState.pickupArea} → {rideState.destArea} · {distanceKm} km
              </span>
              <h2 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)' }}>{t('step3Title')}</h2>
              <p style={{ color: 'var(--text-2)', marginTop: 6 }}>{t('step3Sub')}</p>
            </motion.div>

            {/* Staggered Pop-Up 3-Column Layout */}
            <div className="grid-3" style={{ gap: 20 }}>
              {VEHICLES.map((v, idx) => {
                const cmp = quote?.vehicleComparison?.find((x) => x.id === v.id);
                const estFare = cmp?.estimatedFare ?? Math.round(v.baseFare + distanceKm * v.perKm);
                const eta = cmp?.etaMin ?? v.etaMin;
                const fits = v.capacity >= rideState.partySize;
                const isSelected = rideState.vehicleMode === v.id && fits;

                return (
                  <motion.div
                    key={v.id}
                    initial={{ opacity: 0, y: 34, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: 0.1 + idx * 0.14,
                      type: 'spring',
                      stiffness: 260,
                      damping: 22,
                    }}
                    whileHover={fits ? { y: -6, scale: 1.02 } : {}}
                    onClick={() => fits && updateRideState({ vehicleMode: v.id, customCapacity: v.capacity })}
                    className="card"
                    style={{
                      padding: 18,
                      cursor: fits ? 'pointer' : 'not-allowed',
                      opacity: fits ? 1 : 0.56,
                      border: `2.5px solid ${isSelected ? 'var(--orange)' : 'var(--border)'}`,
                      background: isSelected ? 'linear-gradient(180deg, #FFF8F1 0%, #FFFFFF 100%)' : '#FFFFFF',
                      boxShadow: isSelected
                        ? '0 20px 44px rgba(242, 139, 36, 0.22)'
                        : 'var(--shadow-md)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                        style={{
                          position: 'absolute',
                          top: 14,
                          right: 14,
                          width: 30,
                          height: 30,
                          borderRadius: '50%',
                          background: 'var(--orange)',
                          color: '#fff',
                          display: 'grid',
                          placeItems: 'center',
                          zIndex: 2,
                          boxShadow: '0 4px 12px rgba(242, 139, 36, 0.4)',
                        }}
                      >
                        <Check size={17} strokeWidth={3} />
                      </motion.div>
                    )}

                    {/* Clean studio vehicle image with hover zoom */}
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '4 / 3',
                        borderRadius: 18,
                        overflow: 'hidden',
                        background: '#FAF8F5',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <motion.img
                        src={v.image}
                        alt={v.name}
                        whileHover={fits ? { scale: 1.07 } : {}}
                        transition={{ duration: 0.28 }}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <h3 style={{ fontSize: '1.35rem', fontWeight: 800 }}>{v.name}</h3>
                        <span className="pill pill-muted" style={{ marginTop: 4 }}>
                          <Users size={12} /> {t('maxPassengers', { n: v.capacity })}
                        </span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>{t('estFare')}</div>
                        <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--orange-deep)', lineHeight: 1.1 }}>
                          ₹{estFare}
                        </div>
                      </div>
                    </div>

                    <p style={{ fontSize: '0.86rem', color: 'var(--text-2)', minHeight: 38 }}>
                      {t(v.id === 'auto' ? 'vehAutoDesc' : v.id === 'car' ? 'vehCarDesc' : 'vehSuvDesc')}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', paddingTop: 8, borderTop: '1px solid var(--border)', color: 'var(--text-2)', flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontWeight: 600, color: 'var(--text)' }}>{t('basePlusKm', { base: v.baseFare, rate: v.perKm })}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={13} /> ETA ~{eta} min</span>
                    </div>

                    {!fits ? (
                      <div className="pill pill-danger" style={{ justifyContent: 'center', padding: '8px 12px' }}>
                        <AlertTriangle size={14} /> {t('capacityTooSmall', { n: rideState.partySize })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`btn ${isSelected ? 'btn-orange' : 'btn-primary'} btn-full`}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateRideState({ vehicleMode: v.id, customCapacity: v.capacity });
                        }}
                      >
                        {isSelected ? <><Check size={16} /> {t('selectedVehicleBtn')}</> : t('selectVehicleBtn')}
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 24 }}>
              <button type="button" className="btn btn-outline" onClick={() => goToStep(2)}>
                <ArrowLeft size={16} /> {t('back')}
              </button>
              <button
                type="button"
                className="btn btn-orange btn-lg"
                disabled={rideState.partySize > selectedVehicle.capacity}
                onClick={validateStep3AndContinue}
              >
                {t('proceedStep4')} <ArrowRight size={16} />
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= STEP 4: INVOICE, PAYMENT, DRIVER & EMAIL/OTP ================= */}
        {step === 4 && (
          <motion.div
            key="step-4"
            initial={{ opacity: 0, x: dir * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * 32 }}
            transition={{ duration: 0.28 }}
          >
            {driverSearching ? (
              <div className="card" style={{ maxWidth: 520, margin: '24px auto', textAlign: 'center', padding: 48 }}>
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }} style={{ display: 'inline-block', marginBottom: 16 }}>
                  <Loader2 size={46} color="#F28B24" />
                </motion.div>
                <h2>{t('searchingDriver')}</h2>
                <p style={{ color: 'var(--text-2)', marginTop: 8 }}>{selectedVehicle.name} • {rideState.pickupArea} → {rideState.destArea}</p>
              </div>
            ) : bookingResult ? (
              /* BOOKING CONFIRMED + DRIVER + EMAIL PREVIEW + OTP */
              <div className="stack" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="card card-peach"
                  style={{ textAlign: 'center', padding: 30 }}
                >
                  <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--success)', color: '#fff', display: 'grid', placeItems: 'center', margin: '0 auto 14px', boxShadow: '0 10px 26px rgba(38,155,104,0.32)' }}>
                    <CheckCircle2 size={34} />
                  </div>
                  <h2 style={{ fontSize: '1.6rem' }}>{t('bookingConfirmedTitle')}</h2>
                  <p style={{ color: '#4A3B2D', marginTop: 6 }}>
                    {t('bookingIdLbl')}: <strong>{bookingResult.booking.booking_code}</strong> · {bookingResult.payment?.method?.toUpperCase()} ({bookingResult.payment?.status})
                    {bookingResult.payment?.transactionId && ` · ${t('transactionIdLbl')}: ${bookingResult.payment.transactionId}`}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                    <Link to={`/track/${bookingResult.ride.tracking_token}`} className="btn btn-primary btn-lg">
                      <Navigation size={16} /> {t('openLiveTracking')}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline btn-lg"
                      onClick={() => {
                        setBookingResult(null);
                        setPaidInfo(null);
                        setUpiScreenOpen(false);
                        setOtpStatus(null);
                        setOtpInput('');
                        setStep(1);
                      }}
                    >
                      {t('bookAnother')}
                    </button>
                  </div>
                </motion.div>

                <div className="grid-2">
                  {/* Assigned Driver Card */}
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h3 style={{ fontSize: '1.15rem' }}>{t('assignedDriverTitle')}</h3>
                      <span className="pill pill-warning">{bookingResult.driver?.isSimulated ? 'Demo Driver' : 'Verified Driver'}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, background: 'var(--bg)', borderRadius: 16, border: '1px solid var(--border)', marginBottom: 12 }}>
                      <div style={{ width: 54, height: 54, borderRadius: 16, background: '#171717', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '1.2rem' }}>
                        {(bookingResult.driver?.name || 'YD').split(' ').map((x) => x[0]).join('').slice(0, 2)}
                      </div>
                      <div>
                        <strong style={{ fontSize: '1.05rem' }}>{bookingResult.driver?.name}</strong>
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-2)', display: 'flex', gap: 10, marginTop: 2 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Star size={13} fill="#F28B24" color="#F28B24" /> {bookingResult.driver?.rating}</span>
                          <span>ETA ~{bookingResult.driver?.etaMinutes || 4} min</span>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.85rem' }}>
                      <div><span style={{ color: 'var(--text-2)' }}>{t('vehicleModelLbl')}:</span><br /><strong>{bookingResult.driver?.modelName}</strong></div>
                      <div><span style={{ color: 'var(--text-2)' }}>{t('regNumberLbl')}:</span><br /><strong>{bookingResult.driver?.plateNumber}</strong></div>
                      <div><span style={{ color: 'var(--text-2)' }}>{t('mobileNumber')}:</span><br /><strong>{bookingResult.driver?.phone}</strong></div>
                      <div><span style={{ color: 'var(--text-2)' }}>{t('pickup')}:</span><br /><strong>{rideState.pickupArea}</strong></div>
                    </div>
                    {bookingResult.driver?.isSimulated && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-2)', marginTop: 10 }}>{t('demoDriverNote')}</p>
                    )}
                  </div>

                  {/* Email Confirmation Preview & Backend OTP Verification */}
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 7 }}><Mail size={18} color="var(--orange)" /> {t('emailPreviewTitle')}</h3>
                      <span className="pill pill-warning">Demo Email</span>
                    </div>
                    <div style={{ padding: 12, borderRadius: 14, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: '0.82rem', marginBottom: 12 }}>
                      <div><strong>To:</strong> {bookingResult.emailPreview?.to}</div>
                      <div><strong>{t('emailSubjectLbl')}:</strong> {bookingResult.emailPreview?.subject}</div>
                      <div style={{ marginTop: 6, color: 'var(--text-2)' }}>
                        {bookingResult.emailPreview?.passengerName} • {bookingResult.emailPreview?.pickupArea} → {bookingResult.emailPreview?.destArea} • {bookingResult.emailPreview?.vehicleType} • ₹{bookingResult.emailPreview?.fare}
                      </div>
                      <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 10, background: 'var(--peach)', color: 'var(--orange-deep)', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <KeyRound size={15} /> OTP: {bookingResult.otp?.demoOtp}
                      </div>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-2)', marginTop: 6 }}>{t('emailDemoNote')}</p>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="input"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder={t('otpInputPlaceholder')}
                      />
                      <button type="button" className="btn btn-primary" onClick={handleVerifyOtp} disabled={otpInput.length !== 6}>
                        {t('otpVerifyBtn')}
                      </button>
                    </div>
                    {otpStatus && (
                      <div style={{ marginTop: 8, fontSize: '0.82rem', fontWeight: 700, color: otpStatus.ok ? 'var(--success)' : 'var(--emergency)' }}>
                        {otpStatus.msg}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : upiScreenOpen ? (
              /* DEDICATED DEMO UPI PAYMENT SCREEN */
              <div className="card" style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center', padding: 28 }}>
                <span className="pill pill-warning" style={{ marginBottom: 10 }}>{t('upiDemoBanner')}</span>
                <h2 style={{ fontSize: '1.4rem' }}>{t('upiScreenTitle')}</h2>
                <p style={{ color: 'var(--text-2)', fontSize: '0.86rem', marginTop: 4 }}>
                  {t('bookingIdLbl')}: <strong>{invoiceId}</strong> · {paymentMethod.toUpperCase()}
                </p>

                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.3rem', fontWeight: 800, color: 'var(--orange-deep)', margin: '12px 0' }}>
                  ₹{finalAmount}
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                  <SimulatedQrSvg />
                </div>

                <div style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: '0.85rem', marginBottom: 16 }}>
                  {t('demoUpiId')}: <strong>yaatri.demo@upi</strong>
                </div>

                {payProcessing ? (
                  <div style={{ padding: 14, fontWeight: 700, color: 'var(--orange-deep)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
                    <Loader2 size={18} /> {t('processingPayment')}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button type="button" className="btn btn-orange btn-lg btn-full" onClick={handleSimulateUpiPay}>
                      <CheckCircle2 size={18} /> {t('payNowBtn')} (₹{finalAmount})
                    </button>
                    <button type="button" className="btn btn-outline btn-full" onClick={() => setUpiScreenOpen(false)}>
                      {t('back')}
                    </button>
                  </div>
                )}
                {paidInfo && <div className="pill pill-success" style={{ marginTop: 10 }}>{paidInfo.txId}</div>}
              </div>
            ) : (
              /* INVOICE + 4 PAYMENT METHODS */
              <div className="booking-layout">
                {/* Invoice */}
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h2 style={{ fontSize: '1.28rem', display: 'flex', alignItems: 'center', gap: 8 }}><Receipt size={20} color="var(--orange)" /> {t('invoiceTitle')}</h2>
                    <span className="pill pill-muted">{invoiceId}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('fullName')}</span><strong>{bookingCategory === 'other' ? traveler.actualName : traveler.fullName}</strong></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('pickup')} → {t('destination')}</span><strong>{rideState.pickupArea} → {rideState.destArea}</strong></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('distanceLbl')}</span><strong>{distanceKm} km (~{durationMin} min)</strong></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}><Car size={13} style={{ verticalAlign: -2 }} /> Vehicle</span><strong>{selectedVehicle.name} ({rideState.partySize} pax)</strong></div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '4px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('baseFareLbl')}</span><span>₹{baseFare}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('distanceChargeLbl')} ({distanceKm} × ₹{selectedVehicle.perKm})</span><span>₹{distanceCharge}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-2)' }}>{t('additionalChargeLbl')}</span><span>₹{additionalCharges}</span></div>
                    <div style={{ borderTop: '2px dashed var(--border)', paddingTop: 12, marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '1.05rem' }}>{t('finalPayableLbl')}</strong>
                      <strong style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.8rem', color: 'var(--orange-deep)' }}>₹{finalAmount}</strong>
                    </div>
                  </div>
                </div>

                {/* Payment Options */}
                <div className="card">
                  <h2 style={{ fontSize: '1.22rem', marginBottom: 14 }}>{t('paymentMethodsTitle')}</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[
                      { id: 'cash', icon: Banknote, title: t('pmCash'), sub: t('pmCashSub') },
                      { id: 'gpay', icon: Smartphone, title: t('pmGpay'), sub: t('pmGpaySub') },
                      { id: 'razorpay', icon: CreditCard, title: t('pmRazorpay'), sub: t('pmRazorpaySub') },
                      { id: 'upi', icon: QrCode, title: t('pmUpi'), sub: t('pmUpiSub') },
                    ].map((pm) => {
                      const Icon = pm.icon;
                      const active = paymentMethod === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className="card card-tight"
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            border: `2px solid ${active ? 'var(--orange)' : 'var(--border)'}`,
                            background: active ? 'var(--peach-soft)' : '#fff',
                          }}
                        >
                          <div style={{ width: 40, height: 40, borderRadius: 12, background: active ? 'var(--orange)' : 'var(--bg)', color: active ? '#fff' : 'var(--text)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                            <Icon size={20} />
                          </div>
                          <div style={{ flex: 1 }}>
                            <strong style={{ fontSize: '0.94rem' }}>{pm.title}</strong>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>{pm.sub}</div>
                          </div>
                          {active && <CheckCircle2 size={19} color="#E87519" />}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                    <button type="button" className="btn btn-outline" onClick={() => goToStep(3)}>
                      <ArrowLeft size={16} /> {t('back')}
                    </button>
                    <button type="button" className="btn btn-orange btn-lg" style={{ flex: 1 }} onClick={handlePaymentAction} disabled={submitting}>
                      {paymentMethod === 'cash' ? t('confirmCashBtn') : t('proceedPayBtn')}
                    </button>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-2)', textAlign: 'center', marginTop: 8 }}>
                    {t('upiDemoBanner')}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
