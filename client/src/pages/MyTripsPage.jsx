import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, Calendar, Star, Plus, Trash2, Navigation, Award, Shield, Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRide } from '../context/RideContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import RatingModal from '../components/RatingModal';

export default function MyTripsPage() {
  const { user, openAuthModal } = useAuth();
  const { setDestByName, allAreas } = useRide();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [trips, setTrips] = useState([]);
  const [scheduled, setScheduled] = useState([]);
  const [saved, setSaved] = useState([]);
  const [profileStats, setProfileStats] = useState(null);
  const [ratingToken, setRatingToken] = useState(null);
  const [loading, setLoading] = useState(false);

  const [newFav, setNewFav] = useState({ label: 'Office', areaName: 'Saravanampatti' });
  const [schedForm, setSchedForm] = useState({
    pickupArea: 'Gandhipuram',
    destArea: 'Airport',
    vehicleType: 'car',
    partySize: 1,
    scheduledFor: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [tr, sc, sv, pr] = await Promise.all([
        apiRequest('/rides/my-trips'),
        apiRequest('/rides/scheduled'),
        apiRequest('/user/saved-locations'),
        apiRequest('/user/profile'),
      ]);
      setTrips(tr.trips || []);
      setScheduled(sc.scheduled || []);
      setSaved(sv.locations || []);
      setProfileStats(pr);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function addFav(e) {
    e.preventDefault();
    try {
      await apiRequest('/user/saved-locations', { method: 'POST', body: newFav });
      showToast(`Saved ${newFav.label}: ${newFav.areaName}`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function removeFav(id) {
    await apiRequest(`/user/saved-locations/${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function createSchedule(e) {
    e.preventDefault();
    try {
      await apiRequest('/rides/scheduled', { method: 'POST', body: schedForm });
      showToast('Ride scheduled!', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function cancelSchedule(id) {
    await apiRequest(`/rides/scheduled/${id}`, { method: 'PUT', body: { status: 'cancelled' } });
    showToast('Scheduled ride cancelled.', 'info');
    loadAll();
  }

  if (!user) {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <h2>Sign in to view My Trips</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>Access your personalised dashboard, trip history, scheduled rides, and smart favourites.</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => openAuthModal('login')}>Login / Sign Up</button>
        </div>
      </div>
    );
  }

  const activeTrip = trips.find((t) => ['searching', 'driver_assigned', 'approaching', 'in_progress'].includes(t.ride_status || t.status));

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>Passenger Dashboard</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Welcome back, {user.fullName.split(' ')[0]}</h1>
          <p className="section-sub">Your trips, upcoming scheduled rides, smart favourites, and safety status in one place.</p>
        </div>
        <Link to="/book" className="btn btn-primary"><Plus size={16} /> Book New Ride</Link>
      </div>

      {/* KPI Row */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Total Trips</div><div className="stat-value">{trips.length}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Reward Points</div><div className="stat-value" style={{ color: 'var(--orange-deep)' }}>{profileStats?.wallet?.reward_points ?? 0}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Saved Places</div><div className="stat-value">{saved.length}</div></div>
        <div className="card"><div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Safety Contacts</div><div className="stat-value" style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}><Shield size={22} /> {profileStats?.emergencyContacts?.length || 0}/3</div></div>
      </div>

      {/* Active Ride Card */}
      {activeTrip && (
        <div className="card card-peach" style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <span className="pill pill-orange" style={{ marginBottom: 6 }}>ACTIVE RIDE · #{activeTrip.booking_code}</span>
            <h3>{activeTrip.pickup_area} → {activeTrip.dest_area}</h3>
            <p style={{ fontSize: '0.86rem', color: '#4A3C30' }}>
              Status: <strong>{String(activeTrip.ride_status || activeTrip.status).replace('_', ' ')}</strong> · {activeTrip.vehicle_type.toUpperCase()} · Est. ₹{activeTrip.total_estimated_fare}
            </p>
          </div>
          <Link to={`/track/${activeTrip.tracking_token}`} className="btn btn-primary">
            <Navigation size={15} /> Open Live Tracking
          </Link>
        </div>
      )}

      {/* Smart Favourites + Scheduler */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <h3 style={{ fontSize: '1.12rem', marginBottom: 12 }}>Smart Favourites</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            {saved.map((loc) => (
              <div key={loc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '10px 12px', background: 'var(--bg)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <div>
                  <strong>{loc.label}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>{loc.area_name}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-peach btn-sm"
                    onClick={() => {
                      setDestByName(loc.area_name, { lat: Number(loc.lat), lng: Number(loc.lng) });
                      navigate(`/book?dest=${encodeURIComponent(loc.area_name)}`);
                    }}
                  >
                    <MapPin size={13} /> Book to {loc.label}
                  </button>
                  <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => removeFav(loc.id)} aria-label="Remove">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={addFav} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="input" style={{ flex: 1, minWidth: 110 }} placeholder="Label (e.g. Gym)" value={newFav.label} onChange={(e) => setNewFav((p) => ({ ...p, label: e.target.value }))} required />
            <select className="select" style={{ flex: 1, minWidth: 130 }} value={newFav.areaName} onChange={(e) => setNewFav((p) => ({ ...p, areaName: e.target.value }))}>
              {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
            </select>
            <button type="submit" className="btn btn-outline btn-sm">Save</button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ fontSize: '1.12rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}><Calendar size={17} color="var(--orange)" /> Schedule a Ride</h3>
          <form onSubmit={createSchedule} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="grid-2" style={{ gap: 8 }}>
              <select className="select" value={schedForm.pickupArea} onChange={(e) => setSchedForm((p) => ({ ...p, pickupArea: e.target.value }))}>
                {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </select>
              <select className="select" value={schedForm.destArea} onChange={(e) => setSchedForm((p) => ({ ...p, destArea: e.target.value }))}>
                {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </select>
            </div>
            <div className="grid-2" style={{ gap: 8 }}>
              <input type="datetime-local" className="input" min={new Date().toISOString().slice(0, 16)} value={schedForm.scheduledFor} onChange={(e) => setSchedForm((p) => ({ ...p, scheduledFor: e.target.value }))} required />
              <select className="select" value={schedForm.vehicleType} onChange={(e) => setSchedForm((p) => ({ ...p, vehicleType: e.target.value }))}>
                {['auto', 'car', 'suv', 'taxi', 'bike', 'van', 'ev'].map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Schedule Ride</button>
          </form>

          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {scheduled.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>No upcoming scheduled rides yet.</div>
            ) : (
              scheduled.map((s) => (
                <div key={s.id} style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', gap: 8 }}>
                  <div>
                    <strong>{s.pickup_area} → {s.dest_area}</strong>
                    <div style={{ color: 'var(--text-2)' }}><Clock size={11} style={{ verticalAlign: -1 }} /> {new Date(s.scheduled_for).toLocaleString()} · {s.vehicle_type.toUpperCase()}</div>
                  </div>
                  {s.status === 'scheduled' ? (
                    <button className="btn btn-outline btn-sm" onClick={() => cancelSchedule(s.id)}>Cancel</button>
                  ) : (
                    <span className="pill pill-muted">{s.status}</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Trip History */}
      <h2 style={{ fontSize: '1.35rem', marginBottom: 12 }}>Trip History</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Date</th>
              <th>Vehicle</th>
              <th>Pickup → Destination</th>
              <th>Passenger</th>
              <th>Fare</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8}>Loading trips...</td></tr>
            ) : trips.length === 0 ? (
              <tr><td colSpan={8}>No trips booked yet. Start your first journey!</td></tr>
            ) : (
              trips.map((tr) => (
                <tr key={tr.id}>
                  <td><strong>{tr.booking_code}</strong></td>
                  <td>{new Date(tr.created_at).toLocaleDateString()}</td>
                  <td>{tr.vehicle_type.toUpperCase()}</td>
                  <td>{tr.pickup_area} → {tr.dest_area}</td>
                  <td>{tr.passenger_name} {tr.booking_for === 'other' && <span className="pill pill-muted" style={{ fontSize: '0.68rem' }}>Other</span>}</td>
                  <td><strong>₹{tr.confirmed_fare || tr.total_estimated_fare}</strong></td>
                  <td>
                    <span className={`pill ${tr.status === 'completed' ? 'pill-success' : tr.status === 'cancelled' ? 'pill-danger' : 'pill-orange'}`}>
                      {String(tr.ride_status || tr.status).replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {tr.tracking_token && (
                        <Link to={`/track/${tr.tracking_token}`} className="btn btn-outline btn-sm">View</Link>
                      )}
                      {tr.status === 'completed' && !tr.user_rating && (
                        <button className="btn btn-peach btn-sm" onClick={() => setRatingToken(tr.tracking_token)}>
                          <Star size={13} /> Rate
                        </button>
                      )}
                      {tr.user_rating && (
                        <span className="pill pill-muted"><Star size={11} fill="#F28B24" color="#F28B24" /> {tr.user_rating}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
        <Link to="/wallet" className="btn btn-outline">Open My Wallet</Link>
        <Link to="/rewards" className="btn btn-outline"><Award size={15} /> Rewards & Loyalty</Link>
      </div>

      {ratingToken && <RatingModal trackingToken={ratingToken} onClose={() => setRatingToken(null)} onSaved={loadAll} />}
    </div>
  );
}
