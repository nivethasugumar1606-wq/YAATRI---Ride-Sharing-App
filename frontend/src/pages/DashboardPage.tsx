import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  ArrowRight,
  MapPin,
  Car,
  Users,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { StatCard } from '../components/StatCard';
import { LiveMap, MapStop } from '../components/LiveMap';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const DashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { incomingRequests, refreshIncoming, dismissRequestLocal, driverLocation } = useSocket();
  const [data, setData] = useState<any>(null);
  const [actionMsg, setActionMsg] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [otpModalBooking, setOtpModalBooking] = useState<any>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/driver/dashboard');
      setData(res.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load dashboard'));
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, user?.driverProfile?.completedRides]);

  const handleAccept = async (requestId: string) => {
    setError('');
    setActionMsg('');
    setBusyId(requestId);
    try {
      const res = await api.post(`/rides/${requestId}/accept`);
      setActionMsg(`Booking ${res.data.booking.bookingCode} accepted! Confirmation & OTP sent to passenger.`);
      dismissRequestLocal(requestId);
      await Promise.all([loadDashboard(), refreshIncoming(), refreshUser()]);
    } catch (err) {
      setError(getApiError(err, 'Could not accept booking'));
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

  const handleBookingStatus = async (bookingId: string, status: string) => {
    setError('');
    setActionMsg('');
    try {
      await api.patch(`/rides/booking/${bookingId}/status`, { status });
      setActionMsg(`Updated passenger status to ${status}`);
      await Promise.all([loadDashboard(), refreshUser()]);
    } catch (err) {
      setError(getApiError(err, 'Failed to update status'));
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');
    try {
      await api.post(`/rides/booking/${otpModalBooking.id}/verify-otp`, { otp: otpInput });
      setActionMsg(`Passenger ${otpModalBooking.passenger?.user?.fullName} verified via OTP!`);
      setOtpModalBooking(null);
      setOtpInput('');
      await loadDashboard();
    } catch (err) {
      setOtpError(getApiError(err, 'OTP verification failed'));
    }
  };

  const activeBookings: MapStop[] = (data?.activeSharedRide?.bookings || []).map((b: any) => ({
    id: b.id,
    passengerName: b.passenger?.user?.fullName || 'Passenger',
    pickupLat: b.pickupLat,
    pickupLng: b.pickupLng,
    pickupAddress: b.pickupAddress,
    destinationLat: b.destinationLat,
    destinationLng: b.destinationLng,
    destinationAddress: b.destinationAddress,
    status: b.status,
  }));

  return (
    <DriverLayout title="Driver Dashboard">
      <div className="space-y-6">
        {user?.driverProfile?.accountStatus !== 'ACTIVE' && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-amber-900">
              <strong>Account Verification {user?.driverProfile?.verificationStatus}:</strong> Complete document
              verification to go Online and accept passenger bookings.
            </div>
            <Link
              to="/verification-status"
              className="px-4 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold shrink-0"
            >
              Check Verification
            </Link>
          </div>
        )}

        {actionMsg && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm font-medium">
            {actionMsg}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {/* Today's Rides Statistics Card */}
        <div className="max-w-xs">
          <StatCard
            label="Today's Rides"
            value={data?.stats?.todaysRides ?? 0}
            icon={Car}
            sublabel="Completed rides today"
          />
        </div>

        {/* Incoming Requests + Live Map Preview */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Incoming Booking Notification Area */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#0D5C63]" />
                <h2 className="text-base font-bold text-[#1F2933]">Incoming Booking Requests</h2>
              </div>
              <Link to="/incoming-requests" className="text-xs font-semibold text-[#0D5C63] hover:underline">
                View All
              </Link>
            </div>

            {incomingRequests.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 text-[#52606D] text-sm">
                <MapPin className="w-8 h-8 text-[#80D8DE] mb-2" />
                <p className="font-medium text-[#1F2933]">No pending ride requests</p>
                <p className="text-xs mt-1">
                  {user?.driverProfile?.isOnline
                    ? 'You are Online. New passenger bookings will appear here in real time.'
                    : 'Switch Online in the top bar to receive real-time passenger bookings.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto max-h-[380px]">
                {incomingRequests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl border-2 border-[#80D8DE] bg-[#F2FBFC] space-y-3 animate-incoming-pulse"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-[#1F2933]">{req.passengerName}</div>
                        <div className="text-[11px] text-[#52606D]">
                          {req.vehicleType} · {req.seatsRequired} seat(s) · {req.estimatedDistanceKm} km
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-[#0D5C63]">
                          ₹{req.effectiveFare ?? req.estimatedFare}
                        </div>
                        <div className="text-[11px] text-[#52606D]">{req.pickupDistanceKm} km away</div>
                      </div>
                    </div>

                    <div className="text-xs space-y-1 text-[#1F2933]">
                      <div>
                        <span className="text-[#52606D]">Pickup:</span> {req.pickupAddress}{' '}
                        <span className="text-[10px] text-[#52606D]">
                          ({req.pickupLat.toFixed(4)}, {req.pickupLng.toFixed(4)})
                        </span>
                      </div>
                      <div>
                        <span className="text-[#52606D]">Drop:</span> {req.destinationAddress}{' '}
                        <span className="text-[10px] text-[#52606D]">
                          ({req.destinationLat.toFixed(4)}, {req.destinationLng.toFixed(4)})
                        </span>
                      </div>
                    </div>

                    {req.sharedSuggestion && (
                      <div className="p-2.5 rounded-xl bg-white border border-[#CCF0F2] text-[11px] text-[#0D5C63]">
                        {req.sharedSuggestion.suggestionText}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        disabled={busyId === req.id}
                        onClick={() => handleAccept(req.id)}
                        className="py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold hover:bg-[#094348]"
                      >
                        {busyId === req.id ? 'Processing...' : 'ACCEPT RIDE'}
                      </button>
                      <button
                        disabled={busyId === req.id}
                        onClick={() => handleReject(req.id)}
                        className="py-2 rounded-xl bg-white border border-[#CCF0F2] text-[#52606D] text-xs font-semibold hover:bg-[#F4F7F8]"
                      >
                        REJECT RIDE
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Map Preview */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#1F2933]">Live Map Preview</h2>
                <p className="text-xs text-[#52606D]">
                  {activeBookings.length > 0
                    ? `${activeBookings.length} active passenger stop(s) on route`
                    : 'Current driver position'}
                </p>
              </div>
              <Link
                to="/live-map"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D5C63] hover:underline"
              >
                <span>Open Full Map</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <LiveMap driverLocation={driverLocation} stops={activeBookings} heightClass="h-[340px]" />
          </div>
        </div>

        {/* Active Shared Ride Section */}
        {data?.activeSharedRide && (
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0D5C63]" />
                <h2 className="text-base font-bold text-[#1F2933]">Active Shared Ride</h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="px-3 py-1 rounded-full bg-[#E6F7F8] text-[#0D5C63]">
                  Available Seats: {data.activeSharedRide.availableSeats} / {data.activeSharedRide.totalCapacity}
                </span>
                <span className="text-[#52606D]">
                  Remaining: {data.activeSharedRide.remainingDistanceKm} km
                </span>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {(data.activeSharedRide.bookings || []).map((b: any, idx: number) => (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl border border-[#CCF0F2] bg-[#F4F7F8] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#0D5C63]">
                        Passenger {idx + 1} · {b.bookingCode}
                      </span>
                      <div className="font-bold text-sm text-[#1F2933]">
                        {b.passenger?.user?.fullName || 'Passenger'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-base text-[#0D5C63]">₹{b.finalFare}</div>
                      <div className="text-[11px] text-[#52606D]">{b.baseDistanceKm} km</div>
                    </div>
                  </div>

                  <div className="text-xs text-[#52606D] space-y-0.5">
                    <div>
                      <strong>Pickup:</strong> {b.pickupAddress}
                    </div>
                    <div>
                      <strong>Destination:</strong> {b.destinationAddress}
                    </div>
                    <div>
                      <strong>Status:</strong>{' '}
                      <span className="text-[#0D5C63] font-semibold">{b.status}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {b.status === 'ACCEPTED' && (
                      <button
                        onClick={() => handleBookingStatus(b.id, 'DRIVER_ARRIVING')}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-xs font-semibold"
                      >
                        Driver Arriving
                      </button>
                    )}
                    {['ACCEPTED', 'DRIVER_ARRIVING'].includes(b.status) && (
                      <button
                        onClick={() => handleBookingStatus(b.id, 'PASSENGER_PICKED_UP')}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#CCF0F2] text-[#0D5C63] text-xs font-semibold"
                      >
                        Picked Up
                      </button>
                    )}
                    {b.status === 'PASSENGER_PICKED_UP' && (
                      <button
                        onClick={() => {
                          setOtpModalBooking(b);
                          setOtpError('');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                      >
                        <KeyRound className="w-3 h-3" /> Verify OTP
                      </button>
                    )}
                    {b.status === 'OTP_VERIFIED' && (
                      <button
                        onClick={() => handleBookingStatus(b.id, 'IN_PROGRESS')}
                        className="px-3 py-1.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                      >
                        Start Ride
                      </button>
                    )}
                    {b.status === 'IN_PROGRESS' && (
                      <button
                        onClick={() => handleBookingStatus(b.id, 'COMPLETED')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Complete Ride
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Ride Activity */}
        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#1F2933]">Recent Ride Activity</h2>
            <Link to="/ride-history" className="text-xs font-semibold text-[#0D5C63] hover:underline">
              Full Ride History
            </Link>
          </div>
          {(data?.recentHistory || []).length === 0 ? (
            <p className="text-sm text-[#52606D] py-4">No completed rides yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CCF0F2] text-xs text-[#52606D] uppercase">
                    <th className="py-2.5 pr-4">Booking ID</th>
                    <th className="py-2.5 pr-4">Passenger</th>
                    <th className="py-2.5 pr-4">Route</th>
                    <th className="py-2.5 pr-4">Distance</th>
                    <th className="py-2.5 pr-4">Fare</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F7F8]">
                  {data.recentHistory.map((r: any) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-semibold text-[#0D5C63]">{r.bookingCode}</td>
                      <td className="py-3 pr-4">{r.passengerName}</td>
                      <td className="py-3 pr-4 text-xs text-[#52606D]">
                        {r.pickupAddress} → {r.destinationAddress}
                      </td>
                      <td className="py-3 pr-4">{r.distanceKm} km</td>
                      <td className="py-3 pr-4 font-semibold">₹{r.fare}</td>
                      <td className="py-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F7F8] text-[#0D5C63]">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* OTP Modal */}
        {otpModalBooking && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <form
              onSubmit={handleVerifyOtp}
              className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 border border-[#CCF0F2]"
            >
              <h3 className="text-lg font-bold text-[#1F2933]">Verify Passenger OTP</h3>
              <p className="text-xs text-[#52606D]">
                Enter 6-digit OTP for <strong>{otpModalBooking.passenger?.user?.fullName}</strong> (
                {otpModalBooking.bookingCode}).
              </p>
              {otpError && <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">{otpError}</div>}
              <input
                type="text"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="6-digit OTP"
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
                <button type="submit" className="py-2.5 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold">
                  Verify
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
