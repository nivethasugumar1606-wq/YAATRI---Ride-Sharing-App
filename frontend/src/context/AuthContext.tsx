import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export interface Vehicle {
  id: string;
  vehicleType: 'CAR' | 'AUTO';
  registrationNumber: string;
  model: string;
  color: string;
  totalSeats: number;
  availableSeats: number;
}

export interface MembershipCard {
  id: string;
  cardNumber: string;
  uniqueDriverId: string;
  driverName: string;
  vehicleType: string;
  maskedVehicleReg: string;
  verificationStatus: string;
  membershipStatus: string;
  registrationDate: string;
  expiresAt: string;
  qrPayload: string;
  qrDataUrl: string;
}

export interface DriverProfile {
  id: string;
  uniqueDriverId: string;
  dob: string;
  gender: string;
  address: string;
  isOnline: boolean;
  currentLat: number | null;
  currentLng: number | null;
  totalRides: number;
  completedRides: number;
  cancelledRides: number;
  totalEarnings: number;
  totalDistanceKm: number;
  averageRating: number;
  accountStatus: string;
  verificationStatus: string;
  notifPreferences?: string;
  vehicle?: Vehicle;
  membershipCard?: MembershipCard;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'DRIVER' | 'PASSENGER' | 'ADMIN';
  profilePhoto?: string | null;
  driverProfile?: DriverProfile;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string, remember?: boolean) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('rc_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
    } catch {
      localStorage.removeItem('rc_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, password: string) => {
    const res = await api.post('/auth/login', { identifier, password });
    localStorage.setItem('rc_token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('rc_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
