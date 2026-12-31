import React from 'react';
import { Link } from 'react-router-dom';
import { CloudSun, Shield, Leaf, ArrowRight } from 'lucide-react';
import WeatherWidget from '../components/WeatherWidget';
import { useRide } from '../context/RideContext';
import { VEHICLES } from '../data/vehicles';

export default function WeatherIntelligencePage() {
  const { weather } = useRide();
  const isRainy = weather && ['rain', 'showers', 'thunderstorm'].includes(weather.category);

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}><CloudSun size={12} /> Open-Meteo Live Feed</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Weather Intelligence</h1>
          <p className="section-sub">Real-time Coimbatore weather connected directly to Yaatri fare estimates and vehicle recommendations.</p>
        </div>
        <Link to="/book" className="btn btn-primary">Book With Weather Tips <ArrowRight size={15} /></Link>
      </div>

      <WeatherWidget />

      <h2 style={{ fontSize: '1.35rem', marginTop: 28, marginBottom: 12 }}>Vehicle Suitability for Current Weather</h2>
      <div className="grid-3">
        {VEHICLES.map((v) => {
          const isOpen = v.id === 'bike';
          const status = isRainy && isOpen ? 'Caution (Exposed)' : isRainy ? 'Recommended (Covered)' : 'Ideal';
          const tone = isRainy && isOpen ? 'pill-warning' : 'pill-success';
          return (
            <div key={v.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.08rem' }}>{v.name}</h3>
                <span className={`pill ${tone}`}>{status}</span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>
                {isRainy && isOpen
                  ? 'Wet roads reduce visibility and comfort on two-wheelers. Upgrade to Auto, Car, or EV.'
                  : v.id === 'ev'
                  ? 'Climate-controlled silent EV cabin with zero tailpipe emissions.'
                  : 'Well suited for current Coimbatore travel conditions.'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginTop: 'auto' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--success)' }}><Leaf size={13} /> {v.ecoRating}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-2)' }}><Shield size={13} /> {v.capacity} seats</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
