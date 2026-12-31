import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function RatingModal({ trackingToken, onClose, onSaved }) {
  const { showToast } = useToast();
  const [rating, setRating] = useState(5);
  const [safetyRating, setSafetyRating] = useState(5);
  const [behaviorTag, setBehaviorTag] = useState('Polite & Safe');
  const [comment, setComment] = useState('');
  const [issueReport, setIssueReport] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/rides/${trackingToken}/review`, {
        method: 'POST',
        body: { rating, safetyRating, behaviorTag, comment, issueReport: issueReport.trim() || null },
      });
      showToast('Thank you! Your rating and safety feedback have been saved.', 'success');
      onSaved?.();
      onClose?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const tags = ['Polite & Safe', 'Smooth Drive', 'On-Time Pickup', 'Clean Vehicle', 'Needs Attention'];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3>Rate Your Ride</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>Driver Rating</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setRating(n)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                  aria-label={`Rate ${n} stars`}
                >
                  <Star size={30} fill={n <= rating ? '#F28B24' : 'none'} color={n <= rating ? '#F28B24' : '#D2CCC5'} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>Safety Comfort</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={`btn btn-sm ${safetyRating === n ? 'btn-success' : 'btn-outline'}`} onClick={() => setSafetyRating(n)}>
                  {n}/5
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>Driver Behaviour</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {tags.map((tg) => (
                <button key={tg} type="button" className={`btn btn-sm ${behaviorTag === tg ? 'btn-orange' : 'btn-outline'}`} onClick={() => setBehaviorTag(tg)}>
                  {tg}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Written Review (Optional)</label>
            <textarea className="textarea" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share how your ride went..." />
          </div>

          <div className="field">
            <label>Report a Safety Issue (Optional)</label>
            <input className="input" value={issueReport} onChange={(e) => setIssueReport(e.target.value)} placeholder="Leave blank if everything was smooth" />
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Submit Feedback'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
