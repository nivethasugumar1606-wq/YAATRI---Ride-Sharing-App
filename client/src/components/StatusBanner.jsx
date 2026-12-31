import React from 'react';
import { Database, Sparkles, CreditCard, AlertTriangle } from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export default function StatusBanner() {
  const { healthInfo, sosActive, setSosActive, sosData, setSosModalOpen } = useRide();
  const { safetyBannerMessage } = useAuth();

  return (
    <>
      {healthInfo && (
        <div className="status-strip">
          <div className="container status-strip-inner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <Database size={13} />
                {healthInfo.database?.mode === 'postgresql'
                  ? 'PostgreSQL Live'
                  : 'Demo Storage Mode (Configure PostgreSQL for production)'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <Sparkles size={13} />
                AI: {healthInfo.aiMode === 'live' ? 'Gemini Live' : 'Demo AI Mode'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <CreditCard size={13} />
                Payments: {healthInfo.paymentMode === 'demo' ? 'Sandbox / Demo Mode' : 'Live'}
              </span>
            </div>
            {safetyBannerMessage && (
              <Link to="/safety" style={{ color: 'var(--emergency)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <AlertTriangle size={13} /> {safetyBannerMessage}
              </Link>
            )}
          </div>
        </div>
      )}

      {sosActive && (
        <div className="sos-active-banner">
          <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
              <span className="pulse-dot-red" style={{ background: '#fff', boxShadow: '0 0 0 4px rgba(255,255,255,0.35)' }} />
              <span>SOS ACTIVE — Location link prepared for manual sharing. Call 112 for immediate emergency dispatch.</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {sosData?.mapsUrl && (
                <a href={sosData.mapsUrl} target="_blank" rel="noreferrer" className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>
                  Open Maps
                </a>
              )}
              <button className="btn btn-sm" style={{ background: '#fff', color: 'var(--emergency)' }} onClick={() => setSosModalOpen(true)}>
                Share Options
              </button>
              <button className="btn btn-sm" style={{ background: '#171717', color: '#fff' }} onClick={() => setSosActive(false)}>
                Cancel SOS
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
