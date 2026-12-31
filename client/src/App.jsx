import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { RideProvider } from './context/RideContext';
import { SocketProvider } from './context/SocketContext';

import { Navbar, MobileBottomNav } from './components/Navbar';
import Footer from './components/Footer';
import StatusBanner from './components/StatusBanner';
import AuthModal from './components/AuthModal';
import EmergencySosModal from './components/EmergencySosModal';
import AiCompanion from './components/AiCompanion';

import LandingPage from './pages/LandingPage';
import BookRidePage from './pages/BookRidePage';
import AvailableRidesPage from './pages/AvailableRidesPage';
import CoRiderMatchingPage from './pages/CoRiderMatchingPage';
import LiveTrackingPage from './pages/LiveTrackingPage';
import SafetyCentrePage from './pages/SafetyCentrePage';
import WeatherIntelligencePage from './pages/WeatherIntelligencePage';
import MyTripsPage from './pages/MyTripsPage';
import WalletPage from './pages/WalletPage';
import RewardsPage from './pages/RewardsPage';
import ProfilePage from './pages/ProfilePage';
import DriverDashboardPage from './pages/DriverDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <LanguageProvider>
          <AuthProvider>
            <SocketProvider>
              <RideProvider>
                <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
                  <Navbar />
                  <StatusBanner />
                  <main style={{ flex: 1 }}>
                    <Routes>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/book" element={<BookRidePage />} />
                      <Route path="/available" element={<AvailableRidesPage />} />
                      <Route path="/matching" element={<CoRiderMatchingPage />} />
                      <Route path="/tracking" element={<LiveTrackingPage />} />
                      <Route path="/track/:token" element={<LiveTrackingPage />} />
                      <Route path="/safety" element={<SafetyCentrePage />} />
                      <Route path="/weather" element={<WeatherIntelligencePage />} />
                      <Route path="/trips" element={<MyTripsPage />} />
                      <Route path="/wallet" element={<WalletPage />} />
                      <Route path="/rewards" element={<RewardsPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/driver" element={<DriverDashboardPage />} />
                      <Route path="/admin" element={<AdminDashboardPage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </main>
                  <Footer />
                  <MobileBottomNav />
                  <AiCompanion />
                  <AuthModal />
                  <EmergencySosModal />
                </div>
              </RideProvider>
            </SocketProvider>
          </AuthProvider>
        </LanguageProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
