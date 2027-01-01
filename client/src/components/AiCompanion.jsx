import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, Bot } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';

export default function AiCompanion() {
  const { rideState, healthInfo } = useRide();
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [modeNotice, setModeNotice] = useState('');
  const [messages, setMessages] = useState([]);
  const endRef = useRef(null);

  useEffect(() => {
    setMessages([{ role: 'assistant', text: t('companionGreeting') }]);
  }, [language, t]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function sendMessage(textToSend) {
    const msg = String(textToSend ?? input).trim();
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

  const quickPrompts = [t('qp1'), t('qp2'), t('qp3'), t('qp4')];

  return (
    <>
      {open && (
        <div className="ai-panel" role="dialog" aria-label={t('companionTitle')}>
          <div style={{ padding: '14px 16px', background: '#171717', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--orange)', display: 'grid', placeItems: 'center' }}>
                <Bot size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{t('companionTitle')}</div>
                <div style={{ fontSize: '0.7rem', color: '#D6CFC7' }}>
                  {healthInfo?.aiMode === 'live' ? t('aiLive') : t('aiDemo')}
                </div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }} aria-label="Close"><X size={18} /></button>
          </div>

          {modeNotice && (
            <div style={{ background: 'var(--peach-soft)', color: 'var(--orange-deep)', fontSize: '0.72rem', padding: '5px 12px', borderBottom: '1px solid var(--border)', fontWeight: 600 }}>
              {modeNotice}
            </div>
          )}

          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg)' }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: m.role === 'user' ? '#171717' : '#FFFFFF',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--text)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                  fontSize: '0.85rem',
                  lineHeight: 1.48,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {m.text}
              </div>
            ))}
            {busy && <div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{t('companionTyping')}</div>}
            <div ref={endRef} />
          </div>

          <div style={{ padding: '8px 10px', borderTop: '1px solid var(--border)', display: 'flex', gap: 6, overflowX: 'auto', background: '#fff' }}>
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                className="btn btn-peach btn-sm"
                style={{ padding: '4px 9px', fontSize: '0.72rem', flexShrink: 0 }}
                onClick={() => sendMessage(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid var(--border)', background: '#fff' }}
          >
            <input
              className="input"
              style={{ padding: '9px 12px', fontSize: '0.86rem' }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('companionPlaceholder')}
            />
            <button type="submit" className="btn btn-orange btn-sm" disabled={busy || !input.trim()} aria-label={t('companionSend')}>
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button className="ai-fab" onClick={() => setOpen((v) => !v)} aria-label={t('companionTitle')}>
        <Sparkles size={18} color="#F28B24" />
        <span className="hide-mobile">{t('companionTitle')}</span>
      </button>
    </>
  );
}
