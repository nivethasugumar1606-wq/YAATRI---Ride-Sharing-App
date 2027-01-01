import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Shield, MapPin, Mail, Phone } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="footer">
      <div className="container">
        <div className="grid-4" style={{ gap: 28 }}>
          <div>
            <div className="brand" style={{ color: '#fff', marginBottom: 12 }}>
              <span className="brand-mark"><Navigation size={18} /></span>
              <span>YAATRI <span style={{ color: 'var(--orange)', fontSize: '0.8rem' }}>2.0</span></span>
            </div>
            <p style={{ color: '#BDB6AE', fontSize: '0.88rem', lineHeight: 1.6 }}>
              {t('heroSubtitle')}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <span className="pill" style={{ background: 'rgba(242,139,36,0.16)', color: '#F7B773', borderColor: 'rgba(242,139,36,0.3)' }}>
                <Shield size={12} /> {t('navSafety')}
              </span>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>{t('navBook')}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/">{t('navHome')}</Link>
              <Link to="/book">{t('navBook')}</Link>
              <Link to="/tracking">{t('navTrack')}</Link>
              <Link to="/weather">{t('navWeather')}</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>{t('navProfile')}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/trips">{t('navTrips')}</Link>
              <Link to="/wallet">{t('navWallet')}</Link>
              <Link to="/rewards">{t('navRewards')}</Link>
              <Link to="/safety">{t('navSafety')}</Link>
              <Link to="/driver">{t('navDriver')}</Link>
              <Link to="/admin">{t('navAdmin')}</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Coimbatore Support</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, color: '#D2CCC5', fontSize: '0.88rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MapPin size={15} color="#F28B24" /> Gandhipuram & Peelamedu, Coimbatore</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={15} color="#F28B24" /> support@yaatri.in</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={15} color="#F28B24" /> Emergency in India: 112</span>
            </div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid #2D2A27', marginTop: 32, paddingTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: '0.8rem', color: '#9D958C' }}>
          <span>© 2026 YAATRI 2.0 Smart Mobility Platform.</span>
          <span>Weather: Open-Meteo • Maps: OpenStreetMap</span>
        </div>
      </div>
    </footer>
  );
}
