import React, { useEffect, useState } from 'react';
import { Sparkles, Check, X } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import api, { getApiError } from '../services/api';

export const SmartRouteSuggestionsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadSuggestions = async () => {
    try {
      const res = await api.get('/rides/suggestions');
      setData(res.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load smart route suggestions'));
    }
  };

  useEffect(() => {
    loadSuggestions();
  }, []);

  const handleAccept = async (requestId: string) => {
    setError('');
    setMsg('');
    try {
      const res = await api.post(`/rides/${requestId}/accept`);
      setMsg(`Added passenger to shared ride (${res.data.booking.bookingCode}).`);
      await loadSuggestions();
    } catch (err) {
      setError(getApiError(err, 'Failed to add passenger'));
    }
  };

  return (
    <DriverLayout title="Smart Route Suggestions">
      <div className="space-y-5">
        {msg && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm">
            {msg}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {!data?.activeSharedRide ? (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-12 text-center text-[#52606D]">
            <Sparkles className="w-10 h-10 text-[#80D8DE] mx-auto mb-3" />
            <div className="font-semibold text-[#1F2933]">No active ride for route matching</div>
            <div className="text-xs mt-1">
              Once you have an active ride with available seats, AI-assisted compatible passenger suggestions will appear here.
            </div>
          </div>
        ) : (data.suggestions || []).length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-10 text-center text-sm text-[#52606D]">
            No compatible additional passenger requests available right now.
          </div>
        ) : (
          <div className="grid gap-4">
            {data.suggestions.map((s: any) => (
              <div
                key={s.rideRequest.id}
                className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F8] text-[#0D5C63] text-[11px] font-bold">
                      {s.compatible ? 'COMPATIBLE ROUTE' : 'HIGH DETOUR'} · Match Score {Math.round(s.directionScore * 100)}%
                    </span>
                    <h3 className="text-lg font-bold text-[#1F2933] mt-2">{s.passengerName}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-[#0D5C63]">₹{s.estimatedFare}</div>
                    <div className="text-xs text-[#52606D]">Individual Shared Fare</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F2FBFC] border border-[#CCF0F2] text-sm text-[#0D5C63]">
                  {s.suggestionText}
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs bg-[#F4F7F8] p-3.5 rounded-xl">
                  <div>
                    <span className="text-[#52606D] block">Original Route</span>
                    <strong>{s.originalRouteDistanceKm} km</strong>
                  </div>
                  <div>
                    <span className="text-[#52606D] block">Additional Detour</span>
                    <strong>+{s.additionalDistanceKm} km (+{s.additionalDurationMin} min)</strong>
                  </div>
                  <div>
                    <span className="text-[#52606D] block">New Total Remaining</span>
                    <strong>{s.newTotalDistanceKm} km</strong>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => handleAccept(s.rideRequest.id)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold hover:bg-[#094348]"
                  >
                    <Check className="w-4 h-4" />
                    <span>Accept Suggested Passenger</span>
                  </button>
                  <button
                    onClick={() =>
                      setData((prev: any) => ({
                        ...prev,
                        suggestions: prev.suggestions.filter((x: any) => x.rideRequest.id !== s.rideRequest.id),
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CCF0F2] text-xs font-semibold text-[#52606D]"
                  >
                    <X className="w-4 h-4" />
                    <span>Dismiss</span>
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
