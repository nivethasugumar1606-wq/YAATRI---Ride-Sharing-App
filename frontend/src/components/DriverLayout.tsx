import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BellRing,
  Users,
  ClipboardList,
  Sparkles,
  History,
  CreditCard,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { PortalMapBackground } from './PortalMapBackground';
import api, { getApiError } from '../services/api';

const navGroups = [
  {
    label: 'Operations',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/incoming-requests', label: 'Incoming Requests', icon: BellRing, badgeKey: 'incoming' },
      { to: '/active-shared-rides', label: 'Active Shared Rides', icon: Users },
      { to: '/ride-management', label: 'Ride Management', icon: ClipboardList },
      { to: '/smart-suggestions', label: 'Smart Route Suggestions', icon: Sparkles },
    ],
  },
  {
    label: 'Analytics & Records',
    items: [
      { to: '/ride-history', label: 'Ride History', icon: History },
    ],
  },
  {
    label: 'Account & Identity',
    items: [
      { to: '/membership-card', label: 'Membership Card', icon: CreditCard },
      { to: '/profile', label: 'Driver Profile', icon: User },
    ],
  },
];

export const DriverLayout: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { user, logout, refreshUser } = useAuth();
  const { incomingRequests, unreadCount, driverLocation } = useSocket();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const navigate = useNavigate();

  const driver = user?.driverProfile;
  const isOnline = Boolean(driver?.isOnline);

  const handleToggleOnline = async () => {
    setToggleError('');
    setTogglingOnline(true);
    try {
      await api.patch('/driver/availability', {
        isOnline: !isOnline,
        lat: driverLocation.lat,
        lng: driverLocation.lng,
      });
      await refreshUser();
    } catch (err) {
      setToggleError(getApiError(err, 'Unable to change availability'));
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-[#E6F7F8] text-[#1F2933]">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#CCF0F2] flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#CCF0F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0D5C63] text-white flex items-center justify-center font-bold text-sm tracking-tight">
              RC
            </div>
            <div>
              <div className="font-bold text-[#0D5C63] leading-tight">Ride Circle</div>
              <div className="text-[11px] text-[#52606D]">Driver Platform</div>
            </div>
          </div>
          <button
            className="lg:hidden p-1.5 rounded-lg hover:bg-[#F4F7F8]"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navGroups.flatMap((group) => group.items).map((item) => {
            const Icon = item.icon;
            const badge =
              item.badgeKey === 'incoming' && incomingRequests.length > 0
                ? incomingRequests.length
                : item.badgeKey === 'notif' && unreadCount > 0
                ? unreadCount
                : 0;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#0D5C63] text-white shadow-sm'
                      : 'text-[#1F2933] hover:bg-[#E6F7F8] hover:text-[#0D5C63]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#CCF0F2] text-[#0D5C63]">
                    {badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#CCF0F2]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-[#1F2933] hover:bg-[#F4F7F8] transition-colors"
          >
            <LogOut className="w-4 h-4 text-[#0D5C63]" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <PortalMapBackground />
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#CCF0F2] px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-[#F4F7F8]"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-[#1F2933] truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            {driver && (
              <button
                onClick={handleToggleOnline}
                disabled={togglingOnline}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  isOnline
                    ? 'bg-[#0D5C63] text-white border-[#0D5C63] shadow-sm'
                    : 'bg-[#F4F7F8] text-[#52606D] border-[#CCF0F2] hover:border-[#0D5C63]'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${isOnline ? 'animate-pulse' : ''}`} />
                <span>{togglingOnline ? 'Updating...' : isOnline ? 'Online' : 'Offline'}</span>
              </button>
            )}

            <NavLink
              to="/notifications"
              className="relative p-2 rounded-xl bg-[#F4F7F8] hover:bg-[#E6F7F8] transition-colors"
            >
              <Bell className="w-4 h-4 text-[#0D5C63]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0D5C63] text-white text-[10px] flex items-center justify-center font-bold">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/profile"
              className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-xl hover:bg-[#F4F7F8] transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-[#CCF0F2] text-[#0D5C63] flex items-center justify-center font-semibold text-xs overflow-hidden">
                {user?.profilePhoto ? (
                  <img src={user.profilePhoto} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.charAt(0) || 'D'
                )}
              </div>
              <div className="text-left">
                <div className="text-xs font-semibold text-[#1F2933] leading-tight">
                  {user?.fullName}
                </div>
                <div className="text-[11px] text-[#52606D]">
                  {driver?.uniqueDriverId || user?.role}
                </div>
              </div>
            </NavLink>
          </div>
        </header>

        {toggleError && (
          <div className="mx-4 lg:mx-8 mt-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between">
            <span>{toggleError}</span>
            <button onClick={() => setToggleError('')} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        <main className="relative z-10 flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
