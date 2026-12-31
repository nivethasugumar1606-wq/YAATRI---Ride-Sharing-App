import React, { useEffect, useState, useCallback } from 'react';
import { Wallet, Plus, ArrowDownLeft, ArrowUpRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export default function WalletPage() {
  const { user, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [data, setData] = useState({ wallet: { balance: 0, reward_points: 0 }, transactions: [] });
  const [amount, setAmount] = useState('500');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    apiRequest('/user/wallet').then(setData).catch((e) => showToast(e.message, 'error'));
  }, [user, showToast]);

  useEffect(() => { load(); }, [load]);

  async function handleTopup(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/user/wallet/topup', { method: 'POST', body: { amount: Number(amount), method: 'demo_upi' } });
      setData(res);
      showToast(`Demo wallet topped up with ₹${amount} (no real charge).`, 'success');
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
          <h2>My Wallet</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>Sign in to inspect your demo balance, ride payments, and refunds.</p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => openAuthModal('login')}>Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-orange" style={{ marginBottom: 6 }}>{t('payDemo')}</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('walletTitle')}</h1>
          <p className="section-sub">{t('walletSub')}</p>
        </div>
      </div>

      <div className="card" style={{ background: 'var(--peach-soft)', borderColor: '#F5CFA8', marginBottom: 18, display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.86rem' }}>
        <AlertCircle size={18} color="var(--orange-deep)" style={{ flexShrink: 0 }} />
        <span><strong>Demo Payment Mode:</strong> No real money is charged or transferred. Connect a payment gateway in production to process live transactions.</span>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card" style={{ background: '#171717', color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#D2CCC5', fontSize: '0.86rem' }}>
            <Wallet size={17} color="#F28B24" /> Available Demo Balance
          </div>
          <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.6rem', fontWeight: 800, marginTop: 6 }}>
            ₹{Number(data.wallet?.balance || 0).toFixed(2)}
          </div>
          <div style={{ marginTop: 8, fontSize: '0.84rem', color: '#F7B773' }}>
            {data.wallet?.reward_points || 0} Reward Points redeemable for ride credits
          </div>
        </div>

        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: 10 }}>Add Demo Credits</h3>
          <form onSubmit={handleTopup} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input className="input" type="number" min={10} max={50000} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[200, 500, 1000, 2000].map((v) => (
                <button key={v} type="button" className="btn btn-outline btn-sm" onClick={() => setAmount(String(v))}>+₹{v}</button>
              ))}
            </div>
            <button type="submit" className="btn btn-orange" disabled={busy}>
              <Plus size={16} /> {busy ? 'Processing...' : 'Top Up Demo Wallet'}
            </button>
          </form>
        </div>
      </div>

      <h2 style={{ fontSize: '1.3rem', marginBottom: 12 }}>Transaction History</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Description</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {(data.transactions || []).length === 0 ? (
              <tr><td colSpan={6}>No transactions yet.</td></tr>
            ) : (
              data.transactions.map((tx) => {
                const isCredit = ['wallet_topup', 'refund', 'reward_redemption'].includes(tx.payment_type);
                return (
                  <tr key={tx.id}>
                    <td>{new Date(tx.created_at).toLocaleDateString()}</td>
                    <td style={{ textTransform: 'capitalize' }}>{tx.payment_type.replace('_', ' ')}</td>
                    <td>{tx.reference_note || '—'}</td>
                    <td>{tx.payment_method}</td>
                    <td style={{ fontWeight: 700, color: isCredit ? 'var(--success)' : 'var(--text)' }}>
                      {isCredit ? <ArrowDownLeft size={13} style={{ verticalAlign: -2 }} /> : <ArrowUpRight size={13} style={{ verticalAlign: -2 }} />}
                      {isCredit ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
                    </td>
                    <td><span className="pill pill-muted">{tx.status}</span></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
