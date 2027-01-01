import React, { useEffect, useState } from 'react';
import { Wallet, CheckCircle2 } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { StatCard } from '../components/StatCard';
import api from '../services/api';

export const EarningsPage: React.FC = () => {
  const [perf, setPerf] = useState<any>(null);

  useEffect(() => {
    api.get('/driver/performance').then((res) => setPerf(res.data));
  }, []);

  const summary = perf?.summary || {};
  const earningsList = perf?.earningsList || [];

  return (
    <DriverLayout title="Driver Earnings">
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <StatCard label="Total Net Earnings" value={summary.totalEarnings || 0} prefix="₹" icon={Wallet} />
          <StatCard label="Completed Paid Rides" value={summary.completedRides || 0} icon={CheckCircle2} />
        </div>

        <div className="bg-white rounded-2xl border border-[#CCF0F2] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#CCF0F2] font-bold text-[#1F2933]">
            Recent Ride Earnings Ledger
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F7F8] text-xs uppercase text-[#52606D]">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Earned At</th>
                  <th className="py-3 px-4">Gross Fare</th>
                  <th className="py-3 px-4">Net Earning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F7F8]">
                {earningsList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#52606D]">
                      No earnings recorded yet.
                    </td>
                  </tr>
                ) : (
                  earningsList.map((e: any) => (
                    <tr key={e.id}>
                      <td className="py-3 px-4 font-semibold text-[#0D5C63]">{e.booking?.bookingCode}</td>
                      <td className="py-3 px-4 text-xs text-[#52606D]">
                        {new Date(e.earnedAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">₹{e.amount}</td>
                      <td className="py-3 px-4 font-bold text-[#0D5C63]">₹{e.netEarning}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DriverLayout>
  );
};
