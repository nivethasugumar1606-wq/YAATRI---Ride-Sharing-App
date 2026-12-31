import React, { useState } from 'react';
import { ShieldAlert, MapPin, Copy, Share2, MessageSquare, X, AlertTriangle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useRide } from '../context/RideContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function EmergencySosModal() {
  const { sosModalOpen, setSosModalOpen, rideState, setSosActive, sosData, setSosData, activeRide } = useRide();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  if (!sosModalOpen) return null;

  const validContacts = (rideState.emergencyContactDetails || []).filter((c) => c.contactPhone && /^[6-9]\d{9}$/.test(c.contactPhone));

  async function confirmSos() {
    setBusy(true);
    let coords = rideState.pickupCoords || { lat: 11.0168, lng: 76.9558 };

    try {
      if (navigator.geolocation) {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000, enableHighAccuracy: true })
        );
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
    } catch {
      showToast('Live GPS unavailable — using last known coordinates.', 'warning');
    }

    const mapsUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
    const message = `Emergency! I need assistance. My current location: ${mapsUrl}. Please contact me immediately.`;

    try {
      await apiRequest('/rides/sos', {
        method: 'POST',
        body: { lat: coords.lat, lng: coords.lng, rideId: activeRide?.rideId || null, type: 'sos_triggered' },
      }).catch(() => {});

      await navigator.clipboard?.writeText(message).catch(() => {});
      setSosData({ coords, mapsUrl, message });
      setSosActive(true);
      showToast('SOS Active. Emergency message copied — please confirm sharing manually.', 'error', 6000);
    } finally {
      setBusy(false);
    }
  }

  async function handleShareSheet() {
    if (!sosData) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'YAATRI SOS Emergency', text: sosData.message, url: sosData.mapsUrl });
        showToast('Share sheet opened. Please confirm sending to your contacts.', 'info');
      } catch {
        // user cancelled share sheet
      }
    } else {
      await navigator.clipboard?.writeText(sosData.message);
      showToast('Share sheet unavailable. Message copied to clipboard.', 'info');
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
              <h3 style={{ color: 'var(--emergency)' }}>Emergency SOS</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>Share your current location with trusted contacts.</p>
            </div>
          </div>
          <button className="icon-btn" onClick={() => setSosModalOpen(false)} aria-label="Close"><X size={18} /></button>
        </div>

        <div style={{ background: '#FFF6F5', border: '1px solid #F7C7C6', padding: 12, borderRadius: 14, fontSize: '0.82rem', color: '#7A1C1A', marginBottom: 14 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <AlertTriangle size={14} /> Important Emergency-Services Notice
          </strong>
          Browser share sheets and SMS links require manual confirmation. Automatic police dispatch is NOT connected in this web app. For immediate emergencies in India, dial <strong>112</strong>.
        </div>

        {!sosData ? (
          <>
            <p style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 10 }}>
              Send your current location to your emergency contacts?
            </p>
            {validContacts.length === 0 ? (
              <div style={{ padding: 12, background: 'var(--warning-bg)', borderRadius: 12, fontSize: '0.86rem', color: '#92400E', marginBottom: 14 }}>
                No emergency contacts saved yet. Add them in the{' '}
                <Link to="/safety" onClick={() => setSosModalOpen(false)} style={{ textDecoration: 'underline', fontWeight: 700 }}>
                  Safety Centre
                </Link>{' '}
                to prepare direct SMS links.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
                {validContacts.map((c, i) => (
                  <div key={i} style={{ padding: '8px 12px', background: 'var(--bg)', borderRadius: 10, fontSize: '0.86rem', display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{c.contactName || `Contact ${i + 1}`}</strong>
                    <span style={{ color: 'var(--text-2)' }}>{c.contactPhone}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setSosModalOpen(false)}>Cancel</button>
              <button className="btn btn-sos" onClick={confirmSos} disabled={busy}>
                <ShieldAlert size={16} /> {busy ? 'Locating...' : 'Confirm SOS'}
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--bg)', padding: 12, borderRadius: 14, fontSize: '0.85rem', border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Prepared Emergency Message (Copied):</div>
              <p style={{ color: 'var(--text-2)' }}>{sosData.message}</p>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <button className="btn btn-sos" onClick={handleShareSheet}>
                <Share2 size={15} /> Open Share Sheet
              </button>
              <button
                className="btn btn-outline"
                onClick={async () => {
                  await navigator.clipboard?.writeText(sosData.message);
                  showToast('Emergency message copied to clipboard.', 'success');
                }}
              >
                <Copy size={15} /> Copy Message
              </button>
            </div>

            <a href={sosData.mapsUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-full">
              <MapPin size={15} /> View Google Maps Pin <ExternalLink size={14} />
            </a>

            {validContacts.length > 0 && (
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-2)', marginBottom: 6 }}>
                  USER-INITIATED SMS LINKS (Tap to open Messages):
                </div>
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
                      <span>{c.contactPhone}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSosActive(false);
                  setSosData(null);
                  setSosModalOpen(false);
                  showToast('SOS mode cancelled.', 'info');
                }}
              >
                Cancel SOS Mode
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => setSosModalOpen(false)}>Done</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
