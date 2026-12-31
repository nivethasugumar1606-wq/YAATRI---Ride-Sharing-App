import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Clock, Leaf, ArrowRight, MapPin } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useRide } from '../context/RideContext';
import { useToast } from '../context/ToastContext';

export default function AvailableRidesPage() {
  const [data, setData] = useState({ vehicles: [], popularRides: [] });
  const [loading, setLoading] = useState(true);
  const { setPickupByName, setDestByName, updateRideState } = useRide();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/rides/available')
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  function selectPopularRide(ride) {
    setPickupByName(ride.pickup);
    setDestByName(ride.dest);
    updateRideState({ vehicleMode: ride.vehicleType });
    showToast(`Destination auto-populated: ${ride.dest}`, 'success');
    navigate(`/book?vehicle=${ride.vehicleType}&dest=${encodeURIComponent(ride.dest)}`);
  }

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>Live Fleet Overview</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Available Rides in Coimbatore</h1>
          <p className="section-sub">Click any corridor card to automatically populate pickup, destination, and vehicle type.</p>
        </div>
      </div>

      {loading ? (
        <div className="card">Loading real-time fleet availability...</div>
      ) : (
        <>
          <div className="grid-2" style={{ marginBottom: 28 }}>
            {data.popularRides.map((r) => (
              <button
                key={r.id}
                className="card"
                style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, width: '100%' }}
                onClick={() => selectPopularRide(r)}
              >
                <div>
                  <span className="pill pill-peach pill-orange" style={{ marginBottom: 8 }}>{r.tag}</span>
                  <h3 style={{ fontSize: '1.12rem' }}>{r.title}</h3>
                  <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: '0.82rem', color: 'var(--text-2)', flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={13} /> {r.vehicleType.toUpperCase()}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Users size={13} /> {r.seatsOpen} open seats</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={13} /> ETA ~{r.etaMin} min</span>
                  </div>
                </div>
                <span className="btn btn-primary btn-sm">Use Route <ArrowRight size={14} /></span>
              </button>
            ))}
          </div>

          <h2 style={{ fontSize: '1.35rem', marginBottom: 12 }}>Vehicle Availability Matrix</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Capacity</th>
                  <th>Online Units</th>
                  <th>Nearest Area</th>
                  <th>Eco Rating</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.vehicles.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img src={v.image} alt={v.name} style={{ width: 52, height: 38, objectFit: 'cover', borderRadius: 8, background: 'var(--bg)' }} />
                        <strong>{v.name}</strong>
                      </div>
                    </td>
                    <td>{v.capacity} {v.capacity === 1 ? 'seat' : 'seats'}</td>
                    <td><strong>{v.availableCount}</strong></td>
                    <td>{v.nearestArea}</td>
                    <td><span className="pill pill-success"><Leaf size={11} /> {v.ecoRating}</span></td>
                    <td>
                      <span className={`pill ${v.availableCount > 0 ? 'pill-success' : 'pill-warning'}`}>
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => { updateRideState({ vehicleMode: v.id }); navigate(`/book?vehicle=${v.id}`); }}>
                        Book {v.name}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
