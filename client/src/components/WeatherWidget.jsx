import React from 'react';
import { Droplets, Wind, RefreshCw, Sparkles, Clock } from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';

export default function WeatherWidget({ compact = false }) {
  const { weather, weatherLoading, fetchWeather } = useRide();
  const { t } = useLanguage();

  if (!weather) {
    return (
      <div className="card card-tight" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <RefreshCw size={16} className="spin" /> Loading live Coimbatore weather...
      </div>
    );
  }

  const updatedLabel = weather.updatedAt
    ? new Date(weather.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'just now';

  if (compact) {
    return (
      <div className="card card-tight" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', background: 'rgba(255,255,255,0.95)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: '2rem', lineHeight: 1 }}>{weather.emoji}</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '1.15rem' }}>{Math.round(weather.temperatureC)}°C</strong>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{weather.condition}</span>
              <span className={`pill ${weather.isFallback ? 'pill-warning' : 'pill-success'}`} style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
                {weather.isFallback ? 'Fallback Data' : 'Live Open-Meteo'}
              </span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', display: 'flex', gap: 10, marginTop: 2, flexWrap: 'wrap' }}>
              <span>Coimbatore</span>
              <span><Droplets size={12} style={{ verticalAlign: -2 }} /> {weather.humidityPct}%</span>
              <span><Wind size={12} style={{ verticalAlign: -2 }} /> {weather.windSpeedKmh} km/h</span>
              <span><Clock size={12} style={{ verticalAlign: -2 }} /> {updatedLabel}</span>
            </div>
          </div>
        </div>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => fetchWeather(true)}
          disabled={weatherLoading}
        >
          <RefreshCw size={14} /> {weatherLoading ? t('loading') : t('refresh')}
        </button>
      </div>
    );
  }

  return (
    <div className="card card-peach">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: '#fff', display: 'grid', placeItems: 'center', fontSize: '2.2rem', boxShadow: 'var(--shadow-sm)' }}>
            {weather.emoji}
          </div>
          <div>
            <span className={`pill ${weather.isFallback ? 'pill-warning' : 'pill-success'}`} style={{ marginBottom: 6 }}>
              {weather.isFallback ? 'Fallback Data (API Unavailable)' : 'Live • Open-Meteo'}
            </span>
            <h3 style={{ fontSize: '1.9rem', fontWeight: 800 }}>{Math.round(weather.temperatureC)}°C · {weather.condition}</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>Coimbatore • Updated {updatedLabel} (Auto-refreshes every 10 min)</p>
          </div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => fetchWeather(true)} disabled={weatherLoading}>
          <RefreshCw size={14} /> {weatherLoading ? 'Updating...' : 'Refresh Weather'}
        </button>
      </div>

      <div className="grid-3" style={{ marginTop: 16, gap: 10 }}>
        <div className="card card-tight" style={{ background: '#fff' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Humidity</div>
          <div style={{ fontWeight: 800, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Droplets size={16} color="var(--orange)" /> {weather.humidityPct}%
          </div>
        </div>
        <div className="card card-tight" style={{ background: '#fff' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Wind Speed</div>
          <div style={{ fontWeight: 800, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Wind size={16} color="var(--orange)" /> {weather.windSpeedKmh} km/h
          </div>
        </div>
        <div className="card card-tight" style={{ background: '#fff' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Source Status</div>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: weather.isFallback ? 'var(--warning)' : 'var(--success)' }}>
            {weather.statusMessage}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14, background: '#171717', color: '#fff', borderRadius: 14, padding: '12px 14px', display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: '0.88rem' }}>
        <Sparkles size={16} color="#F28B24" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>AI Ride Recommendation:</strong> {weather.recommendation}
        </div>
      </div>
    </div>
  );
}
