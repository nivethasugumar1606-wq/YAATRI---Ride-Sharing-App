import React, { useEffect, useState } from 'react';
import { Navigation, Clock, MapPin } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { LiveMap, MapStop } from '../components/LiveMap';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export const LiveMapPage: React.FC = () => {
  const { user } = useAuth();
  const { driverLocation, setDriverLocation, socket } = useSocket();
  const [activeRide, setActiveRide] = useState<any>(null);

  useEffect(() => {
    api.get('/rides/management').then((res) => {
      setActiveRide(res.data.activeSharedRide);
    });
  }, []);

  const stops: MapStop[] = (activeRide?.bookings || []).map((b: any) => ({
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

  const handleStepSimulate = () => {
    const next = {
      lat: Number((driverLocation.lat + 0.0025).toFixed(5)),
      lng: Number((driverLocation.lng + 0.0025).toFixed(5)),
    };
    setDriverLocation(next);
    if (user?.driverProfile?.id) {
      socket?.emit('driver:location_update', {
        driverId: user.driverProfile.id,
        lat: next.lat,
        lng: next.lng,
      });
    }
  };

  return (
    <DriverLayout title="Live Ride Map">
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0D5C63]" />
              <span>
                Driver GPS: <strong>{driverLocation.lat.toFixed(4)}, {driverLocation.lng.toFixed(4)}</strong>
              </span>
            </div>
            {activeRide && (
              <>
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-[#0D5C63]" />
                  <span>
                    Route Distance: <strong>{activeRide.remainingDistanceKm} km</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0D5C63]" />
                  <span>
                    Est. Time: <strong>{activeRide.estimatedDurationMin} min</strong>
                  </span>
                </div>
              </>
            )}
          </div>

          <button
            onClick={handleStepSimulate}
            className="px-4 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#CCF0F2] text-[#0D5C63] text-xs font-semibold transition-colors"
          >
            Broadcast Live Location Update
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-4 shadow-sm">
          <LiveMap driverLocation={driverLocation} stops={stops} heightClass="h-[540px]" />
        </div>
      </div>
    </DriverLayout>
  );
};
