import React, { useState } from 'react';
import { Shield, ShieldAlert, Globe, Save, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_OPTIONS } from '../data/translations';
import { apiRequest } from '../services/api';

const PHONE_RE = /^[6-9]\d{9}$/;

export default function SafetyCentrePage() {
  const { rideState, updateRideState, setSosModalOpen } = useRide();
  const { user, setSafetyBannerMessage } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  async function saveContacts() {
    const details = rideState.emergencyContactDetails || [];
    for (let i = 0; i < 3; i++) {
      if (details[i]?.contactPhone && !PHONE_RE.test(details[i].contactPhone)) {
        showToast(`Emergency Contact ${i + 1}: enter a valid 10-digit Indian mobile number.`, 'error');
        return;
      }
    }
    setSaving(true);
    try {
      if (user) {
        await apiRequest('/user/emergency-contacts', { method: 'PUT', body: { contacts: details } });
        await apiRequest('/user/profile', {
          method: 'PUT',
          body: { language, shareLiveLocationDefault: rideState.shareLocationWithContacts },
        });
        setSafetyBannerMessage(null);
      }
      showToast('Safety preferences and emergency contacts saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-danger" style={{ marginBottom: 6 }}><Shield size={12} /> Passenger Safety</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>Safety Centre</h1>
          <p className="section-sub">Manage your 3 required emergency contacts, live-location consent, language, and SOS alert tools.</p>
        </div>
        <button className="btn btn-sos btn-lg" onClick={() => setSosModalOpen(true)}>
          <ShieldAlert size={18} /> Activate {t('sos')}
        </button>
      </div>

      <div className="card" style={{ background: '#FFF6F5', borderColor: '#F7C7C6', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: '0.88rem', color: '#7A1C1A' }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Emergency-Services Limitation Notice:</strong> YAATRI 2.0 web SOS retrieves your GPS coordinates, generates a Google Maps link, copies an alert message, and provides user-initiated share sheet / SMS links. Automatic police dispatch is NOT connected. In life-threatening situations in India, dial <strong>112</strong> directly.
          </div>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card">
          <h3 style={{ fontSize: '1.15rem', marginBottom: 14 }}>3 Emergency Contacts</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[0, 1, 2].map((idx) => {
              const c = rideState.emergencyContactDetails?.[idx] || { contactName: '', contactPhone: '', relationship: 'Family' };
              const valid = c.contactPhone && PHONE_RE.test(c.contactPhone);
              return (
                <div key={idx} style={{ padding: 14, borderRadius: 16, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{t('emergencyContact')} {idx + 1}</strong>
                    {valid && <span className="pill pill-success" style={{ padding: '2px 8px', fontSize: '0.7rem' }}><CheckCircle2 size={11} /> Valid</span>}
                  </div>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <input
                      className="input"
                      placeholder="Full Name"
                      value={c.contactName}
                      onChange={(e) => {
                        const next = [...(rideState.emergencyContactDetails || [])];
                        next[idx] = { ...c, contactName: e.target.value };
                        updateRideState({ emergencyContactDetails: next });
                      }}
                    />
                    <input
                      className="input"
                      placeholder="10-digit Mobile (6–9)"
                      maxLength={10}
                      value={c.contactPhone}
                      onChange={(e) => {
                        const next = [...(rideState.emergencyContactDetails || [])];
                        next[idx] = { ...c, contactPhone: e.target.value };
                        updateRideState({ emergencyContactDetails: next });
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, padding: 14, borderRadius: 14, background: 'var(--success-bg)', border: '1px solid #C4EBD8', fontWeight: 600, fontSize: '0.9rem', color: '#176642', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={rideState.shareLocationWithContacts}
              onChange={(e) => updateRideState({ shareLocationWithContacts: e.target.checked })}
            />
            {t('shareToggleLabel')}
          </label>

          <button className="btn btn-primary btn-full" style={{ marginTop: 14 }} disabled={saving} onClick={saveContacts}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Safety Preferences'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Globe size={18} color="var(--orange)" /> Interface Language
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', marginBottom: 12 }}>
              Translates core navigation and safety controls without altering user-entered names.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {LANGUAGE_OPTIONS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className={`btn ${language === l.code ? 'btn-orange' : 'btn-outline'}`}
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => setLanguage(l.code, Boolean(user))}
                >
                  <span>{l.label}</span>
                  <strong>{l.native}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="card card-peach">
            <h3 style={{ fontSize: '1.08rem', marginBottom: 8 }}>Quick Safety Checklist</h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem', color: '#4A3C30', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Verify vehicle plate number matches your Driver Details modal before boarding.</li>
              <li>Share your unique ride tracking link with a trusted recipient before night trips.</li>
              <li>Use the in-ride Rating Modal to report any safety concern immediately after arrival.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
