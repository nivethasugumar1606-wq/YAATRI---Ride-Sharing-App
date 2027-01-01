import React, { useState } from 'react';
import { Users, Leaf, Clock, Scale, Check, X } from 'lucide-react';
import { VEHICLES } from '../data/vehicles';
import { useRide } from '../context/RideContext';

export default function VehicleSelector({ quoteComparison = [], availabilityMap = {} }) {
  const { rideState, updateRideState } = useRide();
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareIds, setCompareIds] = useState(['auto', 'car', 'ev']);

  function toggleCompare(id) {
    setCompareIds((prev) =>
      prev.includes(id) ? (prev.length > 2 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ fontSize: '1.15rem' }}>Choose Your Vehicle</h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>Select from 7 smart mobility options — prices update dynamically.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setCompareOpen(true)}>
          <Scale size={14} /> Compare Vehicles
        </button>
      </div>

      <div className="vehicle-grid">
        {VEHICLES.map((v) => {
          const cmp = quoteComparison.find((x) => x.id === v.id);
          const avail = availabilityMap[v.id];
          const isSelected = rideState.vehicleMode === v.id;
          const cap = isSelected && v.configurable ? (rideState.customCapacity || v.capacity) : v.capacity;
          const fits = cap >= rideState.partySize;
          const estFare = cmp?.estimatedFare ?? Math.round(v.baseFare + v.perKm * 8);
          const eta = cmp?.etaMin ?? v.etaMin;

          return (
            <button
              type="button"
              key={v.id}
              className={`vehicle-card ${isSelected ? 'selected' : ''} ${!fits ? 'disabled' : ''}`}
              onClick={() => updateRideState({ vehicleMode: v.id, customCapacity: v.capacity })}
            >
              <div className="vehicle-img-wrap">
                <img src={v.image} alt={v.name} loading="lazy" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <strong style={{ fontSize: '0.98rem' }}>{v.name}</strong>
                <strong style={{ color: 'var(--orange-deep)', fontSize: '0.96rem' }}>₹{estFare}</strong>
              </div>
              <div style={{ display: 'flex', gap: 8, fontSize: '0.75rem', color: 'var(--text-2)', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Users size={12} /> {cap} {cap === 1 ? 'seat' : 'seats'}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Clock size={12} /> {eta} min</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 4, flexWrap: 'wrap' }}>
                <span className="pill pill-success" style={{ padding: '2px 7px', fontSize: '0.67rem' }}>
                  <Leaf size={10} /> {v.ecoRating}
                </span>
                <span style={{ fontSize: '0.69rem', fontWeight: 600, color: !fits ? 'var(--emergency)' : avail?.availableCount === 0 ? 'var(--warning)' : 'var(--success)' }}>
                  {!fits ? 'Too small' : avail ? `${avail.availableCount} nearby` : 'Available'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Configurable capacity selector for Van & EV */}
      {(() => {
        const cur = VEHICLES.find((x) => x.id === rideState.vehicleMode);
        if (!cur?.configurable) return null;
        return (
          <div style={{ marginTop: 14, padding: 12, borderRadius: 14, background: 'var(--peach-soft)', border: '1px solid #F7D4B2', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--orange-deep)' }}>
              Configure {cur.name} Model Capacity:
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {cur.capacityOptions.map((opt) => (
                <button
                  type="button"
                  key={opt}
                  className={`btn btn-sm ${rideState.customCapacity === opt ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => updateRideState({ customCapacity: opt })}
                >
                  {opt} Seats
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Comparison Modal */}
      {compareOpen && (
        <div className="modal-backdrop" onClick={() => setCompareOpen(false)}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3>Compare Vehicles</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>Toggle two or more vehicles to compare cost, capacity, travel time, comfort, and eco impact.</p>
              </div>
              <button className="icon-btn" onClick={() => setCompareOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {VEHICLES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`btn btn-sm ${compareIds.includes(v.id) ? 'btn-orange' : 'btn-outline'}`}
                  onClick={() => toggleCompare(v.id)}
                >
                  {compareIds.includes(v.id) && <Check size={13} />} {v.name}
                </button>
              ))}
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Capacity</th>
                    <th>Est. Solo Fare</th>
                    <th>Est. Shared Fare</th>
                    <th>ETA / Time</th>
                    <th>Comfort</th>
                    <th>Eco Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {VEHICLES.filter((v) => compareIds.includes(v.id)).map((v) => {
                    const cmp = quoteComparison.find((x) => x.id === v.id);
                    return (
                      <tr key={v.id}>
                        <td><strong>{v.name}</strong></td>
                        <td>{v.capacity} seats</td>
                        <td><strong>₹{cmp?.estimatedFare ?? Math.round(v.baseFare + v.perKm * 8)}</strong></td>
                        <td style={{ color: 'var(--success)', fontWeight: 700 }}>₹{cmp?.sharedFare ?? Math.round((v.baseFare + v.perKm * 8) * 0.72)}</td>
                        <td>{cmp?.etaMin ?? v.etaMin} min / {cmp?.durationMin ?? 20} min</td>
                        <td>{v.comfort}/10</td>
                        <td><span className="pill pill-success">{v.ecoRating} ({v.ecoScore}/10)</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
