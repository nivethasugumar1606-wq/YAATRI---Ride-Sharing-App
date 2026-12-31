import React, { useEffect, useState, useCallback } from 'react';
import { Award, Gift, Shield, Users, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

const MILESTONE_CATALOG = [
  { key: 'first_ride', title: 'First Ride Reward', desc: 'Complete your first YAATRI 2.0 journey.', pts: 100 },
  { key: 'five_rides', title: 'Five Rides Completed', desc: 'Take 5 rides around Coimbatore.', pts: 150 },
  { key: 'ten_rides', title: 'Ten Rides Completed', desc: 'Regular smart commuter milestone.', pts: 250 },
  { key: 'shared_champion', title: 'Shared Ride Champion', desc: 'Save CO2 with Smart Co-Rider Matching.', pts: 120 },
  { key: 'safe_traveller', title: 'Safe Traveller', desc: 'Configure all 3 emergency contacts.', pts: 120 },
];

export default function RewardsPage() {
  const { user, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [data, setData] = useState({ rewardPoints: 0, rewards: [] });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    apiRequest('/user/rewards').then(setData).catch((e) => showToast(e.message, 'error'));
  }, [user, showToast]);

  useEffect(() => { load(); }, [load]);

  async function redeem(points) {
    setBusy(true);
    try {
      const res = await apiRequest('/user/rewards/redeem', { method: 'POST', body: { points } });
      showToast(res.message, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 480, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <h2>Rewards & Loyalty</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>Sign in to track your earned badges and redeem points.</p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => openAuthModal('login')}>Login</button>
        </div>
      </div>
    );
  }

  const earnedKeys = new Set((data.rewards || []).map((r) => r.badge_key));

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}><Award size={12} /> {t('navRewards')}</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('rewardsTitle')}</h1>
          <p className="section-sub">{t('rewardsSub')}</p>
        </div>
      </div>

      <div className="card card-peach" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--orange-deep)' }}>YOUR REWARD POINTS</div>
          <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.6rem', fontWeight: 800 }}>{data.rewardPoints} pts</div>
          <div style={{ fontSize: '0.84rem', color: '#4A3C30' }}>Worth ₹{Math.floor(data.rewardPoints / 10)} in demo ride credits</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={busy || data.rewardPoints < 100} onClick={() => redeem(100)}>
            <Gift size={15} /> Redeem 100 pts (₹10)
          </button>
          <button className="btn btn-orange" disabled={busy || data.rewardPoints < 200} onClick={() => redeem(200)}>
            Redeem 200 pts (₹20)
          </button>
        </div>
      </div>

      <div className="grid-3">
        {MILESTONE_CATALOG.map((m) => {
          const earned = earnedKeys.has(m.key);
          return (
            <div key={m.key} className="card" style={{ borderColor: earned ? 'var(--success)' : 'var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ width: 42, height: 42, borderRadius: 14, background: earned ? 'var(--success-bg)' : 'var(--bg)', color: earned ? 'var(--success)' : 'var(--text-2)', display: 'grid', placeItems: 'center' }}>
                  {m.key === 'safe_traveller' ? <Shield size={20} /> : m.key === 'shared_champion' ? <Users size={20} /> : <Award size={20} />}
                </div>
                <span className={`pill ${earned ? 'pill-success' : 'pill-muted'}`}>
                  {earned ? <><CheckCircle2 size={11} /> Unlocked</> : `+${m.pts} pts`}
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem' }}>{m.title}</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', marginTop: 4 }}>{m.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
