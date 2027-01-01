import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { DriverLayout } from '../components/DriverLayout';
import { StatCard } from '../components/StatCard';
import { CheckCircle2, XCircle, Route, Star } from 'lucide-react';
import api from '../services/api';

export const DriverPerformancePage: React.FC = () => {
  const [perf, setPerf] = useState<any>(null);

  useEffect(() => {
    api.get('/driver/performance').then((res) => setPerf(res.data));
  }, []);

  const summary = perf?.summary || {};
  const series = perf?.dailySeries || [];

  return (
    <DriverLayout title="Driver Performance">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Completed Rides" value={summary.completedRides || 0} icon={CheckCircle2} />
          <StatCard label="Cancelled Rides" value={summary.cancelledRides || 0} icon={XCircle} />
          <StatCard label="Distance Travelled" value={summary.totalDistanceKm || 0} suffix=" km" icon={Route} />
          <StatCard label="Average Rating" value={summary.averageRating || 5.0} suffix=" ★" icon={Star} />
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Completed vs Cancelled Chart */}
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm">
            <h3 className="text-base font-bold text-[#1F2933] mb-4">Daily Completed vs Cancelled Rides</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6F7F8" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="completed" name="Completed" fill="#0D5C63" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="cancelled" name="Cancelled" fill="#99E0E4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Earnings Overview Chart */}
          <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm">
            <h3 className="text-base font-bold text-[#1F2933] mb-4">7-Day Earnings Overview (₹)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6F7F8" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="earnings"
                    name="Earnings (₹)"
                    stroke="#0D5C63"
                    fill="#CCF0F2"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Period Summary */}
        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm grid sm:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-[#52606D] block">Today's Completed Rides</span>
            <strong className="text-xl text-[#0D5C63]">{summary.todaysRides || 0}</strong>
          </div>
          <div>
            <span className="text-[#52606D] block">This Week's Rides</span>
            <strong className="text-xl text-[#0D5C63]">{summary.weekRides || 0}</strong>
          </div>
          <div>
            <span className="text-[#52606D] block">This Month's Rides</span>
            <strong className="text-xl text-[#0D5C63]">{summary.monthRides || 0}</strong>
          </div>
        </div>
      </div>
    </DriverLayout>
  );
};
