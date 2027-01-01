import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api from '../services/api';

export interface IncomingRequest {
  id: string;
  passengerName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationAddress: string;
  destinationLat: number;
  destinationLng: number;
  pickupDistanceKm?: number;
  estimatedDistanceKm: number;
  estimatedDurationMin: number;
  vehicleType: 'CAR' | 'AUTO';
  seatsRequired: number;
  requestedPickupTime: string;
  estimatedFare: number;
  effectiveFare?: number;
  sharedSuggestion?: {
    compatible: boolean;
    additionalDistanceKm: number;
    additionalDurationMin: number;
    estimatedFare: number;
    suggestionText: string;
    fareBreakdown?: Record<string, unknown>;
  } | null;
}

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  incomingRequests: IncomingRequest[];
  unreadCount: number;
  refreshIncoming: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  dismissRequestLocal: (requestId: string) => void;
  driverLocation: { lat: number; lng: number };
  setDriverLocation: (loc: { lat: number; lng: number }) => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

function playSubtleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio autoplay restrictions
  }
}

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, refreshUser } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [incomingRequests, setIncomingRequests] = useState<IncomingRequest[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [driverLocation, setDriverLocation] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const watchIdRef = useRef<number | null>(null);

  const refreshIncoming = useCallback(async () => {
    if (!user?.driverProfile) return;
    try {
      const res = await api.get('/rides/incoming');
      setIncomingRequests(res.data.requests || []);
    } catch {
      // Ignore if not verified yet
    }
  }, [user?.driverProfile]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // Ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      if (socket) socket.disconnect();
      setSocket(null);
      setConnected(false);
      return;
    }

    const token = localStorage.getItem('rc_token');
    const s = io('/', { auth: { token }, transports: ['websocket', 'polling'] });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('ride:new_request', (reqData: IncomingRequest) => {
      if (user.driverProfile?.isOnline) {
        playSubtleChime();
        refreshIncoming();
        refreshNotifications();
      }
    });

    s.on('ride:request_taken', ({ requestId }: { requestId: string }) => {
      setIncomingRequests((prev) => prev.filter((r) => r.id !== requestId));
    });

    s.on('booking:passenger_cancelled', () => {
      refreshNotifications();
      refreshUser();
    });

    s.on('driver:verification_updated', () => {
      refreshUser();
      refreshNotifications();
    });

    setSocket(s);
    refreshIncoming();
    refreshNotifications();

    return () => {
      s.disconnect();
    };
  }, [user?.id, user?.driverProfile?.isOnline]);

  // Periodic live location sharing ONLY when driver is Online
  useEffect(() => {
    const driver = user?.driverProfile;
    if (!driver || !driver.isOnline) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setDriverLocation(loc);
          socket?.emit('driver:location_update', {
            driverId: driver.id,
            lat: loc.lat,
            lng: loc.lng,
            heading: pos.coords.heading || 0,
            speed: pos.coords.speed || 0,
          });
        },
        () => {
          // Fallback heartbeat with current simulated/stored coordinates
          socket?.emit('driver:location_update', {
            driverId: driver.id,
            lat: driverLocation.lat,
            lng: driverLocation.lng,
          });
        },
        { enableHighAccuracy: true, maximumAge: 10000 }
      );
    }

    const interval = setInterval(() => {
      socket?.emit('driver:location_update', {
        driverId: driver.id,
        lat: driverLocation.lat,
        lng: driverLocation.lng,
      });
    }, 10000);

    return () => {
      clearInterval(interval);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [user?.driverProfile?.isOnline, socket]);

  const dismissRequestLocal = (requestId: string) => {
    setIncomingRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        incomingRequests,
        unreadCount,
        refreshIncoming,
        refreshNotifications,
        dismissRequestLocal,
        driverLocation,
        setDriverLocation,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
