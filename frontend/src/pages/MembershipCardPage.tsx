import React, { useEffect, useState } from 'react';
import { Download, QrCode, Share2, Check, ShieldCheck } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import api, { getApiError } from '../services/api';
import './MembershipCardPage.css';

export const MembershipCardPage: React.FC = () => {
  const [card, setCard] = useState<any>(null);
  const [driverInfo, setDriverInfo] = useState<any>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/membership/card')
      .then((res) => {
        setCard(res.data.card);
        setDriverInfo(res.data.driver);
      })
      .catch((err) => setError(getApiError(err, 'Failed to load membership card')));
  }, []);

  const handleDownloadPdf = async () => {
    const token = localStorage.getItem('rc_token');
    const resp = await fetch('/api/membership/card/pdf', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await resp.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RideCircle-Membership-${card?.uniqueDriverId || 'Driver'}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/api/membership/verify/${card?.uniqueDriverId}`;
    if (navigator.share) {
      await navigator.share({
        title: 'Ride Circle Driver Membership Card',
        text: `Verified Ride Circle Driver: ${card?.driverName} (${card?.uniqueDriverId})`,
        url: shareUrl,
      });
    } else {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <DriverLayout title="Driver Membership Card">
      <div className="max-w-3xl mx-auto space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {card && (
          <>
            {/* Hanging Lanyard & 3D Flip Physical ID Card */}
            <div className="rc-id-stage">
              <div className="rc-lanyard-rig rc-animate-drop">
                <div className="rc-strap" />
                <div className="rc-metal-clip" />

                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Flip Driver Membership Card"
                  onClick={() => setIsFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsFlipped((f) => !f);
                    }
                  }}
                  className={`rc-card-wrapper ${isFlipped ? 'rc-is-flipped' : ''}`}
                >
                  {/* FRONT SIDE */}
                  <div className="rc-id-card">
                    <div className="rc-holo-sheen" />

                    {/* Header */}
                    <div className="bg-gradient-to-br from-[#094348] via-[#0D5C63] to-[#137A82] px-5 pt-4 pb-10 text-white text-center relative">
                      <div className="w-11 h-2 bg-[#E6F7F8] rounded-full mx-auto mb-3 shadow-inner" />
                      <div className="flex items-center justify-center gap-2 font-bold text-base tracking-wide">
                        <span className="bg-white/20 px-2 py-0.5 rounded-md text-xs font-extrabold">RC</span>
                        <span>RIDE CIRCLE</span>
                      </div>
                      <div className="text-[10px] uppercase tracking-[1.5px] opacity-85 mt-1">
                        Official Driver Membership
                      </div>
                    </div>

                    {/* Profile Photo */}
                    <div className="w-[92px] h-[92px] rounded-full bg-white p-1 -mt-9 mx-auto mb-2.5 shadow-md relative z-[2] rc-reveal rc-delay-1">
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-[#CCF0F2] to-[#80D8DE] flex items-center justify-center text-3xl font-extrabold text-[#0D5C63] overflow-hidden">
                        {driverInfo?.profilePhoto ? (
                          <img
                            src={driverInfo.profilePhoto}
                            alt={card.driverName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          card.driverName?.charAt(0)
                        )}
                      </div>
                      {card.verificationStatus === 'VERIFIED' && (
                        <div
                          title="Verified Driver"
                          className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#0D5C63] text-white border-2 border-white text-[10px] flex items-center justify-center font-bold"
                        >
                          ✓
                        </div>
                      )}
                    </div>

                    {/* Driver Name & ID */}
                    <div className="text-center px-5 rc-reveal rc-delay-2">
                      <h2 className="text-xl font-extrabold text-[#1F2933] leading-tight">
                        {card.driverName}
                      </h2>
                      <div className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-[#E6F7F8] text-[#0D5C63] text-[11px] font-bold tracking-wide border border-[#CCF0F2]">
                        {card.uniqueDriverId}
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="mx-5 mt-4 bg-[#F4F7F8] border border-[#CCF0F2] rounded-2xl p-3 grid grid-cols-2 gap-2.5 text-left rc-reveal rc-delay-3">
                      <div>
                        <span className="block text-[9px] uppercase font-bold tracking-wider text-[#52606D]">
                          Vehicle Type
                        </span>
                        <span className="text-xs font-bold text-[#1F2933]">{card.vehicleType}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase font-bold tracking-wider text-[#52606D]">
                          Registration
                        </span>
                        <span className="text-xs font-bold text-[#1F2933]">{card.maskedVehicleReg}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase font-bold tracking-wider text-[#52606D]">
                          Verification
                        </span>
                        <span className="text-xs font-bold text-[#0D5C63] inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          {card.verificationStatus}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase font-bold tracking-wider text-[#52606D]">
                          Registered
                        </span>
                        <span className="text-xs font-bold text-[#1F2933]">
                          {new Date(card.registrationDate).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Footer with Status & Functional QR */}
                    <div className="mt-auto px-5 py-3.5 border-t border-dashed border-[#CCF0F2] flex items-center justify-between rc-reveal rc-delay-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#0D5C63]">
                        <span className="w-2 h-2 rounded-full bg-[#0D5C63] ring-4 ring-[#CCF0F2]" />
                        <span>{card.membershipStatus}</span>
                      </div>
                      {card.qrDataUrl && (
                        <img
                          src={card.qrDataUrl}
                          alt="Driver Verification QR"
                          className="w-11 h-11 rounded-lg border border-[#CCF0F2] p-0.5 bg-white"
                        />
                      )}
                    </div>
                  </div>

                  {/* BACK SIDE */}
                  <div className="rc-id-card rc-back p-6 justify-between text-center">
                    <div>
                      <div className="flex items-center justify-center gap-2 font-bold text-sm text-[#0D5C63]">
                        <span className="bg-[#0D5C63] text-white px-2 py-0.5 rounded-md text-[11px] font-extrabold">
                          RC
                        </span>
                        <span>RIDE CIRCLE</span>
                      </div>
                      <div className="h-9 bg-[#1F2933] mt-3 -mx-6" />
                    </div>

                    <div className="space-y-3 my-auto">
                      {card.qrDataUrl && (
                        <img
                          src={card.qrDataUrl}
                          alt="Verification QR Back"
                          className="w-28 h-28 mx-auto rounded-xl border border-[#CCF0F2] p-1 bg-white"
                        />
                      )}
                      <div className="text-xs text-[#1F2933] space-y-1 bg-[#F4F7F8] border border-[#CCF0F2] rounded-xl p-3 text-left">
                        <div>
                          <span className="text-[#52606D]">Card No:</span>{' '}
                          <strong>{card.cardNumber}</strong>
                        </div>
                        <div>
                          <span className="text-[#52606D]">Valid Until:</span>{' '}
                          <strong>{new Date(card.expiresAt).toLocaleDateString()}</strong>
                        </div>
                        <div>
                          <span className="text-[#52606D]">Verification:</span>{' '}
                          <strong className="text-[#0D5C63]">{card.verificationStatus}</strong>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#52606D] leading-relaxed">
                        Scan the QR code to verify driver identity and active Ride Circle membership status.
                      </p>
                    </div>

                    <div className="text-[11px] text-[#52606D] border-t border-[#CCF0F2] pt-3">
                      Driver Support: <strong className="text-[#0D5C63]">support@ridecircle.app</strong>
                      <div className="text-[10px] mt-0.5">Click card to flip back</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold hover:bg-[#094348] transition-colors shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-xs font-semibold hover:bg-[#F4F7F8] shadow-sm"
              >
                <QrCode className="w-4 h-4" />
                <span>View QR Code</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-xs font-semibold hover:bg-[#F4F7F8] shadow-sm"
              >
                {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copied ? 'Link Copied' : 'Share'}</span>
              </button>
            </div>
          </>
        )}

        {showQrModal && card && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-4 border border-[#CCF0F2]">
              <h3 className="text-lg font-bold text-[#1F2933]">Driver Verification QR</h3>
              <img src={card.qrDataUrl} alt="QR Code" className="w-56 h-56 mx-auto" />
              <p className="text-xs text-[#52606D]">
                {card.driverName} · {card.uniqueDriverId}
              </p>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-full py-2.5 rounded-xl bg-[#0D5C63] text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
