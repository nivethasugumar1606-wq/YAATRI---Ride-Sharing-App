import React, { useEffect, useState, useCallback } from 'react';
import { Users, ShieldCheck, KeyRound, CheckCircle2 } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const ActiveSharedRidesPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const [activeRide, setActiveRide] = useState<any>(null);
  const [otpModalBooking, setOtpModalBooking] = useState<any>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadActiveRide = useCallback(async () => {
    try {
      const res = await api.get('/rides/management');
      setActiveRide(res.data.activeSharedRide);
    } catch (err) {
      setError(getApiError(err, 'Failed to load active shared ride'));
    }
  }, []);

  useEffect(() => {
    loadActiveRide();
  }, [loadActiveRide]);

  const handleStatusUpdate = async (bookingId: string, status: string) => {
    setError('');
    setMessage('');
    try {
      await api.patch(`/rides/booking/${bookingId}/status`, { status });
      setMessage(`Updated passenger status to ${status}`);
      await Promise.all([loadActiveRide(), refreshUser()]);
    } catch (err) {
      setError(getApiError(err, 'Failed to update status'));
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');
    try {
      await api.post(`/rides/booking/${otpModalBooking.id}/verify-otp`, { otp: otpInput });
      setMessage(`Passenger ${otpModalBooking.passenger?.user?.fullName} verified via OTP!`);
      setOtpModalBooking(null);
      setOtpInput('');
      await loadActiveRide();
    } catch (err) {
      setOtpError(getApiError(err, 'OTP verification failed'));
    }
  };

  return (
    <DriverLayout title="Active Shared Rides">
      <div className="space-y-6">
        {message && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {!activeRide ? (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-12 text-center text-[#52606D]">
            <Users className="w-10 h-10 text-[#80D8DE] mx-auto mb-3" />
            <div className="font-semibold text-[#1F2933]">No active shared journey</div>
            <div className="text-xs mt-1">Accept an incoming passenger request to start a ride.</div>
          </div>
        ) : (
          <>
            {/* Seat Capacity Summary */}
            <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm grid sm:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-[#52606D]">Total Capacity</div>
                <div className="text-xl font-bold text-[#1F2933]">{activeRide.totalCapacity} Seats</div>
              </div>
              <div>
                <div className="text-xs text-[#52606D]">Occupied Seats</div>
                <div className="text-xl font-bold text-[#0D5C63]">{activeRide.occupiedSeats} Seats</div>
              </div>
              <div>
                <div className="text-xs text-[#52606D]">Available Seats</div>
                <div className="text-xl font-bold text-[#0D5C63]">{activeRide.availableSeats} Seats</div>
              </div>
              <div>
                <div className="text-xs text-[#52606D]">Remaining Route</div>
                <div className="text-xl font-bold text-[#1F2933]">
                  {activeRide.remainingDistanceKm} km ({activeRide.estimatedDurationMin} min)
                </div>
              </div>
            </div>

            {/* Active Passengers List */}
            <div className="space-y-4">
              {(activeRide.bookings || []).map((b: any) => {
                const isVerified = b.otpVerification?.isVerified;
                return (
                  <div
                    key={b.id}
                    className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-bold text-[#1F2933] text-base">
                          {b.passenger?.user?.fullName || 'Passenger'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F7F8] text-[#0D5C63]">
                          {b.bookingCode}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F7F8] text-[#1F2933]">
                          {b.status}
                        </span>
                        {isVerified && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0D5C63] text-white">
                            <ShieldCheck className="w-3 h-3" /> Passenger Verified
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#52606D] space-y-0.5">
                        <div>
                          <strong>Pickup (#{b.pickupOrder}):</strong> {b.pickupAddress}
                        </div>
                        <div>
                          <strong>Dropoff (#{b.dropoffOrder}):</strong> {b.destinationAddress}
                        </div>
                        <div>
                          Seats Occupied: <strong>{b.seatsBooked}</strong> · Individual Fare:{' '}
                          <strong className="text-[#0D5C63]">₹{b.finalFare}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {b.status === 'ACCEPTED' && (
                        <button
                          onClick={() => handleStatusUpdate(b.id, 'DRIVER_ARRIVING')}
                          className="px-3.5 py-2 rounded-xl bg-[#E6F7F8] text-[#0D5C63] text-xs font-semibold"
                        >
                          Mark Arriving
                        </button>
                      )}
                      {['ACCEPTED', 'DRIVER_ARRIVING'].includes(b.status) && (
                        <button
                          onClick={() => handleStatusUpdate(b.id, 'PASSENGER_PICKED_UP')}
                          className="px-3.5 py-2 rounded-xl bg-[#E6F7F8] text-[#0D5C63] text-xs font-semibold"
                        >
                          Picked Up
                        </button>
                      )}
                      {!isVerified && (
                        <button
                          onClick={() => {
                            setOtpModalBooking(b);
                            setOtpError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Verify Passenger OTP</span>
                        </button>
                      )}
                      {isVerified && b.status !== 'IN_PROGRESS' && (
                        <button
                          onClick={() => handleStatusUpdate(b.id, 'IN_PROGRESS')}
                          className="px-3.5 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                        >
                          Start Ride
                        </button>
                      )}
                      {isVerified && b.status === 'IN_PROGRESS' && (
                        <button
                          onClick={() => handleStatusUpdate(b.id, 'COMPLETED')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete & Drop Off</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* OTP Modal */}
        {otpModalBooking && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <form
              onSubmit={handleVerifyOtp}
              className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 border border-[#CCF0F2] animate-subtle-in"
            >
              <h3 className="text-lg font-bold text-[#1F2933]">Verify Passenger OTP</h3>
              <p className="text-xs text-[#52606D]">
                Ask <strong>{otpModalBooking.passenger?.user?.fullName}</strong> ({otpModalBooking.bookingCode}) for
                their 6-digit ride OTP.
              </p>
              {otpError && (
                <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">{otpError}</div>
              )}
              <input
                type="text"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="w-full px-4 py-3 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-center text-lg font-bold tracking-widest"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOtpModalBooking(null)}
                  className="py-2.5 rounded-xl border border-[#CCF0F2] text-xs font-semibold text-[#52606D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                >
                  Verify OTP
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
