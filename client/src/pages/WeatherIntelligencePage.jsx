import React from 'react';
import { Link } from 'react-router-dom';
import { CloudSun, Shield, Leaf, ArrowRight } from 'lucide-react';
import WeatherWidget from '../components/WeatherWidget';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { VEHICLES } from '../data/vehicles';

export default function WeatherIntelligencePage() {
  const { weather } = useRide();
  const { t } = useLanguage();
  const isRainy = weather && ['rain', 'showers', 'thunderstorm'].includes(weather.category);

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}><CloudSun size={12} /> Open-Meteo Live Feed</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('weatherTitle')}</h1>
          <p className="section-sub">{t('weatherSub')}</p>
        </div>
        <Link to="/book" className="btn btn-primary">{t('bookYourRide')} <ArrowRight size={15} /></Link>
      </div>

      <WeatherWidget />

      <h2 style={{ fontSize: '1.35rem', marginTop: 28, marginBottom: 12 }}>{t('step3Title')}</h2>
      <div className="grid-3">
        {VEHICLES.map((v) => {
          const isOpen = v.id === 'auto';
          const status = isRainy && isOpen ? 'Covered Side-Open' : isRainy ? 'Recommended (AC)' : 'Ideal';
          const tone = isRainy && isOpen ? 'pill-warning' : 'pill-success';
          return (
            <div key={v.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.08rem' }}>{v.name}</h3>
                <span className={`pill ${tone}`}>{status}</span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>
                {t(v.id === 'auto' ? 'vehAutoDesc' : v.id === 'car' ? 'vehCarDesc' : 'vehSuvDesc')}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginTop: 'auto' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--success)' }}><Leaf size={13} /> {v.ecoRating}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-2)' }}><Shield size={13} /> {t('maxPassengers', { n: v.capacity })}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
