import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, XCircle, Ban, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const AdminVerificationPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [drivers, setDrivers] = useState<any[]>([]);
  const [rides, setRides] = useState<any[]>([]);
  const [rejectReason, setRejectReason] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    try {
      const [dRes, rRes] = await Promise.all([api.get('/admin/drivers'), api.get('/admin/rides')]);
      setDrivers(dRes.data.drivers || []);
      setRides(rRes.data.rides || []);
    } catch (err) {
      setError(getApiError(err, 'Admin authorization required'));
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') loadAll();
  }, [user]);

  const handleApprove = async (driverId: string) => {
    setMsg('');
    setError('');
    try {
      await api.post(`/admin/drivers/${driverId}/approve`, { notes: 'Verified by Admin Portal' });
      setMsg('Driver approved and Membership Card activated.');
      await loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to approve'));
    }
  };

  const handleRejectDoc = async (docId: string) => {
    if (!rejectReason.trim()) {
      setError('Enter a rejection reason in the box below before rejecting.');
      return;
    }
    try {
      await api.post(`/admin/documents/${docId}/reject`, { reason: rejectReason });
      setMsg('Document rejected with reason.');
      setRejectReason('');
      await loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to reject document'));
    }
  };

  const handleToggleSuspend = async (driverId: string, current: string) => {
    const next = current === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    await api.patch(`/admin/drivers/${driverId}/status`, { accountStatus: next });
    await loadAll();
  };

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#E6F7F8] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-[#CCF0F2] p-8 max-w-md w-full text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#0D5C63] mx-auto" />
          <h1 className="text-xl font-bold text-[#1F2933]">Admin Verification Portal</h1>
          <p className="text-sm text-[#52606D]">
            Please sign in with an authorized Admin account to review driver documents and manage verifications.
          </p>
          <Link
            to="/login"
            className="inline-block px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white text-sm font-semibold"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E6F7F8] text-[#1F2933]">
      <header className="bg-white border-b border-[#CCF0F2] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0D5C63] text-white flex items-center justify-center font-bold text-sm">
            RC
          </div>
          <div>
            <div className="font-bold text-[#0D5C63]">Ride Circle Admin Verification</div>
            <div className="text-[11px] text-[#52606D]">Restricted Identity & Compliance Portal</div>
          </div>
        </div>
        <button
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#CCF0F2] text-xs font-semibold"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {msg && <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm">{msg}</div>}
        {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-4 flex items-center gap-3">
          <input
            type="text"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Optional rejection reason (required when rejecting a document)..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
          />
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-bold">Driver Registrations ({drivers.length})</h2>
          {drivers.map((d) => (
            <div key={d.id} className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-base">
                    {d.user?.fullName} <span className="text-xs text-[#0D5C63]">({d.uniqueDriverId})</span>
                  </div>
                  <div className="text-xs text-[#52606D]">
                    {d.user?.email} · {d.user?.phone} · {d.vehicle?.vehicleType} ({d.vehicle?.registrationNumber})
                  </div>
                  <div className="text-xs text-[#52606D] mt-1">
                    Status: <strong>{d.verificationStatus}</strong> · Account: <strong>{d.accountStatus}</strong> ·
                    Membership: <strong>{d.membershipCard?.membershipStatus || 'PENDING'}</strong> ·
                    Online: <strong>{d.isOnline ? 'YES' : 'NO'}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(d.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve & Activate</span>
                  </button>
                  <button
                    onClick={() => handleToggleSuspend(d.id, d.accountStatus)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#CCF0F2] text-xs font-semibold text-[#52606D]"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{d.accountStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}</span>
                  </button>
                </div>
              </div>

              {d.documents?.length > 0 && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {d.documents.map((doc: any) => (
                    <div key={doc.id} className="p-3 rounded-xl bg-[#F4F7F8] border border-[#CCF0F2] text-xs space-y-1.5">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{doc.docType}</span>
                        <span className="text-[#0D5C63]">{doc.verificationStatus}</span>
                      </div>
                      <div className="text-[#52606D]">Masked Ref: {doc.maskedDocNumber}</div>
                      <div className="text-[#52606D]">Provider: {doc.providerCheckStatus}</div>
                      <button
                        onClick={() => handleRejectDoc(doc.id)}
                        className="inline-flex items-center gap-1 text-red-700 font-semibold hover:underline"
                      >
                        <XCircle className="w-3 h-3" /> Reject Document
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-3">Recent Platform Rides ({rides.length})</h2>
          <div className="overflow-x-auto text-sm">
            <table className="w-full text-left">
              <thead className="border-b border-[#CCF0F2] text-xs text-[#52606D] uppercase">
                <tr>
                  <th className="py-2 pr-4">Booking</th>
                  <th className="py-2 pr-4">Driver</th>
                  <th className="py-2 pr-4">Passenger</th>
                  <th className="py-2 pr-4">Fare</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F7F8]">
                {rides.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-4 font-semibold text-[#0D5C63]">{r.bookingCode}</td>
                    <td className="py-2 pr-4">{r.driver?.user?.fullName}</td>
                    <td className="py-2 pr-4">{r.passengerName}</td>
                    <td className="py-2 pr-4">₹{r.fare}</td>
                    <td className="py-2">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};
