import React, { useState } from 'react';
import { X, Shield, UserCheck, Car, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const PHONE_RE = /^[6-9]\d{9}$/;

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, authModalTab, setAuthModalTab, login, signup } = useAuth();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  if (!authModalOpen) return null;

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await login(loginForm.identifier, loginForm.password);
      showToast(`Welcome back, ${data.user.fullName}!`, 'success');
      if (data.safetyPrompt) showToast(data.safetyPrompt, 'warning', 6000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError('');
    if (!PHONE_RE.test(signupForm.phone)) return setError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
    if (signupForm.password.length < 6) return setError('Password must be at least 6 characters.');
    if (signupForm.password !== signupForm.confirmPassword) return setError('Passwords do not match.');
    if (signupForm.emergencyContactPhone && !PHONE_RE.test(signupForm.emergencyContactPhone)) {
      return setError('Emergency contact mobile must be a valid 10-digit Indian number.');
    }
    setBusy(true);
    try {
      const data = await signup(signupForm);
      showToast(`Account created! Welcome to YAATRI 2.0, ${data.user.fullName}.`, 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(email, pw) {
    setAuthModalTab('login');
    setLoginForm({ identifier: email, password: pw });
    setError('');
  }

  return (
    <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3>{authModalTab === 'login' ? 'Welcome back to YAATRI 2.0' : 'Create your YAATRI account'}</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', marginTop: 2 }}>
              Secure bcrypt-hashed sessions with emergency contact sync.
            </p>
          </div>
          <button className="icon-btn" onClick={() => setAuthModalOpen(false)} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="seg-toggle" style={{ marginBottom: 16 }}>
          <button className={`seg-btn ${authModalTab === 'login' ? 'active' : ''}`} onClick={() => { setAuthModalTab('login'); setError(''); }}>
            Login
          </button>
          <button className={`seg-btn ${authModalTab === 'signup' ? 'active' : ''}`} onClick={() => { setAuthModalTab('signup'); setError(''); }}>
            Sign Up
          </button>
        </div>

        {error && (
          <div style={{ background: 'var(--emergency-bg)', color: 'var(--emergency)', border: '1px solid #F7C7C6', padding: '10px 12px', borderRadius: 12, fontSize: '0.85rem', marginBottom: 14, fontWeight: 500 }}>
            {error}
          </div>
        )}

        {authModalTab === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Email or Mobile Number</label>
              <input
                className="input"
                value={loginForm.identifier}
                onChange={(e) => setLoginForm((p) => ({ ...p, identifier: e.target.value }))}
                placeholder="ananya@yaatri.in or 9840123456"
                required
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Enter your password"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              <Lock size={16} /> {busy ? 'Signing in...' : 'Sign In Securely'}
            </button>

            <div style={{ marginTop: 8, padding: 12, background: 'var(--bg)', borderRadius: 14, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-2)', marginBottom: 8 }}>QUICK DEMO ACCOUNTS (CLICK TO FILL)</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('ananya@yaatri.in', 'Yaatri@123')}>
                  <UserCheck size={13} /> Passenger
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('driver@yaatri.in', 'Driver@123')}>
                  <Car size={13} /> Driver
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('admin@yaatri.in', 'Admin@123')}>
                  <Shield size={13} /> Admin
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div className="field">
              <label>Full Name</label>
              <input className="input" value={signupForm.fullName} onChange={(e) => setSignupForm((p) => ({ ...p, fullName: e.target.value }))} placeholder="Your full name" required />
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" value={signupForm.email} onChange={(e) => setSignupForm((p) => ({ ...p, email: e.target.value }))} placeholder="you@example.com" required />
              </div>
              <div className="field">
                <label>Mobile Number (India)</label>
                <input className="input" value={signupForm.phone} onChange={(e) => setSignupForm((p) => ({ ...p, phone: e.target.value }))} placeholder="9876543210" maxLength={10} required />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label>Password</label>
                <input className="input" type="password" value={signupForm.password} onChange={(e) => setSignupForm((p) => ({ ...p, password: e.target.value }))} placeholder="Min 6 chars" required />
              </div>
              <div className="field">
                <label>Confirm Password</label>
                <input className="input" type="password" value={signupForm.confirmPassword} onChange={(e) => setSignupForm((p) => ({ ...p, confirmPassword: e.target.value }))} placeholder="Repeat password" required />
              </div>
            </div>
            <div style={{ background: 'var(--peach-soft)', border: '1px solid #F7D4B2', padding: 12, borderRadius: 14, marginTop: 4 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--orange-deep)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Shield size={14} /> Primary Emergency Contact (Recommended)
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <input className="input" placeholder="Contact Name" value={signupForm.emergencyContactName} onChange={(e) => setSignupForm((p) => ({ ...p, emergencyContactName: e.target.value }))} />
                <input className="input" placeholder="10-digit Mobile" maxLength={10} value={signupForm.emergencyContactPhone} onChange={(e) => setSignupForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))} />
              </div>
            </div>
            <button type="submit" className="btn btn-orange btn-full" disabled={busy}>
              {busy ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
