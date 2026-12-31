import React from 'react';
import { Share2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';

export default function ShareLocationButton({ trackingToken, bookingCode, className = 'btn btn-outline btn-sm' }) {
  const { showToast } = useToast();
  const { t } = useLanguage();

  async function handleShare() {
    if (!trackingToken) {
      showToast('Book or open an active ride to generate a shareable tracking URL.', 'warning');
      return;
    }
    const url = `${window.location.origin}/track/${trackingToken}`;
    const text = `Track my YAATRI 2.0 ride (${bookingCode || 'Active Ride'}): ${url}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Track my Yaatri Ride', text, url });
        showToast('Share sheet opened — confirm sending to your trusted contact.', 'success');
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast('Tracking link copied to clipboard — ready to share.', 'success');
    } catch {
      showToast(`Share this link: ${url}`, 'info', 6000);
    }
  }

  return (
    <button type="button" className={className} onClick={handleShare}>
      <Share2 size={15} /> {t('shareLocation')}
    </button>
  );
}
