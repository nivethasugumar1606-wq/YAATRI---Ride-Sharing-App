import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell, Car, Shield, Users, Compass, CloudSun, Wallet, Award, User, LogOut,
  Home, MapPin, LayoutDashboard, Navigation, Globe, Menu, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRide } from '../context/RideContext';
import { LANGUAGE_OPTIONS } from '../data/translations';
import { apiRequest } from '../services/api';
import NotificationPanel from './NotificationPanel';

export function Navbar() {
  const { user, logout, openAuthModal } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { setSosModalOpen, activeRide } = useRide();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    apiRequest('/user/notifications')
      .then((d) => setUnreadCount((d.notifications || []).filter((n) => !n.is_read).length))
      .catch(() => {});
  }, [user]);

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/book', label: t('bookRide') },
    { to: '/available', label: 'Available' },
    { to: '/matching', label: 'Co-Riders' },
    { to: activeRide ? `/track/${activeRide.trackingToken}` : '/tracking', label: 'Track' },
    { to: '/safety', label: 'Safety' },
    { to: '/weather', label: 'Weather' },
  ];

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to.split('/').slice(0, 2).join('/'));
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Navigation size={20} strokeWidth={2.4} />
          </span>
          <span>
            YAATRI <span className="brand-ver">2.0</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link key={item.to} to={item.to} className={`nav-link ${isActive(item.to) ? 'active' : ''}`}>
              {item.label}
            </Link>
          ))}
          {user && (
            <Link to="/trips" className={`nav-link ${isActive('/trips') ? 'active' : ''}`}>
              My Trips
            </Link>
          )}
          {user?.role === 'driver' && (
            <Link to="/driver" className={`nav-link ${isActive('/driver') ? 'active' : ''}`}>
              Driver
            </Link>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin" className={`nav-link ${isActive('/admin') ? 'active' : ''}`}>
              Admin
            </Link>
          )}
        </nav>

        <div className="nav-actions">
          <button
            className="btn btn-sos btn-sm hide-mobile"
            onClick={() => setSosModalOpen(true)}
            title="Emergency SOS"
          >
            <Shield size={15} /> {t('sos')}
          </button>

          <div className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#fff', border: '1px solid var(--border)', borderRadius: 11, padding: '4px 8px' }}>
            <Globe size={14} color="var(--text-2)" />
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value, Boolean(user))}
              style={{ border: 'none', background: 'transparent', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', outline: 'none' }}
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>{l.native}</option>
              ))}
            </select>
          </div>

          <div style={{ position: 'relative' }}>
            <button
              className="icon-btn"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
            >
              <Bell size={18} />
              {user && unreadCount > 0 && <span className="notif-dot">{unreadCount}</span>}
            </button>
            {notifOpen && (
              <NotificationPanel
                onClose={() => setNotifOpen(false)}
                onUnreadChange={setUnreadCount}
              />
            )}
          </div>

          {user ? (
            <div className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link to="/profile" className="btn btn-outline btn-sm" style={{ padding: '6px 10px' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--peach)', color: 'var(--orange-deep)', display: 'grid', placeItems: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                  {user.avatarInitials}
                </span>
                <span>{user.fullName.split(' ')[0]}</span>
              </Link>
              <button className="icon-btn" onClick={logout} title="Logout" aria-label="Logout">
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => openAuthModal('login')}>
              Login
            </button>
          )}

          <button
            className="icon-btn"
            style={{ display: 'none' }}
            id="mobile-menu-trigger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Extra responsive quick drawer button for smaller screens */}
      <style>{`
        @media (max-width: 1080px) {
          #mobile-menu-trigger { display: grid !important; }
        }
      `}</style>
      {menuOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'var(--nav-h)',
            left: 0,
            right: 0,
            background: '#FFFFFF',
            borderBottom: '1px solid var(--border)',
            boxShadow: '0 14px 32px rgba(0,0,0,0.08)',
            padding: 16,
            zIndex: 70,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            <Link to="/book" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Car size={15} /> Book Ride</Link>
            <Link to="/available" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Compass size={15} /> Available Rides</Link>
            <Link to="/matching" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Users size={15} /> Co-Riders</Link>
            <Link to="/weather" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><CloudSun size={15} /> Weather</Link>
            <Link to="/safety" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Shield size={15} /> Safety Centre</Link>
            <Link to="/wallet" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Wallet size={15} /> Wallet</Link>
            <Link to="/rewards" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><Award size={15} /> Rewards</Link>
            <Link to="/trips" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><MapPin size={15} /> My Trips</Link>
            <Link to="/profile" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><User size={15} /> Profile</Link>
            <Link to="/driver" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><LayoutDashboard size={15} /> Driver Panel</Link>
            <Link to="/admin" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(false)}><LayoutDashboard size={15} /> Admin Panel</Link>
            <button className="btn btn-sos btn-sm" onClick={() => { setMenuOpen(false); setSosModalOpen(true); }}><Shield size={15} /> {t('sos')}</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Globe size={14} />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value, Boolean(user))}
                className="select"
                style={{ padding: '6px 10px', width: 'auto' }}
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>{l.native}</option>
                ))}
              </select>
            </div>
            {user ? (
              <button className="btn btn-outline btn-sm" onClick={() => { logout(); setMenuOpen(false); }}>
                <LogOut size={14} /> Logout
              </button>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => { setMenuOpen(false); openAuthModal('login'); }}>
                Login / Signup
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function MobileBottomNav() {
  const location = useLocation();
  const { activeRide } = useRide();
  const items = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/book', label: 'Book', icon: Car },
    { to: '/matching', label: 'Share', icon: Users },
    { to: activeRide ? `/track/${activeRide.trackingToken}` : '/tracking', label: 'Track', icon: MapPin },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to.split('/').slice(0, 2).join('/'));
        return (
          <Link key={item.to} to={item.to} className={`mobile-nav-item ${active ? 'active' : ''}`}>
            <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
