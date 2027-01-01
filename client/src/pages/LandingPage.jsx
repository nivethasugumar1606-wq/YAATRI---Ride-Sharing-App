import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldAlert, ArrowRight, Sparkles, Bot, Send, MapPin, MessageCircle, Shield, CheckCircle2,
} from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';
import WeatherWidget from '../components/WeatherWidget';

export default function LandingPage() {
  const { rideState, healthInfo, setSosModalOpen } = useRide();
  const { language, t } = useLanguage();
  const companionRef = useRef(null);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [modeNotice, setModeNotice] = useState('');

  useEffect(() => {
    setMessages([{ role: 'assistant', text: t('companionGreeting') }]);
  }, [language, t]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, busy]);

  async function sendCompanion(text) {
    const msg = String(text ?? input).trim();
    if (!msg || busy) return;
    setInput('');
    const nextHistory = [...messages, { role: 'user', text: msg }];
    setMessages(nextHistory);
    setBusy(true);
    try {
      const data = await apiRequest('/ai/chat', {
        method: 'POST',
        body: {
          message: msg,
          history: nextHistory,
          context: {
            partySize: rideState.partySize,
            vehicleMode: rideState.vehicleMode,
            pickupArea: rideState.pickupArea,
            destArea: rideState.destArea,
            language,
          },
        },
      });
      setModeNotice(data.notice || '');
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: err.message }]);
    } finally {
      setBusy(false);
    }
  }

  const quickPrompts = [t('qp1'), t('qp2'), t('qp3'), t('qp4'), t('qp5')];

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      {/* TOP EMERGENCY SOS STRIP — IMMEDIATELY VISIBLE WITHOUT SCROLLING */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        style={{
          marginTop: 14,
          background: '#FFFFFF',
          border: '1.5px solid #F7C7C6',
          borderRadius: 18,
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 13, background: 'var(--emergency-bg)', color: 'var(--emergency)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <ShieldAlert size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem', color: 'var(--emergency)' }}>{t('emergencySos')}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{t('sosTopSub')}</div>
          </div>
        </div>
        <button
          className="btn btn-sos btn-lg"
          onClick={() => setSosModalOpen(true)}
          style={{ padding: '11px 22px' }}
        >
          <ShieldAlert size={18} /> {t('emergencySos')}
        </button>
      </motion.div>

      {/* HERO SECTION (NO VEHICLE SHOWCASE / NO VEHICLE IMAGES) */}
      <motion.section
        className="hero-wrap"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42 }}
      >
        <div style={{ maxWidth: 820, position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="pill" style={{ background: 'rgba(255,255,255,0.92)', color: '#171717' }}>
              <MapPin size={13} color="#E87519" /> {t('heroBadge')}
            </span>
            <span className="pill" style={{ background: '#171717', color: '#fff' }}>
              <Sparkles size={12} color="#F28B24" /> {healthInfo?.aiMode === 'live' ? t('aiLive') : t('aiDemo')}
            </span>
          </div>

          <h1 className="hero-title">{t('heroTitle')}</h1>
          <p className="hero-subtitle">{t('heroSubtitle')}</p>

          <div style={{ display: 'flex', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
            <Link to="/book" className="btn btn-primary btn-lg">
              {t('bookYourRide')} <ArrowRight size={18} />
            </Link>
            <button
              className="btn btn-outline btn-lg"
              style={{ background: 'rgba(255,255,255,0.94)' }}
              onClick={() => companionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              <MessageCircle size={18} color="#E87519" /> {t('chatWithCompanion')}
            </button>
          </div>

          <div className="grid-3" style={{ marginTop: 24, gap: 12 }}>
            <div style={{ background: 'rgba(255,255,255,0.88)', borderRadius: 16, padding: '12px 14px' }}>
              <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>{t('statWizard')}</div>
              <div style={{ fontSize: '0.78rem', color: '#4A3B2D' }}>{t('statWizardSub')}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.88)', borderRadius: 16, padding: '12px 14px' }}>
              <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>{t('statVehicles')}</div>
              <div style={{ fontSize: '0.78rem', color: '#4A3B2D' }}>{t('statVehiclesSub')}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.88)', borderRadius: 16, padding: '12px 14px' }}>
              <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>{t('statSafety')}</div>
              <div style={{ fontSize: '0.78rem', color: '#4A3B2D' }}>{t('statSafetySub')}</div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* LIVE WEATHER STRIP */}
      <div style={{ marginTop: 18 }}>
        <WeatherWidget compact />
      </div>

      {/* BIG, DEDICATED YAATRI SMART COMPANION AI SECTION */}
      <motion.section
        ref={companionRef}
        className="section"
        style={{ paddingTop: 32 }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1 }}
      >
        <div
          className="card"
          style={{
            padding: 0,
            overflow: 'hidden',
            border: '1.5px solid #F3CFA9',
            boxShadow: '0 20px 50px rgba(242, 139, 36, 0.12)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '0.88fr 1.12fr' }} className="companion-hero-grid">
            {/* Left Engagement Panel */}
            <div
              style={{
                background: 'linear-gradient(155deg, #FFF5EC 0%, #FFE4CC 100%)',
                padding: 32,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 20,
                borderRight: '1px solid #F3CFA9',
              }}
            >
              <div>
                <span className="pill pill-dark" style={{ marginBottom: 14 }}>
                  <Sparkles size={13} color="#F28B24" /> {t('companionBadge')}
                </span>

                {/* Large AI Assistant Illustration */}
                <div
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 30,
                    background: 'linear-gradient(135deg, #F28B24 0%, #E87519 100%)',
                    display: 'grid',
                    placeItems: 'center',
                    boxShadow: '0 18px 36px rgba(242, 139, 36, 0.34)',
                    marginBottom: 18,
                    position: 'relative',
                  }}
                >
                  <Bot size={58} color="#FFFFFF" strokeWidth={1.8} />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: -6,
                      right: -6,
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: '#269B68',
                      border: '3px solid #FFF5EC',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Sparkles size={13} color="#fff" />
                  </span>
                </div>

                <h2 style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.2rem)', fontWeight: 800 }}>
                  {t('companionTitle')}
                </h2>
                <p style={{ marginTop: 10, color: '#4B3A2C', fontSize: '0.96rem', lineHeight: 1.6 }}>
                  {t('companionSubtitle')}
                </p>

                <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem', color: '#3E3024' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={16} color="#269B68" /> {t('statWizard')} · {t('statVehicles')}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={16} color="#269B68" /> English, தமிழ், हिंदी & Tanglish</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Shield size={16} color="#E87519" /> {healthInfo?.aiMode === 'live' ? t('aiLive') : t('aiDemo')}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ background: '#fff', fontSize: '0.78rem', whiteSpace: 'normal', textAlign: 'left' }}
                    onClick={() => sendCompanion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Interactive Large Chat Interface */}
            <div style={{ display: 'flex', flexDirection: 'column', height: 500, background: '#FFFFFF' }}>
              <div
                style={{
                  padding: '14px 18px',
                  background: '#171717',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 34, height: 34, borderRadius: 11, background: 'var(--orange)', display: 'grid', placeItems: 'center' }}>
                    <Bot size={18} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{t('companionTitle')}</div>
                    <div style={{ fontSize: '0.72rem', color: '#D6CFC7' }}>
                      {modeNotice || (healthInfo?.aiMode === 'live' ? 'Powered by Gemini AI' : t('aiDemo'))}
                    </div>
                  </div>
                </div>
                <span className="pill" style={{ background: 'rgba(38,155,104,0.22)', color: '#7BE0B2', borderColor: 'rgba(38,155,104,0.4)' }}>
                  <span className="pulse-dot" /> Online
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  background: 'var(--bg)',
                }}
              >
                {messages.map((m, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '84%',
                      padding: '12px 15px',
                      borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                      background: m.role === 'user' ? '#171717' : '#FFFFFF',
                      color: m.role === 'user' ? '#FFFFFF' : 'var(--text)',
                      border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                      boxShadow: 'var(--shadow-sm)',
                      fontSize: '0.91rem',
                      lineHeight: 1.55,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {m.text}
                  </motion.div>
                ))}
                {busy && (
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      padding: '10px 14px',
                      borderRadius: '18px 18px 18px 4px',
                      background: '#FFFFFF',
                      border: '1px solid var(--border)',
                      fontSize: '0.84rem',
                      color: 'var(--text-2)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span className="pulse-dot" style={{ background: 'var(--orange)', boxShadow: '0 0 0 4px rgba(242,139,36,0.2)' }} />
                    {t('companionTyping')}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendCompanion();
                }}
                style={{
                  display: 'flex',
                  gap: 10,
                  padding: 14,
                  background: '#FFFFFF',
                  borderTop: '1px solid var(--border)',
                }}
              >
                <input
                  className="input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('companionPlaceholder')}
                />
                <button type="submit" className="btn btn-orange" disabled={busy || !input.trim()}>
                  <Send size={16} /> {t('companionSend')}
                </button>
              </form>
            </div>
          </div>
        </div>
        <style>{`
          @media (max-width: 960px) {
            .companion-hero-grid { grid-template-columns: 1fr !important; }
          }
        `}</style>
      </motion.section>
    </div>
  );
}
