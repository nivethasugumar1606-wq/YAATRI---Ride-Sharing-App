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
    if (!details[0]?.contactName?.trim() || !PHONE_RE.test(details[0]?.contactPhone || '')) {
      showToast(t('errContact1'), 'error');
      return;
    }
    for (let i = 1; i < 3; i++) {
      if (details[i]?.contactPhone && !PHONE_RE.test(details[i].contactPhone)) {
        showToast(t('errContactOpt'), 'error');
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
      showToast('Safety preferences saved!', 'success');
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
          <span className="pill pill-danger" style={{ marginBottom: 6 }}><Shield size={12} /> {t('navSafety')}</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('safetyTitle')}</h1>
          <p className="section-sub">{t('safetySub')}</p>
        </div>
        <button className="btn btn-sos btn-lg" onClick={() => setSosModalOpen(true)}>
          <ShieldAlert size={18} /> {t('emergencySos')}
        </button>
      </div>

      <div className="card" style={{ background: '#FFF6F5', borderColor: '#F7C7C6', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: '0.88rem', color: '#7A1C1A' }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{t('sosDisclaimer')}</div>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card">
          <h3 style={{ fontSize: '1.15rem', marginBottom: 14 }}>{t('emergencySection')}</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[0, 1, 2].map((idx) => {
              const isReq = idx === 0;
              const c = rideState.emergencyContactDetails?.[idx] || { contactName: '', contactPhone: '', relationship: 'Family' };
              const valid = c.contactPhone && PHONE_RE.test(c.contactPhone);
              return (
                <div key={idx} style={{ padding: 14, borderRadius: 16, background: isReq ? 'var(--peach-soft)' : 'var(--bg)', border: `1px solid ${isReq ? '#F5CFA8' : 'var(--border)'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{t(`contact${idx + 1}Title`)}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className={`pill ${isReq ? 'pill-danger' : 'pill-muted'}`} style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                        {isReq ? t('emergencyMandatory') : t('emergencyOptional')}
                      </span>
                      {valid && <span className="pill pill-success" style={{ padding: '2px 8px', fontSize: '0.68rem' }}><CheckCircle2 size={11} /> Valid</span>}
                    </div>
                  </div>
                  <div className="grid-3" style={{ gap: 8 }}>
                    <input className="input" style={{ background: '#fff' }} placeholder={t('contactName')} value={c.contactName} onChange={(e) => { const next = [...(rideState.emergencyContactDetails || [])]; next[idx] = { ...c, contactName: e.target.value }; updateRideState({ emergencyContactDetails: next }); }} />
                    <input className="input" style={{ background: '#fff' }} placeholder={t('mobileNumber')} maxLength={10} value={c.contactPhone} onChange={(e) => { const next = [...(rideState.emergencyContactDetails || [])]; next[idx] = { ...c, contactPhone: e.target.value }; updateRideState({ emergencyContactDetails: next }); }} />
                    <input className="input" style={{ background: '#fff' }} placeholder={t('relationship')} value={c.relationship || ''} onChange={(e) => { const next = [...(rideState.emergencyContactDetails || [])]; next[idx] = { ...c, relationship: e.target.value }; updateRideState({ emergencyContactDetails: next }); }} />
                  </div>
                </div>
              );
            })}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, padding: 14, borderRadius: 14, background: 'var(--success-bg)', border: '1px solid #C4EBD8', fontWeight: 600, fontSize: '0.9rem', color: '#176642', cursor: 'pointer' }}>
            <input type="checkbox" checked={rideState.shareLocationWithContacts} onChange={(e) => updateRideState({ shareLocationWithContacts: e.target.checked })} />
            {t('shareToggleLabel')}
          </label>

          <button className="btn btn-primary btn-full" style={{ marginTop: 14 }} disabled={saving} onClick={saveContacts}>
            <Save size={16} /> {saving ? t('loading') : t('save')}
          </button>
        </div>

        <div className="card">
          <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Globe size={18} color="var(--orange)" /> Language
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {LANGUAGE_OPTIONS.map((l) => (
              <button key={l.code} type="button" className={`btn ${language === l.code ? 'btn-orange' : 'btn-outline'}`} style={{ justifyContent: 'space-between' }} onClick={() => setLanguage(l.code, Boolean(user))}>
                <span>{l.label}</span>
                <strong>{l.native}</strong>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
