import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import api from '../services/api';

export const RideHistoryPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selected, setSelected] = useState<any>(null);

  const loadHistory = async () => {
    const res = await api.get('/driver/history', {
      params: { search, status, date, page, limit: 10 },
    });
    setItems(res.data.items || []);
    setTotalPages(res.data.pagination?.totalPages || 1);
  };

  useEffect(() => {
    loadHistory();
  }, [search, status, date, page]);

  return (
    <DriverLayout title="Ride History">
      <div className="space-y-5">
        {/* Filters */}
        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-4 shadow-sm grid sm:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-[#52606D] absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search Booking ID, Passenger, Pickup or Destination..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setPage(1);
              setDate(e.target.value);
            }}
            className="px-3 py-2 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-[#CCF0F2] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F7F8] border-b border-[#CCF0F2] text-xs uppercase text-[#52606D]">
                <tr>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Passenger</th>
                  <th className="py-3 px-4">Vehicle</th>
                  <th className="py-3 px-4">Pickup</th>
                  <th className="py-3 px-4">Destination</th>
                  <th className="py-3 px-4">Distance</th>
                  <th className="py-3 px-4">Fare</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F7F8]">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[#52606D]">
                      No ride history records match your filters.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className="hover:bg-[#F2FBFC] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[#0D5C63]">{item.bookingCode}</td>
                      <td className="py-3 px-4 text-xs text-[#52606D]">
                        {new Date(item.rideDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 font-medium">{item.passengerName}</td>
                      <td className="py-3 px-4 text-xs">{item.vehicleType}</td>
                      <td className="py-3 px-4 text-xs max-w-[160px] truncate">{item.pickupAddress}</td>
                      <td className="py-3 px-4 text-xs max-w-[160px] truncate">{item.destinationAddress}</td>
                      <td className="py-3 px-4">{item.distanceKm} km</td>
                      <td className="py-3 px-4 font-semibold">₹{item.fare}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.status === 'COMPLETED'
                              ? 'bg-[#E6F7F8] text-[#0D5C63]'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-[#CCF0F2] flex items-center justify-between text-xs text-[#52606D]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-[#CCF0F2] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-[#CCF0F2] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Ride Details Modal */}
        {selected && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-3 border border-[#CCF0F2]">
              <h3 className="text-lg font-bold text-[#1F2933]">Ride Details · {selected.bookingCode}</h3>
              <div className="text-sm space-y-1.5 text-[#52606D]">
                <div>Passenger: <strong className="text-[#1F2933]">{selected.passengerName}</strong></div>
                <div>Pickup: <strong className="text-[#1F2933]">{selected.pickupAddress}</strong></div>
                <div>Destination: <strong className="text-[#1F2933]">{selected.destinationAddress}</strong></div>
                <div>Distance: <strong className="text-[#1F2933]">{selected.distanceKm} km</strong></div>
                <div>Fare: <strong className="text-[#0D5C63]">₹{selected.fare}</strong></div>
                <div>Status: <strong className="text-[#1F2933]">{selected.status}</strong></div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="w-full py-2.5 rounded-xl bg-[#0D5C63] text-white text-sm font-semibold mt-2"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </DriverLayout>
  );
};
