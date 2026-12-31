import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, Bot } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useRide } from '../context/RideContext';

const QUICK_PROMPTS = [
  'Which vehicle is best for my group?',
  'How can I reduce my travel cost?',
  'What is the best time to travel?',
  'How can I improve my travel safety?',
];

export default function AiCompanion() {
  const { rideState, healthInfo } = useRide();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [modeNotice, setModeNotice] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am Yaatri Smart Companion. Ask me which vehicle fits your group, how to cut fares with co-riders, scheduling tips, or safety best practices.',
    },
  ]);
  const endRef = useRef(null);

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
          },
        },
      });
      setModeNotice(data.notice || '');
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Sorry, I could not reach the assistant: ${err.message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && (
        <div className="ai-panel" role="dialog" aria-label="Yaatri Smart Companion">
          <div style={{ padding: '14px 16px', background: '#171717', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--orange)', display: 'grid', placeItems: 'center' }}>
                <Bot size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Yaatri Smart Companion</div>
                <div style={{ fontSize: '0.7rem', color: '#D6CFC7' }}>
                  {healthInfo?.aiMode === 'live' ? 'Gemini Live API' : 'Demo AI Mode (Add GEMINI_API_KEY)'}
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
                }}
              >
                {m.text}
              </div>
            ))}
            {busy && <div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Thinking...</div>}
            <div ref={endRef} />
          </div>

          <div style={{ padding: '8px 10px', borderTop: '1px solid var(--border)', display: 'flex', gap: 6, overflowX: 'auto', background: '#fff' }}>
            {QUICK_PROMPTS.map((q) => (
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
              placeholder="Ask Yaatri Smart Companion..."
            />
            <button type="submit" className="btn btn-orange btn-sm" disabled={busy || !input.trim()} aria-label="Send">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button className="ai-fab" onClick={() => setOpen((v) => !v)} aria-label="Open Yaatri Smart Companion">
        <Sparkles size={18} color="#F28B24" />
        <span className="hide-mobile">Smart Companion</span>
      </button>
    </>
  );
}
