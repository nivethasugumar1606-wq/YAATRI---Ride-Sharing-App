import React, { useState } from 'react';
import { ShieldAlert, MapPin, Copy, Share2, MessageSquare, X, AlertTriangle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

function maskPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length < 4) return '******';
  return 'X'.repeat(Math.max(0, d.length - 4)) + d.slice(-4);
}

export default function EmergencySosModal() {
  const { sosModalOpen, setSosModalOpen, rideState, setSosActive, sosData, setSosData, activeRide } = useRide();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  if (!sosModalOpen) return null;

  const validContacts = (rideState.emergencyContactDetails || []).filter(
    (c) => c.contactPhone && /^[6-9]\d{9}$/.test(c.contactPhone)
  );

  async function confirmSos() {
    setBusy(true);
    let coords = rideState.pickupCoords || { lat: 11.0168, lng: 76.9558 };
    let gpsWarning = '';

    try {
      if (navigator.geolocation) {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000, enableHighAccuracy: true })
        );
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } else {
        gpsWarning = 'Geolocation unsupported — using last known coordinates.';
      }
    } catch {
      gpsWarning = 'Live GPS permission denied/unavailable — using last known coordinates.';
      showToast(gpsWarning, 'warning');
    }

    const mapsUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
    const message = `EMERGENCY ALERT!\n\nI need immediate assistance.\n\nMy current location:\n${mapsUrl}\n\nPlease contact me immediately. This is an emergency alert generated through YAATRI.`;

    let contactStatuses = validContacts.map((c, idx) => ({
      name: c.contactName || `Emergency Contact ${idx + 1}`,
      maskedPhone: maskPhone(c.contactPhone),
      relationship: c.relationship || 'Trusted Contact',
      status: 'Simulated (Demo Mode — Not Delivered)',
    }));

    try {
      const apiRes = await apiRequest('/rides/sos', {
        method: 'POST',
        body: {
          lat: coords.lat,
          lng: coords.lng,
          rideId: activeRide?.rideId || null,
          type: 'sos_triggered',
          contacts: validContacts,
        },
      }).catch(() => null);
      if (apiRes?.contactStatuses?.length) contactStatuses = apiRes.contactStatuses;

      await navigator.clipboard?.writeText(message).catch(() => {});
      setSosData({ coords, mapsUrl, message, contactStatuses, gpsWarning });
      setSosActive(true);
      showToast(t('sosActiveBanner'), 'error', 6000);
    } finally {
      setBusy(false);
    }
  }

  async function handleShareSheet() {
    if (!sosData) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'YAATRI EMERGENCY ALERT', text: sosData.message, url: sosData.mapsUrl });
      } catch {
        // cancelled by user
      }
    } else {
      await navigator.clipboard?.writeText(sosData.message);
      showToast('Share sheet unavailable — emergency message copied to clipboard.', 'info');
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => setSosModalOpen(false)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ borderColor: 'var(--emergency)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 42, height: 42, borderRadius: 14, background: 'var(--emergency-bg)', color: 'var(--emergency)', display: 'grid', placeItems: 'center' }}>
              <ShieldAlert size={22} />
            </div>
            <div>
              <h3 style={{ color: 'var(--emergency)' }}>{t('sosTitle')}</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('emergencySection')}</p>
            </div>
          </div>
          <button className="icon-btn" onClick={() => setSosModalOpen(false)} aria-label={t('close')}><X size={18} /></button>
        </div>

        <div style={{ background: '#FFF6F5', border: '1px solid #F7C7C6', padding: 12, borderRadius: 14, fontSize: '0.82rem', color: '#7A1C1A', marginBottom: 14 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <AlertTriangle size={14} /> Important Notice
          </strong>
          {t('sosDisclaimer')}
        </div>

        {!sosData ? (
          <>
            <p style={{ fontWeight: 700, fontSize: '1.02rem', marginBottom: 10 }}>{t('sosPrompt')}</p>
            {validContacts.length === 0 ? (
              <div style={{ padding: 12, background: 'var(--warning-bg)', borderRadius: 12, fontSize: '0.85rem', color: '#92400E', marginBottom: 14 }}>
                {t('errContact1')}{' '}
                <Link to="/safety" onClick={() => setSosModalOpen(false)} style={{ textDecoration: 'underline', fontWeight: 700 }}>
                  {t('safetyTitle')}
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
                {validContacts.map((c, i) => (
                  <div key={i} style={{ padding: '8px 12px', background: 'var(--bg)', borderRadius: 10, fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{c.contactName || `Contact ${i + 1}`}</strong>
                    <span style={{ color: 'var(--text-2)' }}>{maskPhone(c.contactPhone)}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setSosModalOpen(false)}>{t('cancel')}</button>
              <button className="btn btn-sos" onClick={confirmSos} disabled={busy}>
                <ShieldAlert size={16} /> {busy ? t('detectingLocation') : t('sosConfirmBtn')}
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sosData.gpsWarning && (
              <div style={{ padding: '8px 10px', background: 'var(--warning-bg)', color: '#92400E', borderRadius: 10, fontSize: '0.8rem', fontWeight: 600 }}>
                {sosData.gpsWarning}
              </div>
            )}

            <div style={{ background: 'var(--bg)', padding: 12, borderRadius: 14, fontSize: '0.82rem', border: '1px solid var(--border)', whiteSpace: 'pre-wrap' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{t('sosPreparedTitle')}:</div>
              <p style={{ color: 'var(--text-2)' }}>{sosData.message}</p>
            </div>

            {sosData.contactStatuses?.length > 0 && (
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-2)', marginBottom: 6 }}>
                  {t('sosContactsTitle')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {sosData.contactStatuses.map((st, idx) => (
                    <div key={idx} style={{ padding: '8px 11px', borderRadius: 10, background: 'var(--peach-soft)', border: '1px solid #F5CFA8', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span><strong>{st.name}</strong> ({st.maskedPhone})</span>
                      <span className="pill pill-warning" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>{st.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid-2" style={{ gap: 8 }}>
              <button className="btn btn-sos" onClick={handleShareSheet}>
                <Share2 size={15} /> {t('openShareSheet')}
              </button>
              <button
                className="btn btn-outline"
                onClick={async () => {
                  await navigator.clipboard?.writeText(sosData.message);
                  showToast('Copied!', 'success');
                }}
              >
                <Copy size={15} /> {t('copyMessage')}
              </button>
            </div>

            <a href={sosData.mapsUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-full">
              <MapPin size={15} /> {t('openGoogleMaps')} <ExternalLink size={14} />
            </a>

            {validContacts.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {validContacts.map((c, idx) => (
                  <a
                    key={idx}
                    href={`sms:${c.contactPhone}?body=${encodeURIComponent(sosData.message)}`}
                    className="btn btn-peach btn-sm"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <MessageSquare size={14} /> SMS {c.contactName || `Contact ${idx + 1}`}
                    </span>
                    <span>{maskPhone(c.contactPhone)}</span>
                  </a>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSosActive(false);
                  setSosData(null);
                  setSosModalOpen(false);
                }}
              >
                {t('cancelSosMode')}
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => setSosModalOpen(false)}>{t('close')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
