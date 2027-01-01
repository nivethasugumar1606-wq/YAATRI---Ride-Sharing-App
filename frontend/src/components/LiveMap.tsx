import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

const driverIcon = L.divIcon({
  className: 'rc-driver-marker',
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#0D5C63;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;">D</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const pickupIcon = L.divIcon({
  className: 'rc-pickup-marker',
  html: `<div style="width:26px;height:26px;border-radius:50%;background:#137A82;border:3px solid #E6F7F8;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;">P</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const destIcon = L.divIcon({
  className: 'rc-dest-marker',
  html: `<div style="width:26px;height:26px;border-radius:50%;background:#1F2933;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;">E</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

export interface MapStop {
  id: string;
  passengerName: string;
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;
  destinationLat: number;
  destinationLng: number;
  destinationAddress: string;
  status: string;
}

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center[0], center[1], map]);
  return null;
}

export const LiveMap: React.FC<{
  driverLocation: { lat: number; lng: number };
  stops?: MapStop[];
  heightClass?: string;
}> = ({ driverLocation, stops = [], heightClass = 'h-[420px]' }) => {
  const center: [number, number] = [driverLocation.lat, driverLocation.lng];

  const routePoints: [number, number][] = [center];
  stops.forEach((s) => {
    if (['ACCEPTED', 'DRIVER_ARRIVING', 'PASSENGER_PICKED_UP', 'OTP_VERIFIED'].includes(s.status)) {
      routePoints.push([s.pickupLat, s.pickupLng]);
    }
    routePoints.push([s.destinationLat, s.destinationLng]);
  });

  return (
    <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-[#CCF0F2] bg-[#F4F7F8]`}>
      <MapContainer center={center} zoom={13} className="w-full h-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} />

        <Marker position={center} icon={driverIcon}>
          <Popup>
            <div className="text-xs font-semibold text-[#0D5C63]">Your Current Location</div>
            <div className="text-[11px] text-[#52606D]">
              {driverLocation.lat.toFixed(4)}, {driverLocation.lng.toFixed(4)}
            </div>
          </Popup>
        </Marker>

        {stops.map((stop) => (
          <React.Fragment key={stop.id}>
            <Marker position={[stop.pickupLat, stop.pickupLng]} icon={pickupIcon}>
              <Popup>
                <div className="text-xs font-semibold text-[#0D5C63]">Pickup: {stop.passengerName}</div>
                <div className="text-[11px] text-[#52606D]">{stop.pickupAddress}</div>
              </Popup>
            </Marker>
            <Marker position={[stop.destinationLat, stop.destinationLng]} icon={destIcon}>
              <Popup>
                <div className="text-xs font-semibold text-[#1F2933]">Dropoff: {stop.passengerName}</div>
                <div className="text-[11px] text-[#52606D]">{stop.destinationAddress}</div>
              </Popup>
            </Marker>
          </React.Fragment>
        ))}

        {routePoints.length > 1 && (
          <Polyline positions={routePoints} pathOptions={{ color: '#0D5C63', weight: 4, dashArray: '6 6' }} />
        )}
      </MapContainer>
    </div>
  );
};
