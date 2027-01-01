import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { getApiError } from '../services/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(identifier, password, rememberMe);
      if (user.role === 'ADMIN') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(getApiError(err, 'Invalid login credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMessage('');
    try {
      const res = await api.post('/auth/forgot-password', { identifier: forgotIdentifier });
      setForgotMessage(res.data.message);
    } catch (err) {
      setForgotMessage(getApiError(err, 'Unable to process request'));
    }
  };

  return (
    <div className="min-h-screen bg-[#E6F7F8] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#CCF0F2] p-8 shadow-sm animate-subtle-in">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C63] mb-6 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#0D5C63] text-white flex items-center justify-center font-bold">
            RC
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#1F2933]">
              {forgotMode ? 'Reset Password' : 'Driver Login'}
            </h1>
            <p className="text-xs text-[#52606D]">Sign in to your Ride Circle account</p>
          </div>
        </div>

        {!forgotMode ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1.5">
                Email or Mobile Number
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#52606D] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="driver@ridecircle.app or 9876543210"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] focus:bg-white focus:outline-none focus:border-[#0D5C63] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#52606D] absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] focus:bg-white focus:outline-none focus:border-[#0D5C63] text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-[#52606D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#CCF0F2] text-[#0D5C63]"
                />
                <span>Remember Me</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotMode(true)}
                className="font-semibold text-[#0D5C63] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348] transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Login'}
            </button>

            <div className="pt-3 border-t border-[#F4F7F8] text-center text-xs text-[#52606D]">
              New to Ride Circle?{' '}
              <Link to="/register" className="font-semibold text-[#0D5C63] hover:underline">
                Register as Driver
              </Link>
            </div>
          </form>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            {forgotMessage && (
              <div className="p-3 rounded-xl bg-[#E6F7F8] border border-[#CCF0F2] text-[#0D5C63] text-sm">
                {forgotMessage}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#52606D] mb-1.5">
                Registered Email or Mobile Number
              </label>
              <input
                type="text"
                required
                value={forgotIdentifier}
                onChange={(e) => setForgotIdentifier(e.target.value)}
                placeholder="Enter email or phone"
                className="w-full px-4 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] focus:bg-white focus:outline-none focus:border-[#0D5C63] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348]"
            >
              Send Reset Instructions
            </button>
            <button
              type="button"
              onClick={() => setForgotMode(false)}
              className="w-full py-2 text-xs font-semibold text-[#52606D] hover:text-[#0D5C63]"
            >
              Back to Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
