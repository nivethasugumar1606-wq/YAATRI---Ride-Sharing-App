import React, { useEffect, useState } from 'react';
import { Download, QrCode, Share2, ShieldCheck, Check } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import api, { getApiError } from '../services/api';

export const MembershipCardPage: React.FC = () => {
  const [card, setCard] = useState<any>(null);
  const [driverInfo, setDriverInfo] = useState<any>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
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
      <div className="max-w-3xl mx-auto space-y-6 animate-subtle-in">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {card && (
          <>
            {/* Digital Membership Card */}
            <div className="rounded-3xl bg-gradient-to-br from-white via-[#F2FBFC] to-[#CCF0F2] border-2 border-[#80D8DE] shadow-md overflow-hidden">
              <div className="bg-[#0D5C63] px-6 py-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#0D5C63] flex items-center justify-center font-bold text-sm">
                    RC
                  </div>
                  <div>
                    <div className="font-bold tracking-wide text-base">RIDE CIRCLE</div>
                    <div className="text-[11px] text-white/80 uppercase tracking-wider">
                      Official Driver Membership Card
                    </div>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    card.membershipStatus === 'ACTIVE'
                      ? 'bg-white text-[#0D5C63]'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {card.membershipStatus}
                </span>
              </div>

              <div className="p-6 sm:p-8 grid sm:grid-cols-[1fr_auto] gap-6 items-center">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#E6F7F8] border border-[#80D8DE] flex items-center justify-center font-bold text-xl text-[#0D5C63] overflow-hidden shrink-0">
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
                    <div>
                      <h2 className="text-xl font-bold text-[#1F2933]">{card.driverName}</h2>
                      <p className="text-xs font-semibold text-[#0D5C63] mt-0.5">
                        Driver ID: {card.uniqueDriverId}
                      </p>
                      <p className="text-xs text-[#52606D]">Card No: {card.cardNumber}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="p-3 rounded-xl bg-white/80 border border-[#CCF0F2]">
                      <span className="text-[#52606D] block">Vehicle Type</span>
                      <span className="font-bold text-[#1F2933] text-sm">{card.vehicleType}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/80 border border-[#CCF0F2]">
                      <span className="text-[#52606D] block">Registration No.</span>
                      <span className="font-bold text-[#1F2933] text-sm">{card.maskedVehicleReg}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/80 border border-[#CCF0F2]">
                      <span className="text-[#52606D] block">Verification Status</span>
                      <span className="font-bold text-[#0D5C63] inline-flex items-center gap-1 mt-0.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {card.verificationStatus}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-white/80 border border-[#CCF0F2]">
                      <span className="text-[#52606D] block">Registration Date</span>
                      <span className="font-bold text-[#1F2933] mt-0.5 block">
                        {new Date(card.registrationDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* QR Code */}
                <div className="flex flex-col items-center bg-white p-4 rounded-2xl border border-[#CCF0F2] shadow-sm">
                  {card.qrDataUrl && (
                    <img src={card.qrDataUrl} alt="Driver Verification QR" className="w-36 h-36" />
                  )}
                  <span className="text-[11px] font-semibold text-[#0D5C63] mt-2">
                    Scan to Verify Driver
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D5C63] text-white text-sm font-semibold hover:bg-[#094348] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Membership Card (PDF)</span>
              </button>
              <button
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-sm font-semibold hover:bg-[#F4F7F8]"
              >
                <QrCode className="w-4 h-4" />
                <span>View QR Code</span>
              </button>
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-sm font-semibold hover:bg-[#F4F7F8]"
              >
                {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copied ? 'Verification Link Copied' : 'Share Membership Card'}</span>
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
