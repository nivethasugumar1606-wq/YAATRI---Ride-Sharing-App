import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login');
  const [safetyBannerMessage, setSafetyBannerMessage] = useState(null);

  const loadSession = useCallback(async () => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      setEmergencyContacts(data.emergencyContacts || []);
      setSafetyBannerMessage(data.missingEmergencyContact ? 'Add an emergency contact to improve your ride safety.' : null);
    } catch {
      setStoredToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = useCallback(async (identifier, password) => {
    const data = await apiRequest('/auth/login', { method: 'POST', body: { identifier, password } });
    setStoredToken(data.token);
    setUser(data.user);
    setEmergencyContacts(data.emergencyContacts || []);
    setSafetyBannerMessage(data.safetyPrompt || null);
    setAuthModalOpen(false);
    return data;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await apiRequest('/auth/signup', { method: 'POST', body: payload });
    setStoredToken(data.token);
    setUser(data.user);
    setEmergencyContacts(data.emergencyContacts || []);
    setSafetyBannerMessage(data.missingEmergencyContact ? 'Add an emergency contact to improve your ride safety.' : null);
    setAuthModalOpen(false);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    setStoredToken('');
    setUser(null);
    setEmergencyContacts([]);
    setSafetyBannerMessage(null);
  }, []);

  const openAuthModal = useCallback((tab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        emergencyContacts,
        setEmergencyContacts,
        loading,
        login,
        signup,
        logout,
        refreshUser: loadSession,
        authModalOpen,
        setAuthModalOpen,
        authModalTab,
        setAuthModalTab,
        openAuthModal,
        safetyBannerMessage,
        setSafetyBannerMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
