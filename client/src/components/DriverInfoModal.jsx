import React from 'react';
import { X, Star, Shield, Car, Phone, UserCheck } from 'lucide-react';
import { useRide } from '../context/RideContext';
import ShareLocationButton from './ShareLocationButton';

export default function DriverInfoModal({ ride }) {
  const { driverModalOpen, setDriverModalOpen, setSosModalOpen } = useRide();
  if (!driverModalOpen || !ride) return null;

  return (
    <div className="modal-backdrop" onClick={() => setDriverModalOpen(false)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3>Driver & Trip Details</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>Booking #{ride.bookingCode}</p>
          </div>
          <button className="icon-btn" onClick={() => setDriverModalOpen(false)} aria-label="Close"><X size={18} /></button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, background: 'var(--peach-soft)', borderRadius: 16, border: '1px solid #F7D4B2', marginBottom: 14 }}>
          <div style={{ width: 52, height: 52, borderRadius: 16, background: '#171717', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
            {(ride.driver?.name || 'YD').split(' ').map((x) => x[0]).join('').slice(0, 2)}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong>{ride.driver?.name || 'Assigning Driver'}</strong>
              <span className="pill pill-success" style={{ padding: '2px 8px', fontSize: '0.7rem' }}>Verified</span>
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-2)', display: 'flex', gap: 12, marginTop: 3, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Star size={13} fill="#F28B24" color="#F28B24" /> {ride.driver?.rating || '4.85'}</span>
              <span>{ride.driver?.trips || 210} trips</span>
            </div>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
          <div className="card card-tight" style={{ background: 'var(--bg)' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>Vehicle</div>
            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}><Car size={15} /> {ride.driver?.modelName || ride.vehicleType}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--orange-deep)', fontWeight: 600 }}>{ride.driver?.plateNumber || 'Assigned on pickup'}</div>
          </div>
          <div className="card card-tight" style={{ background: 'var(--bg)' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>Driver Contact</div>
            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}><Phone size={14} /> {ride.driver?.phone || 'Authorised only'}</div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>Protected until confirmed</div>
          </div>
        </div>

        {ride.passenger && (
          <div className="card card-tight" style={{ background: '#F7FAF8', borderColor: '#CBE8D8', marginBottom: 16 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
              <UserCheck size={14} /> Passenger Info ({ride.passenger.bookingFor === 'other' ? 'Booked for Someone Else' : 'Primary Passenger'})
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{ride.passenger.name}</div>
            {ride.passenger.phone && <div style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{ride.passenger.phone}</div>}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <ShareLocationButton trackingToken={ride.trackingToken} bookingCode={ride.bookingCode} className="btn btn-outline" />
          <button
            className="btn btn-sos"
            onClick={() => {
              setDriverModalOpen(false);
              setSosModalOpen(true);
            }}
          >
            <Shield size={16} /> Trigger SOS
          </button>
        </div>
      </div>
    </div>
  );
}
