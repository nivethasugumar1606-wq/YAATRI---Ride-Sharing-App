import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Navigation,
  CreditCard,
  ArrowRight,
  Clock,
  Car,
} from 'lucide-react';
import { CarShowcase3D } from '../components/CarShowcase3D';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#E6F7F8] text-[#1F2933]">
      {/* Header Navigation */}
      <header className="bg-white/95 backdrop-blur border-b border-[#CCF0F2] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0D5C63] text-white flex items-center justify-center font-bold text-sm">
              RC
            </div>
            <span className="text-lg font-bold text-[#0D5C63]">Ride Circle</span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52606D]">
            <a href="#home" className="hover:text-[#0D5C63] transition-colors">Home</a>
            <a href="#how-it-works" className="hover:text-[#0D5C63] transition-colors">How It Works</a>
            <a href="#benefits" className="hover:text-[#0D5C63] transition-colors">Driver Benefits</a>
            <Link to="/admin" className="hover:text-[#0D5C63] transition-colors">Admin Portal</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-[#0D5C63] hover:bg-[#E6F7F8] transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#0D5C63] text-white hover:bg-[#094348] transition-colors shadow-sm"
            >
              Register as Driver
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#CCF0F2] text-xs font-semibold text-[#0D5C63]">
              <Car className="w-3.5 h-3.5" />
              <span>Driver Ride Management Platform</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-bold text-[#1F2933] leading-tight">
              Drive Smarter with Real-Time{' '}
              <span className="text-[#0D5C63]">Multi-Passenger Ride Sharing</span>
            </h1>
            <p className="text-base lg:text-lg text-[#52606D] leading-relaxed">
              Ride Circle connects verified Car and Auto drivers directly with passengers in real time.
              Accept compatible shared rides, optimize your route, verify passengers with secure OTPs,
              and track your earnings in one clean dashboard.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0D5C63] text-white font-semibold hover:bg-[#094348] transition-colors shadow-sm"
              >
                <span>Register as Driver</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#0D5C63] border border-[#CCF0F2] font-semibold hover:bg-[#F4F7F8] transition-colors"
              >
                <span>Driver Login</span>
              </Link>
            </div>
          </div>

          {/* 3D Animated Car Showcase */}
          <div>
            <CarShowcase3D />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl font-bold text-[#1F2933] mb-8">How It Works</h2>
        <div className="grid md:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Register & Verify',
              desc: 'Submit personal, vehicle, and KYC documents with automated OCR checks and admin approval.',
            },
            {
              step: '02',
              title: 'Receive Membership Card',
              desc: 'Get your permanent digital Ride Circle Driver Membership Card with QR code and PDF export.',
            },
            {
              step: '03',
              title: 'Go Online & Accept Rides',
              desc: 'Receive live passenger requests, view detour and fare breakdowns, and accept compatible co-riders.',
            },
            {
              step: '04',
              title: 'Verify OTP & Complete',
              desc: 'Verify each passenger with their unique OTP, follow the live map, and track completed earnings.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm">
              <span className="text-xs font-bold text-[#0D5C63] bg-[#E6F7F8] px-2.5 py-1 rounded-lg">
                STEP {item.step}
              </span>
              <h3 className="text-base font-bold text-[#1F2933] mt-4">{item.title}</h3>
              <p className="text-sm text-[#52606D] mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Driver Benefits */}
      <section id="benefits" className="bg-white border-t border-[#CCF0F2] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#1F2933] mb-8">Driver Benefits</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Users,
                title: 'Multi-Passenger Sharing',
                desc: 'Fill empty seats along your route with AI-assisted compatibility and fair fare distribution.',
              },
              {
                icon: Navigation,
                title: 'Live Road Routing',
                desc: 'Interactive map with real road distances, pickup/dropoff order, and live ETA updates.',
              },
              {
                icon: ShieldCheck,
                title: 'Verified Trust',
                desc: 'Encrypted document storage, masked Aadhaar handling, and per-passenger OTP security.',
              },
              {
                icon: CreditCard,
                title: 'Digital Membership',
                desc: 'Always-accessible digital Driver Membership Card with downloadable PDF and QR validation.',
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="p-6 rounded-2xl bg-[#F4F7F8] border border-[#CCF0F2]">
                  <div className="w-10 h-10 rounded-xl bg-[#0D5C63] text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#1F2933] mt-4">{b.title}</h3>
                  <p className="text-sm text-[#52606D] mt-2 leading-relaxed">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-[#0D5C63] text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="font-semibold">Ride Circle – Driver Platform</div>
          <div className="text-white/80 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>Real-time connected with Ride Circle Passenger Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
