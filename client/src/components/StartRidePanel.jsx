import React from 'react';
import { User, Users, Minus, Plus, AlertTriangle, ArrowUpCircle } from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { getVehicleById, suggestUpgradeVehicle } from '../data/vehicles';

export default function StartRidePanel() {
  const { rideState, updateRideState } = useRide();
  const { t } = useLanguage();

  const selectedVehicle = getVehicleById(rideState.vehicleMode);
  const maxSeats = selectedVehicle.configurable ? (rideState.customCapacity || selectedVehicle.capacity) : selectedVehicle.capacity;
  const overCapacity = rideState.partySize > maxSeats;
  const suggested = overCapacity ? suggestUpgradeVehicle(rideState.partySize) : null;

  const friendsCount = Math.max(0, rideState.partySize - 1);

  function selectMode(withFriends) {
    updateRideState({
      withFriends,
      partySize: withFriends ? Math.max(2, rideState.partySize) : 1,
    });
  }

  function changeParty(delta) {
    updateRideState((prev) => {
      const next = Math.max(1, Math.min(12, prev.partySize + delta));
      return { ...prev, partySize: next, withFriends: next > 1 };
    });
  }

  return (
    <div className="card" style={{ borderColor: overCapacity ? 'var(--emergency)' : '#F5CFA8', background: 'linear-gradient(180deg, #FFF7EF 0%, #FFFFFF 45%)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>Start Your Ride</span>
          <h3 style={{ fontSize: '1.18rem' }}>Are you riding alone or with friends?</h3>
        </div>
        <span className="pill pill-muted">
          {selectedVehicle.name}: max {maxSeats} {maxSeats === 1 ? 'seat' : 'seats'}
        </span>
      </div>

      <div className="seg-toggle">
        <button type="button" className={`seg-btn ${!rideState.withFriends ? 'active' : ''}`} onClick={() => selectMode(false)}>
          <User size={17} /> {t('solo')}
        </button>
        <button type="button" className={`seg-btn ${rideState.withFriends ? 'active' : ''}`} onClick={() => selectMode(true)}>
          <Users size={17} /> {t('withFriends')}
        </button>
      </div>

      {rideState.withFriends && (
        <div style={{ marginTop: 14, padding: 14, background: '#FFFFFF', borderRadius: 16, border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>How many members are getting in, including you?</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--orange-deep)', fontWeight: 600, marginTop: 3 }}>
              You + {friendsCount} friend{friendsCount === 1 ? '' : 's'} = {rideState.partySize} seats required.
            </div>
          </div>

          <div className="stepper">
            <button type="button" className="stepper-btn" onClick={() => changeParty(-1)} disabled={rideState.partySize <= 1} aria-label="Decrease passengers">
              <Minus size={16} />
            </button>
            <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
              {rideState.partySize}
            </span>
            <button type="button" className="stepper-btn" onClick={() => changeParty(1)} disabled={rideState.partySize >= 12} aria-label="Increase passengers">
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}

      {overCapacity && suggested && (
        <div style={{ marginTop: 12, padding: 12, background: 'var(--emergency-bg)', border: '1px solid #F7C7C6', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--emergency)', fontSize: '0.86rem', fontWeight: 600 }}>
            <AlertTriangle size={17} style={{ flexShrink: 0 }} />
            <span>
              Your group needs {rideState.partySize} seats. We recommend upgrading to {suggested.name} ({suggested.capacity} seats).
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => updateRideState({ vehicleMode: suggested.id, customCapacity: suggested.capacity })}
          >
            <ArrowUpCircle size={14} /> Upgrade to {suggested.name}
          </button>
        </div>
      )}
    </div>
  );
}
