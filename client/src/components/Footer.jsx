import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Shield, MapPin, Mail, Phone } from 'lucide-react';

export default function Footer() {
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
              AI-powered smart mobility and safe ride-sharing built for Coimbatore commuters, students, families, and teams.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <span className="pill" style={{ background: 'rgba(242,139,36,0.16)', color: '#F7B773', borderColor: 'rgba(242,139,36,0.3)' }}>
                <Shield size={12} /> Safety First
              </span>
              <span className="pill" style={{ background: 'rgba(38,155,104,0.16)', color: '#6CD4A4', borderColor: 'rgba(38,155,104,0.3)' }}>
                EV Ready
              </span>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Ride Platform</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/book">Smart Ride Booking</Link>
              <Link to="/available">Available Rides</Link>
              <Link to="/matching">Co-Rider Matching</Link>
              <Link to="/tracking">Live Ride Tracking</Link>
              <Link to="/weather">Weather Intelligence</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Account & Portals</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/trips">My Trips & Scheduler</Link>
              <Link to="/wallet">My Wallet</Link>
              <Link to="/rewards">Rewards & Loyalty</Link>
              <Link to="/safety">Safety Centre</Link>
              <Link to="/driver">Driver Dashboard</Link>
              <Link to="/admin">Admin Dashboard</Link>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#fff', fontSize: '0.95rem', marginBottom: 12 }}>Coimbatore Support</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, color: '#D2CCC5', fontSize: '0.88rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MapPin size={15} color="#F28B24" /> Gandhipuram & Peelamedu, Coimbatore</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Mail size={15} color="#F28B24" /> support@yaatri.in</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={15} color="#F28B24" /> Emergency in India: Dial 112</span>
              <p style={{ fontSize: '0.76rem', color: '#9D958C', marginTop: 4 }}>
                Note: SOS web alerts prepare shareable Google Maps messages for manual confirmation and do not auto-dispatch emergency services.
              </p>
            </div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid #2D2A27', marginTop: 32, paddingTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: '0.8rem', color: '#9D958C' }}>
          <span>© 2026 YAATRI 2.0 Smart Mobility Platform. Built with React, Node.js, Socket.IO, Leaflet & PostgreSQL.</span>
          <span>Weather: Open-Meteo • Maps: OpenStreetMap</span>
        </div>
      </div>
    </footer>
  );
}
