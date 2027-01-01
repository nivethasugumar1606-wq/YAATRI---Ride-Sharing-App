import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { COIMBATORE_AREAS, findAreaByName } from '../data/coimbatore';
import { getVehicleById } from '../data/vehicles';
import { apiRequest } from '../services/api';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';

const RideContext = createContext(null);

export const INITIAL_RIDE_STATE = {
  partySize: 1,
  withFriends: false,
  vehicleMode: 'auto',
  customCapacity: 3,
  bookingFor: 'self',
  passengerName: '',
  passengerPhone: '',
  passengerEmail: '',
  language: 'en',
  emergencyContacts: ['', '', ''],
  emergencyContactDetails: [
    { contactName: '', contactPhone: '', relationship: 'Family' },
    { contactName: '', contactPhone: '', relationship: 'Friend' },
    { contactName: '', contactPhone: '', relationship: 'Colleague' },
  ],
  shareLocationWithContacts: true,
  pickupArea: 'Gandhipuram',
  destArea: 'Airport',
  pickupCoords: { lat: 11.0183, lng: 76.9685 },
  destCoords: { lat: 11.0300, lng: 77.0434 },
  routeOption: 'fastest',
  isShared: false,
};

export function RideProvider({ children }) {
  const { emergencyContacts: savedContacts, user } = useAuth();
  const { language } = useLanguage();

  const [rideState, setRideState] = useState(() => ({ ...INITIAL_RIDE_STATE, language }));
  const [customAreas, setCustomAreas] = useState([]);
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [healthInfo, setHealthInfo] = useState(null);
  const [activeRide, setActiveRide] = useState(() => {
    try {
      const s = localStorage.getItem('yaatri_active_ride');
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  });
  const [sosActive, setSosActive] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [sosData, setSosData] = useState(null);

  // Sync language
  useEffect(() => {
    setRideState((prev) => ({ ...prev, language }));
  }, [language]);

  // Prefill emergency contacts from saved profile
  useEffect(() => {
    if (savedContacts && savedContacts.length > 0) {
      const details = [0, 1, 2].map((idx) => {
        const found = savedContacts.find((c) => Number(c.slot_number) === idx + 1) || savedContacts[idx];
        return found
          ? { contactName: found.contact_name || '', contactPhone: found.contact_phone || '', relationship: found.relationship || 'Trusted' }
          : { contactName: '', contactPhone: '', relationship: 'Trusted' };
      });
      setRideState((prev) => ({
        ...prev,
        emergencyContactDetails: details,
        emergencyContacts: details.map((d) => d.contactPhone),
      }));
    }
  }, [savedContacts, user]);

  // Fetch health info (DB mode, AI mode, payment mode)
  useEffect(() => {
    apiRequest('/health').then(setHealthInfo).catch(() => {});
  }, []);

  // Weather fetcher with 10-minute auto-refresh
  const fetchWeather = useCallback(async (force = false) => {
    setWeatherLoading(true);
    try {
      const data = await apiRequest(`/geo/weather${force ? '?refresh=1' : ''}`);
      setWeather(data);
    } catch {
      setWeather({
        source: 'fallback',
        city: 'Coimbatore',
        temperatureC: 29,
        humidityPct: 62,
        windSpeedKmh: 11,
        condition: 'Partly Cloudy',
        emoji: '⛅',
        isFallback: true,
        updatedAt: new Date().toISOString(),
        recommendation: 'Live weather temporarily unreachable. Showing cached estimate.',
        statusMessage: 'Weather API unreachable — fallback shown',
      });
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(false);
    const id = setInterval(() => fetchWeather(true), 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [fetchWeather]);

  const updateRideState = useCallback((patch) => {
    setRideState((prev) => {
      const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
      if (patch && patch.vehicleMode && patch.vehicleMode !== prev.vehicleMode) {
        const spec = getVehicleById(patch.vehicleMode);
        next.customCapacity = spec.capacity;
      }
      if (patch && patch.emergencyContactDetails) {
        next.emergencyContacts = patch.emergencyContactDetails.map((d) => d.contactPhone || '');
      }
      return next;
    });
  }, []);

  const setPickupByName = useCallback((areaName, coords = null) => {
    const known = findAreaByName(areaName) || customAreas.find((a) => a.name.toLowerCase() === String(areaName).toLowerCase());
    const finalCoords = coords || (known ? { lat: known.lat, lng: known.lng } : null);
    setRideState((prev) => ({ ...prev, pickupArea: areaName, pickupCoords: finalCoords || prev.pickupCoords }));
  }, [customAreas]);

  const setDestByName = useCallback((areaName, coords = null) => {
    const known = findAreaByName(areaName) || customAreas.find((a) => a.name.toLowerCase() === String(areaName).toLowerCase());
    const finalCoords = coords || (known ? { lat: known.lat, lng: known.lng } : null);
    setRideState((prev) => ({ ...prev, destArea: areaName, destCoords: finalCoords || prev.destCoords }));
  }, [customAreas]);

  const addCustomArea = useCallback((area) => {
    setCustomAreas((prev) => {
      if (prev.some((x) => x.name.toLowerCase() === area.name.toLowerCase())) return prev;
      return [...prev, area];
    });
  }, []);

  const allAreas = [...COIMBATORE_AREAS, ...customAreas];

  const persistActiveRide = useCallback((rideObj) => {
    setActiveRide(rideObj);
    try {
      if (rideObj) localStorage.setItem('yaatri_active_ride', JSON.stringify(rideObj));
      else localStorage.removeItem('yaatri_active_ride');
    } catch {
      // ignore
    }
  }, []);

  return (
    <RideContext.Provider
      value={{
        rideState,
        updateRideState,
        setPickupByName,
        setDestByName,
        allAreas,
        addCustomArea,
        weather,
        weatherLoading,
        fetchWeather,
        healthInfo,
        activeRide,
        setActiveRide: persistActiveRide,
        sosActive,
        setSosActive,
        sosModalOpen,
        setSosModalOpen,
        sosData,
        setSosData,
        driverModalOpen,
        setDriverModalOpen,
      }}
    >
      {children}
    </RideContext.Provider>
  );
}

export function useRide() {
  return useContext(RideContext);
}
