import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

function createPin(color, label) {
  return L.divIcon({
    className: 'custom-pin',
    html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:12px;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function RouteMap({
  pickup,
  dest,
  vehicleLocation = null,
  routes = null,
  selectedRoute = 'fastest',
  height = 360,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, { scrollWheelZoom: false }).setView([11.0168, 76.9558], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const bounds = [];

    if (routes) {
      Object.values(routes).forEach((rt) => {
        if (!rt?.waypoints) return;
        const active = rt.id === selectedRoute;
        L.polyline(rt.waypoints, {
          color: active ? '#F28B24' : '#9E9790',
          weight: active ? 5 : 3,
          opacity: active ? 0.95 : 0.45,
          dashArray: active ? undefined : '6 8',
        }).addTo(group);
        rt.waypoints.forEach((wp) => bounds.push(wp));
      });
    } else if (pickup?.lat && dest?.lat) {
      L.polyline([[pickup.lat, pickup.lng], [dest.lat, dest.lng]], {
        color: '#F28B24',
        weight: 4,
        dashArray: '8 6',
      }).addTo(group);
    }

    if (pickup?.lat && pickup?.lng) {
      L.marker([pickup.lat, pickup.lng], { icon: createPin('#269B68', 'P') })
        .bindPopup(`<strong>Pickup:</strong> ${pickup.area || 'Selected Pickup'}`)
        .addTo(group);
      bounds.push([pickup.lat, pickup.lng]);
    }

    if (dest?.lat && dest?.lng) {
      L.marker([dest.lat, dest.lng], { icon: createPin('#171717', 'D') })
        .bindPopup(`<strong>Destination:</strong> ${dest.area || 'Selected Destination'}`)
        .addTo(group);
      bounds.push([dest.lat, dest.lng]);
    }

    if (vehicleLocation?.lat && vehicleLocation?.lng) {
      L.marker([vehicleLocation.lat, vehicleLocation.lng], { icon: createPin('#E87519', 'Y') })
        .bindPopup('<strong>Yaatri Vehicle</strong>')
        .addTo(group);
      bounds.push([vehicleLocation.lat, vehicleLocation.lng]);
    }

    if (bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }, [pickup, dest, vehicleLocation, routes, selectedRoute]);

  return (
    <div
      ref={mapElRef}
      className="yaatri-map"
      style={{ height }}
      aria-label="Interactive OpenStreetMap route view"
    />
  );
}
