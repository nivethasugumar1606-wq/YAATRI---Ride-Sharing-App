import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerificationStatusPage } from './pages/VerificationStatusPage';
import { MembershipCardPage } from './pages/MembershipCardPage';
import { DashboardPage } from './pages/DashboardPage';
import { LiveMapPage } from './pages/LiveMapPage';
import { IncomingRequestsPage } from './pages/IncomingRequestsPage';
import { ActiveSharedRidesPage } from './pages/ActiveSharedRidesPage';
import { RideManagementPage } from './pages/RideManagementPage';
import { SmartRouteSuggestionsPage } from './pages/SmartRouteSuggestionsPage';
import { RideHistoryPage } from './pages/RideHistoryPage';
import { DriverPerformancePage } from './pages/DriverPerformancePage';
import { EarningsPage } from './pages/EarningsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminVerificationPage } from './pages/AdminVerificationPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#E6F7F8] flex items-center justify-center text-[#0D5C63] font-semibold">
        Loading Ride Circle...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin" element={<AdminVerificationPage />} />

            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/live-map" element={<ProtectedRoute><LiveMapPage /></ProtectedRoute>} />
            <Route path="/incoming-requests" element={<ProtectedRoute><IncomingRequestsPage /></ProtectedRoute>} />
            <Route path="/active-shared-rides" element={<ProtectedRoute><ActiveSharedRidesPage /></ProtectedRoute>} />
            <Route path="/ride-management" element={<ProtectedRoute><RideManagementPage /></ProtectedRoute>} />
            <Route path="/smart-suggestions" element={<ProtectedRoute><SmartRouteSuggestionsPage /></ProtectedRoute>} />
            <Route path="/ride-history" element={<ProtectedRoute><RideHistoryPage /></ProtectedRoute>} />
            <Route path="/performance" element={<ProtectedRoute><DriverPerformancePage /></ProtectedRoute>} />
            <Route path="/earnings" element={<ProtectedRoute><EarningsPage /></ProtectedRoute>} />
            <Route path="/membership-card" element={<ProtectedRoute><MembershipCardPage /></ProtectedRoute>} />
            <Route path="/verification-status" element={<ProtectedRoute><VerificationStatusPage /></ProtectedRoute>} />
            <Route path="/document-verification" element={<ProtectedRoute><VerificationStatusPage /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
