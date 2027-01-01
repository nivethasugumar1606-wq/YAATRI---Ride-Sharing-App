import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, X } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const driver = user?.driverProfile;
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(driver?.address || '');
  const [model, setModel] = useState(driver?.vehicle?.model || '');
  const [color, setColor] = useState(driver?.vehicle?.color || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Settings Modal State
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [soundAlert, setSoundAlert] = useState(true);
  const [emailAlert, setEmailAlert] = useState(true);
  const [settingsMessage, setSettingsMessage] = useState('');
  const [settingsError, setSettingsError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await api.patch('/driver/profile', { fullName, phone, address, model, color });
      setMessage(res.data.message);
      await refreshUser();
    } catch (err) {
      setError(getApiError(err, 'Failed to update profile'));
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMessage('');
    setSettingsError('');
    try {
      const res = await api.post('/auth/change-password', { currentPassword, newPassword });
      setSettingsMessage(res.data.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setSettingsError(getApiError(err, 'Failed to change password'));
    }
  };

  const handleSavePreferences = async () => {
    setSettingsMessage('');
    setSettingsError('');
    try {
      await api.patch('/driver/profile', {
        notifPreferences: { sound: soundAlert, email: emailAlert, push: true },
      });
      setSettingsMessage('Notification preferences saved.');
    } catch (err) {
      setSettingsError(getApiError(err, 'Failed to save preferences'));
    }
  };

  return (
    <DriverLayout title="Driver Profile">
      <div className="max-w-3xl space-y-6">
        {message && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#CCF0F2] text-[#0D5C63] flex items-center justify-center font-bold text-2xl overflow-hidden">
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt={user.fullName} className="w-full h-full object-cover" />
              ) : (
                user?.fullName?.charAt(0)
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1F2933]">{user?.fullName}</h2>
              <p className="text-xs text-[#52606D]">
                {driver?.uniqueDriverId} · {user?.email}
              </p>
              <div className="flex gap-2 mt-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6F7F8] text-[#0D5C63]">
                  Account: {driver?.accountStatus}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F7F8] text-[#52606D]">
                  Verification: {driver?.verificationStatus}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/membership-card"
              className="px-4 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold"
            >
              Membership Card
            </Link>
            <Link
              to="/verification-status"
              className="px-4 py-2 rounded-xl border border-[#CCF0F2] text-[#0D5C63] text-xs font-semibold"
            >
              Documents
            </Link>
            <button
              type="button"
              aria-label="Settings"
              title="Settings"
              onClick={() => {
                setSettingsMessage('');
                setSettingsError('');
                setSettingsOpen(true);
              }}
              className="p-2 rounded-xl bg-[#E6F7F8] hover:bg-[#CCF0F2] text-[#0D5C63] border border-[#CCF0F2] transition-colors flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#1F2933]">Personal & Vehicle Information</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1">Mobile Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Colour</label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#52606D] mb-1">Address</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
            />
          </div>
          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
            >
              Logout
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white text-sm font-semibold hover:bg-[#094348]"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#CCF0F2] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-lg space-y-5 animate-subtle-in">
            <div className="flex items-center justify-between border-b border-[#CCF0F2] pb-3">
              <div className="flex items-center gap-2 text-[#0D5C63]">
                <Settings className="w-4 h-4" />
                <h3 className="text-base font-bold text-[#1F2933]">Account Settings</h3>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F4F7F8] text-[#52606D]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {settingsMessage && (
              <div className="p-3 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-xs font-medium">
                {settingsMessage}
              </div>
            )}
            {settingsError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {settingsError}
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[#F4F7F8] border border-[#CCF0F2] space-y-3">
              <h4 className="text-sm font-bold text-[#1F2933]">Notification Preferences</h4>
              <label className="flex items-center justify-between text-sm cursor-pointer">
                <span>Incoming Ride Sound Alert</span>
                <input
                  type="checkbox"
                  checked={soundAlert}
                  onChange={(e) => setSoundAlert(e.target.checked)}
                  className="rounded text-[#0D5C63]"
                />
              </label>
              <label className="flex items-center justify-between text-sm cursor-pointer">
                <span>Email Summaries & Verification Alerts</span>
                <input
                  type="checkbox"
                  checked={emailAlert}
                  onChange={(e) => setEmailAlert(e.target.checked)}
                  className="rounded text-[#0D5C63]"
                />
              </label>
              <button
                type="button"
                onClick={handleSavePreferences}
                className="px-4 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold hover:bg-[#094348]"
              >
                Save Preferences
              </button>
            </div>

            <form
              onSubmit={handlePasswordChange}
              className="p-4 rounded-2xl bg-[#F4F7F8] border border-[#CCF0F2] space-y-3"
            >
              <h4 className="text-sm font-bold text-[#1F2933]">Change Password</h4>
              <div>
                <label className="block text-xs font-semibold text-[#52606D] mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CCF0F2] bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#52606D] mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CCF0F2] bg-white text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0D5C63] text-white text-xs font-semibold hover:bg-[#094348]"
              >
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}
    </DriverLayout>
  );
};
