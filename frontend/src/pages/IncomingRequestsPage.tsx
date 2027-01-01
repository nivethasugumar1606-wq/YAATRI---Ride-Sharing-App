import React, { useState } from 'react';
import { BellRing, MapPin, Users, Clock, RefreshCw } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const IncomingRequestsPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const { incomingRequests, refreshIncoming, dismissRequestLocal } = useSocket();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleAccept = async (requestId: string) => {
    setError('');
    setMessage('');
    setBusyId(requestId);
    try {
      const res = await api.post(`/rides/${requestId}/accept`);
      setMessage(`Accepted! Booking ID: ${res.data.booking.bookingCode}. Email & OTP sent to passenger.`);
      dismissRequestLocal(requestId);
      await Promise.all([refreshIncoming(), refreshUser()]);
    } catch (err) {
      setError(getApiError(err, 'Failed to accept ride'));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (requestId: string) => {
    setBusyId(requestId);
    try {
      await api.post(`/rides/${requestId}/reject`);
      dismissRequestLocal(requestId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DriverLayout title="Incoming Booking Requests">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-[#52606D]">
            Real-time passenger requests matching your vehicle type and available seats.
          </p>
          <button
            onClick={refreshIncoming}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#CCF0F2] text-xs font-semibold text-[#0D5C63] hover:bg-[#F4F7F8]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {message && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {incomingRequests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-12 text-center text-[#52606D]">
            <BellRing className="w-10 h-10 text-[#80D8DE] mx-auto mb-3" />
            <div className="font-semibold text-[#1F2933]">No incoming requests right now</div>
            <div className="text-xs mt-1">Ensure your status is Online to receive real-time bookings.</div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-2xl border-2 border-[#80D8DE] p-6 shadow-sm space-y-4 animate-incoming-pulse"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F8] text-[#0D5C63] text-[11px] font-bold">
                      {req.vehicleType} REQUEST
                    </span>
                    <h3 className="text-lg font-bold text-[#1F2933] mt-2">{req.passengerName}</h3>
                    <div className="text-xs text-[#52606D] flex items-center gap-3 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> {req.seatsRequired} passenger(s)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {new Date(req.requestedPickupTime).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#0D5C63]">
                      ₹{req.effectiveFare ?? req.estimatedFare}
                    </div>
                    <div className="text-xs text-[#52606D]">Est. Trip: {req.estimatedDistanceKm} km</div>
                    <div className="text-xs text-[#52606D]">Pickup Dist: {req.pickupDistanceKm} km</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F4F7F8] space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#0D5C63] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[#52606D]">Pickup:</span>{' '}
                      <strong className="text-[#1F2933]">{req.pickupAddress}</strong>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#1F2933] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[#52606D]">Destination:</span>{' '}
                      <strong className="text-[#1F2933]">{req.destinationAddress}</strong>
                    </div>
                  </div>
                </div>

                {req.sharedSuggestion && (
                  <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#CCF0F2] text-xs space-y-1 text-[#0D5C63]">
                    <div className="font-bold">Shared Ride Fare & Detour Breakdown</div>
                    <div>{req.sharedSuggestion.suggestionText}</div>
                    <div>
                      Additional Distance: <strong>{req.sharedSuggestion.additionalDistanceKm} km</strong> ·
                      Individual Share: <strong>₹{req.sharedSuggestion.estimatedFare}</strong>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    disabled={busyId === req.id}
                    onClick={() => handleAccept(req.id)}
                    className="py-2.5 rounded-xl bg-[#0D5C63] text-white text-xs font-bold hover:bg-[#094348] transition-colors"
                  >
                    {busyId === req.id ? 'Accepting...' : 'ACCEPT RIDE'}
                  </button>
                  <button
                    disabled={busyId === req.id}
                    onClick={() => handleReject(req.id)}
                    className="py-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[#52606D] text-xs font-bold hover:bg-[#F4F7F8]"
                  >
                    REJECT RIDE
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
