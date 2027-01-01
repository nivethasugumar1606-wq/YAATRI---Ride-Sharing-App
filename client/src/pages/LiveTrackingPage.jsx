import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Shield, Car, Clock, Star, XCircle, CheckCircle2, Navigation } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useRide } from '../context/RideContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import RouteMap from '../components/RouteMap';
import ShareLocationButton from '../components/ShareLocationButton';
import DriverInfoModal from '../components/DriverInfoModal';
import RatingModal from '../components/RatingModal';

export default function LiveTrackingPage() {
  const { token: paramToken } = useParams();
  const { activeRide, setSosModalOpen, setDriverModalOpen } = useRide();
  const { socket, connected } = useSocket();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const token = paramToken || activeRide?.trackingToken;
  const [ride, setRide] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Changed travel plans');
  const [ratingOpen, setRatingOpen] = useState(false);

  const loadRide = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/rides/track/${token}`);
      setRide(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRide();
  }, [loadRide]);

  useEffect(() => {
    if (!socket || !token) return;
    socket.emit('ride:join', token);
    const onLoc = (loc) => {
      setRide((prev) => prev ? { ...prev, currentLocation: { lat: loc.lat, lng: loc.lng }, etaMinutes: loc.etaMinutes ?? prev.etaMinutes } : prev);
    };
    const onUpd = (upd) => {
      setRide((prev) => prev ? { ...prev, status: upd.status, etaMinutes: upd.etaMinutes ?? prev.etaMinutes } : prev);
      showToast(`Ride update: ${String(upd.status || '').replace('_', ' ')}`, 'info');
      if (upd.status === 'completed') setRatingOpen(true);
    };
    socket.on('ride:location', onLoc);
    socket.on('ride:update', onUpd);
    return () => {
      socket.emit('ride:leave', token);
      socket.off('ride:location', onLoc);
      socket.off('ride:update', onUpd);
    };
  }, [socket, token, showToast]);

  async function handleCancel() {
    try {
      await apiRequest(`/rides/${token}/cancel`, { method: 'POST', body: { reason: cancelReason } });
      setRide((prev) => ({ ...prev, status: 'cancelled' }));
      setCancelOpen(false);
      showToast('Ride cancelled. Demo refund recorded.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  if (!token) {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <Navigation size={36} color="var(--orange)" style={{ margin: '0 auto 12px' }} />
          <h2>No Active Ride Selected</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>
            Book a ride or open a secure tracking link from My Trips to follow real-time Socket.IO vehicle updates.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <Link to="/book" className="btn btn-primary">Book a Ride</Link>
            <Link to="/trips" className="btn btn-outline">My Trips</Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <div className="container page-shell"><div className="card">Loading secure ride tracking...</div></div>;
  if (error) return <div className="container page-shell"><div className="card" style={{ color: 'var(--emergency)' }}><strong>Tracking Unavailable:</strong> {error}</div></div>;
  if (!ride) return null;

  const statusTone =
    ride.status === 'completed' ? 'pill-success' :
    ride.status === 'cancelled' ? 'pill-danger' : 'pill-orange';

  return (
    <div className="container page-shell">
      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className={`pill ${statusTone}`}>{ride.status.replace('_', ' ').toUpperCase()}</span>
            <span className="pill pill-muted">
              <span className={connected ? 'pulse-dot' : 'pulse-dot-red'} /> {connected ? 'Socket.IO Live' : 'Reconnecting'}
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)' }}>Live Tracking · #{ride.bookingCode}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <ShareLocationButton trackingToken={ride.trackingToken} bookingCode={ride.bookingCode} className="btn btn-outline" />
          <button className="btn btn-sos" onClick={() => setSosModalOpen(true)}><Shield size={16} /> {t('sos')}</button>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card" style={{ padding: 14 }}>
          <RouteMap
            pickup={ride.pickup}
            dest={ride.dest}
            vehicleLocation={ride.currentLocation}
            height={420}
          />
          <div style={{ marginTop: 10, fontSize: '0.78rem', color: 'var(--text-2)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span>Driver position updates arrive via Socket.IO room when the Driver Dashboard pushes updates.</span>
            <span>Secure token access enabled</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Estimated Arrival</div>
                <div className="stat-value" style={{ color: 'var(--orange-deep)' }}>
                  {ride.status === 'completed' ? 'Arrived' : ride.status === 'cancelled' ? 'Cancelled' : `${ride.etaMinutes} min`}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>{ride.confirmedFare ? 'Confirmed Fare' : 'Estimated Fare'}</div>
                <div className="stat-value">₹{ride.confirmedFare || ride.estimatedFare}</div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div><strong style={{ color: 'var(--success)' }}>Pickup:</strong> {ride.pickup.area}</div>
              <div><strong>Destination:</strong> {ride.dest.area}</div>
              <div style={{ display: 'flex', gap: 14, color: 'var(--text-2)', fontSize: '0.82rem' }}>
                <span><Clock size={12} style={{ verticalAlign: -2 }} /> ~{ride.durationMin} min</span>
                <span>{ride.distanceKm} km</span>
                <span>{ride.partySize} passenger(s)</span>
              </div>
            </div>
          </div>

          {ride.driver && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <span className="pill pill-success" style={{ marginBottom: 6 }}>Verified Driver</span>
                  <h3 style={{ fontSize: '1.1rem' }}>{ride.driver.name}</h3>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-2)', display: 'flex', gap: 10, marginTop: 2 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Car size={13} /> {ride.driver.modelName}</span>
                    <span>{ride.driver.plateNumber}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Star size={13} fill="#F28B24" color="#F28B24" /> <strong>{ride.driver.rating}</strong> ({ride.driver.trips} trips)
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => setDriverModalOpen(true)}>
                  {t('driverDetails')}
                </button>
              </div>
            </div>
          )}

          <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {ride.status === 'completed' ? (
              <button className="btn btn-orange btn-full" onClick={() => setRatingOpen(true)}>
                <CheckCircle2 size={16} /> Rate Driver & Leave Feedback
              </button>
            ) : ride.status !== 'cancelled' ? (
              <>
                <button className="btn btn-outline" style={{ flex: 1, color: 'var(--emergency)', borderColor: '#F7C7C6' }} onClick={() => setCancelOpen(true)}>
                  <XCircle size={15} /> {t('cancelRide')}
                </button>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={loadRide}>
                  Refresh Status
                </button>
              </>
            ) : (
              <Link to="/book" className="btn btn-primary btn-full">Book Another Ride</Link>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Modal */}
      {cancelOpen && (
        <div className="modal-backdrop" onClick={() => setCancelOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Cancel Ride #{ride.bookingCode}?</h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-2)', marginTop: 4 }}>Please select a cancellation reason.</p>
            <select className="select" style={{ marginTop: 14 }} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}>
              <option>Changed travel plans</option>
              <option>Driver ETA too long</option>
              <option>Booked wrong pickup or destination</option>
              <option>Found another ride</option>
            </select>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn btn-outline" onClick={() => setCancelOpen(false)}>Keep Ride</button>
              <button className="btn btn-sos" onClick={handleCancel}>Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}

      <DriverInfoModal ride={ride} />
      {ratingOpen && <RatingModal trackingToken={token} onClose={() => setRatingOpen(false)} onSaved={loadRide} />}
    </div>
  );
}
