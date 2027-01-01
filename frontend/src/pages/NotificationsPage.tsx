import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';

const CATEGORIES = [
  'ALL',
  'NEW_REQUEST',
  'BOOKING_ACCEPTED',
  'PASSENGER_CANCELLED',
  'OTP_VERIFICATION',
  'RIDE_COMPLETED',
  'DOCUMENT_VERIFICATION',
  'MEMBERSHIP_STATUS',
];

export const NotificationsPage: React.FC = () => {
  const { refreshNotifications } = useSocket();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [category, setCategory] = useState('ALL');

  const load = async () => {
    const res = await api.get('/notifications', { params: { category } });
    setNotifications(res.data.notifications || []);
    await refreshNotifications();
  };

  useEffect(() => {
    load();
  }, [category]);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    await load();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    await load();
  };

  const clearRead = async () => {
    await api.delete('/notifications/clear-read');
    await load();
  };

  return (
    <DriverLayout title="Notification Center">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-[#CCF0F2] bg-white text-sm font-medium"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c.replace(/_/g, ' ')}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <button
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#CCF0F2] text-xs font-semibold text-[#0D5C63] hover:bg-[#F4F7F8]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
            <button
              onClick={clearRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#CCF0F2] text-xs font-semibold text-[#52606D] hover:bg-[#F4F7F8]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Read</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#CCF0F2] p-12 text-center text-[#52606D]">
              <Bell className="w-8 h-8 text-[#80D8DE] mx-auto mb-2" />
              <div className="text-sm font-medium">No notifications found</div>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.isRead && markRead(n.id)}
                className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
                  n.isRead
                    ? 'bg-white border-[#CCF0F2] opacity-80'
                    : 'bg-[#F2FBFC] border-[#80D8DE] shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#0D5C63]" />}
                      <span className="font-bold text-sm text-[#1F2933]">{n.title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#CCF0F2] text-[#52606D]">
                        {n.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#52606D] mt-1">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-[#52606D] shrink-0">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DriverLayout>
  );
};
