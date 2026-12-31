import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Check, X, MapPin, Clock, Users, ShieldCheck, RefreshCw } from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import RouteMap from '../components/RouteMap';

export default function CoRiderMatchingPage() {
  const { rideState, setPickupByName, setDestByName, allAreas, updateRideState } = useRide();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [rejectedIds, setRejectedIds] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/rides/matches', {
        method: 'POST',
        body: {
          pickupArea: rideState.pickupArea,
          pickupCoords: rideState.pickupCoords,
          destArea: rideState.destArea,
          destCoords: rideState.destCoords,
          vehicleType: rideState.vehicleMode === 'bike' ? 'car' : rideState.vehicleMode,
          partySize: rideState.partySize,
          customCapacity: rideState.customCapacity,
        },
      });
      setMatches(data.matches || []);
      setSummary(data.summary || '');
      setRejectedIds([]);
      setSelectedMatch(data.matches?.[0] || null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [rideState.pickupArea, rideState.pickupCoords, rideState.destArea, rideState.destCoords, rideState.vehicleMode, rideState.partySize, rideState.customCapacity, showToast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const visibleMatches = matches.filter((m) => !rejectedIds.includes(m.id));

  function acceptMatch(m) {
    updateRideState({ isShared: true, vehicleMode: rideState.vehicleMode === 'bike' ? 'car' : rideState.vehicleMode });
    showToast(`Match accepted with ${m.matchedProfileLabel} (${m.compatibilityScore}% route fit). Proceed to confirm booking!`, 'success');
    navigate('/book');
  }

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-dark" style={{ marginBottom: 6 }}><Sparkles size={12} color="#F28B24" /> AI Route Compatibility</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Smart Co-Rider Matching</h1>
          <p className="section-sub">Scored by pickup proximity, destination bearing, detour factor, and open vehicle seats.</p>
        </div>
        <button className="btn btn-outline" onClick={loadMatches} disabled={loading}>
          <RefreshCw size={15} /> Find Another Match
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="grid-3" style={{ gap: 12, alignItems: 'end' }}>
          <div className="field">
            <label>Pickup Area</label>
            <select className="select" value={rideState.pickupArea} onChange={(e) => setPickupByName(e.target.value)}>
              {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Destination Area</label>
            <select className="select" value={rideState.destArea} onChange={(e) => setDestByName(e.target.value)}>
              {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Party Size</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="select" value={rideState.partySize} onChange={(e) => updateRideState({ partySize: Number(e.target.value), withFriends: Number(e.target.value) > 1 })}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'Rider' : 'Riders'}</option>)}
              </select>
              <button className="btn btn-primary" onClick={loadMatches}>Match</button>
            </div>
          </div>
        </div>
      </div>

      <div className="booking-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="pill pill-peach pill-orange" style={{ alignSelf: 'flex-start', padding: '7px 14px' }}>
            {loading ? 'Calculating corridor compatibility...' : summary || `${visibleMatches.length} compatible passengers found.`}
          </div>

          {!loading && visibleMatches.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 36 }}>
              <h3>No matches left for this filter</h3>
              <p style={{ color: 'var(--text-2)', marginTop: 6 }}>Try selecting a larger vehicle or refreshing the corridor search.</p>
              <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={loadMatches}>Find Another Match</button>
            </div>
          ) : (
            visibleMatches.map((m) => (
              <div
                key={m.id}
                className="card"
                style={{
                  borderColor: selectedMatch?.id === m.id ? 'var(--orange)' : 'var(--border)',
                  background: selectedMatch?.id === m.id ? 'var(--peach-soft)' : '#fff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 15, background: '#171717', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                      {m.matchedProfileLabel}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{m.pickupArea} → {m.destArea}</strong>
                        <span className="pill pill-muted">{m.preferenceTag}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-2)', display: 'flex', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                        <span><Clock size={12} style={{ verticalAlign: -2 }} /> Departs in {m.departureInMin} min</span>
                        <span><Users size={12} style={{ verticalAlign: -2 }} /> {m.seatsRequired} seat(s)</span>
                        <span><MapPin size={12} style={{ verticalAlign: -2 }} /> Detour {m.detourFactor}×</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className={`pill ${m.compatibilityScore >= 80 ? 'pill-success' : 'pill-orange'}`}>
                      {m.compatibilityScore}% Match
                    </span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--orange-deep)', marginTop: 4 }}>
                      ₹{m.estimatedIndividualFare} <span style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--text-2)' }}>est./rider</span>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-2)', marginTop: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <ShieldCheck size={13} color="var(--success)" /> {m.privacyNotice}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary btn-sm" onClick={() => acceptMatch(m)}>
                    <Check size={14} /> Accept Match
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => setSelectedMatch(m)}>
                    View Route
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => setRejectedIds((p) => [...p, m.id])}>
                    <X size={14} /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card" style={{ padding: 14, position: 'sticky', top: 88 }}>
          <h3 style={{ fontSize: '1.02rem', marginBottom: 10 }}>
            {selectedMatch ? `Route Preview: ${selectedMatch.pickupArea} → ${selectedMatch.destArea}` : 'Corridor Map'}
          </h3>
          <RouteMap
            pickup={selectedMatch ? { lat: selectedMatch.pickupLat, lng: selectedMatch.pickupLng, area: selectedMatch.pickupArea } : { ...rideState.pickupCoords, area: rideState.pickupArea }}
            dest={selectedMatch ? { lat: selectedMatch.destLat, lng: selectedMatch.destLng, area: selectedMatch.destArea } : { ...rideState.destCoords, area: rideState.destArea }}
            height={380}
          />
          {selectedMatch && (
            <div style={{ marginTop: 10, fontSize: '0.82rem', color: 'var(--text-2)' }}>
              Pickup proximity: <strong>{selectedMatch.pickupDistanceKm} km</strong> · Destination proximity: <strong>{selectedMatch.destDistanceKm} km</strong> · Heading delta: <strong>{selectedMatch.bearingDeltaDeg}°</strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
