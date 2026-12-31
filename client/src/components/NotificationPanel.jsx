import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function NotificationPanel({ onClose, onUnreadChange }) {
  const { user, openAuthModal } = useAuth();
  const { socket } = useSocket();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiRequest('/user/notifications')
      .then((d) => {
        setItems(d.notifications || []);
        onUnreadChange?.((d.notifications || []).filter((n) => !n.is_read).length);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, onUnreadChange]);

  useEffect(() => {
    if (!socket) return;
    const handler = (notif) => {
      setItems((prev) => {
        const next = [notif, ...prev];
        onUnreadChange?.(next.filter((n) => !n.is_read).length);
        return next;
      });
    };
    socket.on('notification:new', handler);
    return () => socket.off('notification:new', handler);
  }, [socket, onUnreadChange]);

  async function markAllRead() {
    if (!user) return;
    const d = await apiRequest('/user/notifications/read', { method: 'POST', body: { id: 'all' } });
    setItems(d.notifications || []);
    onUnreadChange?.(0);
  }

  return (
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: 48,
        width: 'min(360px, 90vw)',
        background: '#FFFFFF',
        border: '1px solid var(--border)',
        borderRadius: 20,
        boxShadow: '0 20px 50px rgba(0,0,0,0.16)',
        zIndex: 100,
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.92rem' }}><Bell size={15} /> Notifications</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          {user && items.length > 0 && (
            <button onClick={markAllRead} className="btn btn-outline btn-sm" style={{ padding: '4px 8px', fontSize: '0.72rem' }}>
              <CheckCheck size={13} /> Mark all
            </button>
          )}
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
        </div>
      </div>

      <div style={{ maxHeight: 340, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!user ? (
          <div style={{ padding: 16, textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-2)' }}>
            Sign in to view live ride, safety, co-rider, and weather notifications.
            <button className="btn btn-primary btn-sm btn-full" style={{ marginTop: 10 }} onClick={() => { onClose(); openAuthModal('login'); }}>
              Login
            </button>
          </div>
        ) : loading ? (
          <div style={{ padding: 18, textAlign: 'center', color: 'var(--text-2)', fontSize: '0.85rem' }}>Loading notifications...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: 18, textAlign: 'center', color: 'var(--text-2)', fontSize: '0.85rem' }}>You are all caught up!</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: n.is_read ? 'var(--bg)' : 'var(--peach-soft)',
                border: `1px solid ${n.is_read ? 'var(--border)' : '#F6CFA9'}`,
                fontSize: '0.82rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <strong>{n.title}</strong>
                {!n.is_read && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--orange)', marginTop: 5, flexShrink: 0 }} />}
              </div>
              <p style={{ color: 'var(--text-2)', marginTop: 3 }}>{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
