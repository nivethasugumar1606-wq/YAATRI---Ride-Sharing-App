import React, { useEffect, useState } from 'react';
import { DriverLayout } from '../components/DriverLayout';
import { useSocket } from '../context/SocketContext';
import api, { getApiError } from '../services/api';

const TABS = ['Incoming', 'Accepted', 'Active', 'Completed', 'Cancelled'] as const;

export const RideManagementPage: React.FC = () => {
  const { incomingRequests } = useSocket();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Accepted');
  const [bookings, setBookings] = useState<any[]>([]);
  const [error, setError] = useState('');

  const loadBookings = async () => {
    try {
      const res = await api.get('/rides/management');
      setBookings(res.data.bookings || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load rides'));
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const filtered = bookings.filter((b) => {
    if (tab === 'Accepted') return ['ACCEPTED', 'DRIVER_ARRIVING'].includes(b.status);
    if (tab === 'Active') return ['PASSENGER_PICKED_UP', 'OTP_VERIFIED', 'IN_PROGRESS'].includes(b.status);
    if (tab === 'Completed') return b.status === 'COMPLETED';
    if (tab === 'Cancelled') return ['CANCELLED', 'REJECTED'].includes(b.status);
    return false;
  });

  return (
    <DriverLayout title="Ride Management">
      <div className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                tab === t
                  ? 'bg-[#0D5C63] text-white border-[#0D5C63]'
                  : 'bg-white text-[#52606D] border-[#CCF0F2] hover:bg-[#F4F7F8]'
              }`}
            >
              {t} Rides
            </button>
          ))}
        </div>

        {tab === 'Incoming' ? (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 space-y-3">
            {incomingRequests.length === 0 ? (
              <p className="text-sm text-[#52606D]">No incoming requests right now.</p>
            ) : (
              incomingRequests.map((r) => (
                <div key={r.id} className="p-4 rounded-xl bg-[#F4F7F8] flex justify-between items-center text-sm">
                  <div>
                    <div className="font-bold">{r.passengerName}</div>
                    <div className="text-xs text-[#52606D]">
                      {r.pickupAddress} → {r.destinationAddress}
                    </div>
                  </div>
                  <div className="font-bold text-[#0D5C63]">₹{r.effectiveFare ?? r.estimatedFare}</div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#CCF0F2] p-8 text-center text-sm text-[#52606D]">
                No {tab.toLowerCase()} rides found.
              </div>
            ) : (
              filtered.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0D5C63]">{b.bookingCode}</span>
                      <span className="font-semibold text-[#1F2933]">{b.passenger?.user?.fullName}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F7F8] text-[#0D5C63]">
                        {b.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#52606D]">
                      {b.pickupAddress} → {b.destinationAddress}
                    </div>
                    <div className="text-xs text-[#52606D]">
                      {b.vehicleType} · {b.seatsBooked} seat(s) · {b.baseDistanceKm} km
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-[#1F2933]">₹{b.finalFare}</div>
                    <div className="text-[11px] text-[#52606D]">
                      {new Date(b.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
