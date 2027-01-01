import React, { useEffect, useState, useCallback } from 'react';
import { Shield, Car, Star, Navigation, CheckCircle2, Power } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function DriverDashboardPage() {
  const { user, openAuthModal } = useAuth();
  const { setSosModalOpen } = useRide();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user || !['driver', 'admin'].includes(user.role)) return;
    setError('');
    try {
      const d = await apiRequest('/driver/dashboard');
      setData(d);
    } catch (err) {
      setError(err.message);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  async function toggleOnline() {
    if (!data?.driver) return;
    setBusy(true);
    try {
      const res = await apiRequest('/driver/toggle-online', { method: 'POST', body: { isOnline: !data.driver.is_online } });
      setData((prev) => ({ ...prev, driver: { ...prev.driver, is_online: res.driver.is_online } }));
      showToast(res.driver.is_online ? 'You are now ONLINE for ride requests.' : 'You are now OFFLINE.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(ride, action) {
    try {
      const body = { action };
      if (action === 'location') {
        const curLat = Number(ride.current_lat || ride.pickup_lat || 11.0183);
        const curLng = Number(ride.current_lng || ride.pickup_lng || 76.9685);
        const dLat = Number(ride.dest_lat || 11.0300);
        const dLng = Number(ride.dest_lng || 77.0434);
        body.lat = Number((curLat + (dLat - curLat) * 0.25).toFixed(6));
        body.lng = Number((curLng + (dLng - curLng) * 0.25).toFixed(6));
      }
      await apiRequest(`/driver/ride/${ride.tracking_token}/action`, { method: 'POST', body });
      showToast(`Action '${action}' broadcasted live via Socket.IO!`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  if (!user || !['driver', 'admin'].includes(user.role)) {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <Car size={34} color="var(--orange)" style={{ margin: '0 auto 10px' }} />
          <h2>Driver Dashboard Access</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>
            Sign in with a Driver account (demo: <strong>driver@yaatri.in</strong> / <strong>Driver@123</strong>) to manage rides and push real-time tracking updates.
          </p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => openAuthModal('login')}>Sign In as Driver</button>
        </div>
      </div>
    );
  }

  if (error) return <div className="container page-shell"><div className="card">{error}</div></div>;
  if (!data) return <div className="container page-shell"><div className="card">Loading driver portal...</div></div>;

  const { driver, rides } = data;

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-success" style={{ marginBottom: 6 }}>
            <CheckCircle2 size={12} /> {driver.verification_status.toUpperCase()} DRIVER
          </span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{driver.full_name}</h1>
          <p className="section-sub">{driver.model_name} · {driver.plate_number} · {driver.capacity} seats</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className={`btn ${driver.is_online ? 'btn-success' : 'btn-outline'}`} disabled={busy} onClick={toggleOnline}>
            <Power size={16} /> {driver.is_online ? 'ONLINE' : 'OFFLINE'}
          </button>
          <button className="btn btn-sos" onClick={() => setSosModalOpen(true)}>
            <Shield size={16} /> {t('emergencySos')}
          </button>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 22 }}>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Estimated Earnings</div><div className="stat-value">₹{Math.round(Number(driver.total_earnings || 0)).toLocaleString()}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Completed Trips</div><div className="stat-value">{driver.total_trips}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Driver Rating</div><div className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Star size={20} fill="#F28B24" color="#F28B24" /> {driver.rating}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Active Area</div><div className="stat-value" style={{ fontSize: '1.25rem' }}>{driver.current_area}</div></div>
      </div>

      <h2 style={{ fontSize: '1.35rem', marginBottom: 12 }}>Incoming & Active Rides</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {rides.length === 0 ? (
          <div className="card">No assigned or incoming rides right now. Book a ride from another tab to test live dispatch!</div>
        ) : (
          rides.map((r) => (
            <div key={r.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <span className={`pill ${r.status === 'completed' ? 'pill-success' : r.status === 'cancelled' ? 'pill-danger' : 'pill-orange'}`} style={{ marginBottom: 6 }}>
                    {r.status.replace('_', ' ').toUpperCase()} · #{r.booking_code}
                  </span>
                  <h3 style={{ fontSize: '1.08rem' }}>{r.pickup_area} → {r.dest_area}</h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', marginTop: 3 }}>
                    Passenger: <strong>{r.passenger_name}</strong> ({r.passenger_phone}) · {r.party_size} seat(s) · Est. Fare ₹{r.total_estimated_fare}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['searching', 'driver_assigned'].includes(r.status) && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => runAction(r, 'accept')}>Accept</button>
                      <button className="btn btn-outline btn-sm" onClick={() => runAction(r, 'reject')}>Reject</button>
                    </>
                  )}
                  {r.status === 'approaching' && (
                    <>
                      <button className="btn btn-orange btn-sm" onClick={() => runAction(r, 'start')}>Start Ride</button>
                      <button className="btn btn-outline btn-sm" onClick={() => runAction(r, 'location')}><Navigation size={13} /> Push GPS Step</button>
                    </>
                  )}
                  {r.status === 'in_progress' && (
                    <>
                      <button className="btn btn-outline btn-sm" onClick={() => runAction(r, 'location')}><Navigation size={13} /> Push GPS Step</button>
                      <button className="btn btn-success btn-sm" onClick={() => runAction(r, 'complete')}>Complete Ride</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
