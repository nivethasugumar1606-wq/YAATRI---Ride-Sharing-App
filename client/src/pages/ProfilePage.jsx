import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Wallet, Award, MapPin, LogOut, LayoutDashboard, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../data/translations';

export default function ProfilePage() {
  const { user, emergencyContacts, logout, openAuthModal } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  if (!user) {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 480, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <h2>Your Yaatri Profile</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>Sign in to manage safety contacts, trips, wallet credits, and language preferences.</p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => openAuthModal('login')}>Login / Sign Up</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-shell">
      <div className="card card-peach" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 68, height: 68, borderRadius: 22, background: '#171717', color: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'Plus Jakarta Sans', fontSize: '1.5rem', fontWeight: 800 }}>
            {user.avatarInitials}
          </div>
          <div>
            <span className="pill pill-orange" style={{ textTransform: 'uppercase', marginBottom: 4 }}>{user.role}</span>
            <h1 style={{ fontSize: '1.6rem' }}>{user.fullName}</h1>
            <p style={{ fontSize: '0.88rem', color: '#4A3C30' }}>{user.email} · {user.phone}</p>
          </div>
        </div>
        <button className="btn btn-outline" onClick={logout}><LogOut size={16} /> {t('logout')}</button>
      </div>

      <div className="grid-3">
        <Link to="/trips" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark"><MapPin size={18} /></div>
          <div><h3>{t('navTrips')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('tripsSub')}</p></div>
        </Link>
        <Link to="/safety" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ background: 'var(--emergency)' }}><Shield size={18} /></div>
          <div><h3>{t('safetyTitle')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{emergencyContacts.length}/3 contacts saved</p></div>
        </Link>
        <Link to="/wallet" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ background: '#171717' }}><Wallet size={18} /></div>
          <div><h3>{t('walletTitle')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('payDemo')}</p></div>
        </Link>
        <Link to="/rewards" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ background: 'var(--success)' }}><Award size={18} /></div>
          <div><h3>{t('rewardsTitle')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('rewardsSub')}</p></div>
        </Link>
        <Link to="/driver" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark"><LayoutDashboard size={18} /></div>
          <div><h3>{t('driverDashTitle')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('navDriver')}</p></div>
        </Link>
        <Link to="/admin" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ background: '#3F3A36' }}><LayoutDashboard size={18} /></div>
          <div><h3>{t('adminDashTitle')}</h3><p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{t('navAdmin')}</p></div>
        </Link>
      </div>

      <div className="card" style={{ marginTop: 18, maxWidth: 460 }}>
        <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
          <Globe size={17} color="var(--orange)" /> Preferred Language
        </h3>
        <div style={{ display: 'flex', gap: 8 }}>
          {LANGUAGE_OPTIONS.map((l) => (
            <button key={l.code} className={`btn btn-sm ${language === l.code ? 'btn-primary' : 'btn-outline'}`} onClick={() => setLanguage(l.code, true)}>
              {l.native}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
