import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Upload, ShieldAlert, FileCheck2 } from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DOC_FIELDS = [
  { key: 'AADHAAR', label: 'Aadhaar Card', required: true },
  { key: 'DRIVING_LICENCE', label: 'Driving Licence', required: true },
  { key: 'RC', label: 'Vehicle Registration Certificate (RC)', required: true },
  { key: 'INSURANCE', label: 'Vehicle Insurance', required: true },
  { key: 'POLLUTION_CERT', label: 'Pollution Certificate (PUC)', required: false },
];

export const RegisterPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 1: Personal Info
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [address, setAddress] = useState('');
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);

  // Step 2: Identity Documents
  const [docFiles, setDocFiles] = useState<Record<string, File | null>>({});

  // Step 3: Vehicle Info
  const [vehicleType, setVehicleType] = useState<'CAR' | 'AUTO'>('CAR');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [totalSeats, setTotalSeats] = useState('4');
  const [availableSeats, setAvailableSeats] = useState('4');

  // Step 4: Account Info
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Step 5: Uploaded Verification Results
  const [uploadedDocs, setUploadedDocs] = useState<any[]>([]);

  const handleVehicleTypeChange = (type: 'CAR' | 'AUTO') => {
    setVehicleType(type);
    const seats = type === 'AUTO' ? '3' : '4';
    setTotalSeats(seats);
    setAvailableSeats(seats);
  };

  const handleFinalSubmit = async () => {
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setError('Please accept the Terms and Conditions.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName);
      formData.append('dob', dob);
      formData.append('phone', phone);
      formData.append('email', email);
      formData.append('gender', gender);
      formData.append('address', address);
      formData.append('vehicleType', vehicleType);
      formData.append('registrationNumber', registrationNumber);
      formData.append('model', model);
      formData.append('color', color);
      formData.append('totalSeats', totalSeats);
      formData.append('availableSeats', availableSeats);
      formData.append('password', password);
      if (profilePhoto) formData.append('profilePhoto', profilePhoto);

      const regRes = await api.post('/auth/register-driver', formData);
      localStorage.setItem('rc_token', regRes.data.token);

      // Upload each selected document with OCR & encryption
      const results: any[] = [];
      for (const df of DOC_FIELDS) {
        const file = docFiles[df.key];
        if (file) {
          const docForm = new FormData();
          docForm.append('docType', df.key);
          docForm.append('document', file);
          const upRes = await api.post('/documents/upload', docForm);
          results.push(upRes.data.document);
        }
      }
      setUploadedDocs(results);
      await refreshUser();
      setStep(5);
    } catch (err) {
      setError(getApiError(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    'Personal Info',
    'Identity Verification',
    'Vehicle Info',
    'Account Setup',
    'Verification Status',
  ];

  return (
    <div className="min-h-screen bg-[#E6F7F8] py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D5C63] hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
          <span className="text-xs font-semibold text-[#52606D]">
            Already registered?{' '}
            <Link to="/login" className="text-[#0D5C63] underline">
              Login
            </Link>
          </span>
        </div>

        <div className="bg-white rounded-3xl border border-[#CCF0F2] p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-[#1F2933]">Driver Registration</h1>
            <p className="text-sm text-[#52606D] mt-1">Complete all 5 steps to activate your Ride Circle driver account</p>
          </div>

          {/* Stepper */}
          <div className="grid grid-cols-5 gap-2 mb-8">
            {steps.map((label, idx) => {
              const sNum = idx + 1;
              const active = step === sNum;
              const done = step > sNum;
              return (
                <div key={label} className="text-center">
                  <div
                    className={`h-1.5 rounded-full mb-2 transition-colors ${
                      done || active ? 'bg-[#0D5C63]' : 'bg-[#CCF0F2]'
                    }`}
                  />
                  <span className={`text-[11px] font-semibold ${active ? 'text-[#0D5C63]' : 'text-[#52606D]'}`}>
                    {sNum}. {label}
                  </span>
                </div>
              );
            })}
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Step 1: Personal Info */}
          {step === 1 && (
            <div className="space-y-4 animate-subtle-in">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Nair"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Date of Birth *</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Email *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="driver@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                    <option>Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Profile Photo</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setProfilePhoto(e.target.files?.[0] || null)}
                    className="w-full text-xs text-[#52606D] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#E6F7F8] file:text-[#0D5C63] file:font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#52606D] mb-1">Address *</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full residential address"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                />
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!fullName || !phone || !email) {
                      setError('Full Name, Mobile Number, and Email are required.');
                      return;
                    }
                    setError('');
                    setStep(2);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348]"
                >
                  Continue to Identity Verification
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Identity Verification */}
          {step === 2 && (
            <div className="space-y-4 animate-subtle-in">
              <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#CCF0F2] text-xs text-[#0D5C63] flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  Documents are encrypted with AES-256 at rest, checked for format/size (max 5MB) and expiry via OCR.
                  Aadhaar numbers are masked in the interface. Final authenticity requires authorized provider or manual admin approval.
                </div>
              </div>

              <div className="space-y-3">
                {DOC_FIELDS.map((df) => (
                  <div
                    key={df.key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#CCF0F2] bg-[#F4F7F8]"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#1F2933]">
                        {df.label} {df.required && <span className="text-red-600">*</span>}
                      </div>
                      <div className="text-xs text-[#52606D]">
                        {docFiles[df.key] ? docFiles[df.key]?.name : 'Accepted: JPG, PNG, WEBP, PDF (max 5MB)'}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#CCF0F2] text-xs font-semibold text-[#0D5C63] cursor-pointer hover:bg-[#E6F7F8]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{docFiles[df.key] ? 'Change File' : 'Upload File'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) =>
                          setDocFiles((prev) => ({ ...prev, [df.key]: e.target.files?.[0] || null }))
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 rounded-xl border border-[#CCF0F2] text-sm font-semibold text-[#52606D]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348]"
                >
                  Continue to Vehicle Info
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Vehicle Info */}
          {step === 3 && (
            <div className="space-y-4 animate-subtle-in">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Type *</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['CAR', 'AUTO'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleVehicleTypeChange(t)}
                        className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                          vehicleType === t
                            ? 'bg-[#0D5C63] text-white border-[#0D5C63]'
                            : 'bg-[#F4F7F8] text-[#1F2933] border-[#CCF0F2]'
                        }`}
                      >
                        {t === 'CAR' ? 'Car (₹80/km)' : 'Auto (₹50/km)'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Registration Number *</label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="e.g., KA01AB1234"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Model *</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g., Honda City / Bajaj RE"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Vehicle Colour</label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="e.g., White"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Total Seating Capacity</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Available Passenger Seats</label>
                  <input
                    type="number"
                    min={1}
                    max={Number(totalSeats) || 8}
                    value={availableSeats}
                    onChange={(e) => setAvailableSeats(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl border border-[#CCF0F2] text-sm font-semibold text-[#52606D]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!registrationNumber) {
                      setError('Vehicle Registration Number is required.');
                      return;
                    }
                    setError('');
                    setStep(4);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348]"
                >
                  Continue to Account Setup
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Account Info */}
          {step === 4 && (
            <div className="space-y-4 animate-subtle-in">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Create Password *</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#52606D] mb-1">Confirm Password *</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#52606D] cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 rounded border-[#CCF0F2] text-[#0D5C63]"
                />
                <span>
                  I accept the Ride Circle Driver Terms and Conditions, confirm that all submitted documents are
                  authentic, and consent to verification and real-time location sharing during active rides.
                </span>
              </label>

              <div className="flex justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-xl border border-[#CCF0F2] text-sm font-semibold text-[#52606D]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                  className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348] disabled:opacity-60"
                >
                  {submitting ? 'Submitting & Running OCR...' : 'Submit Registration'}
                </button>
              </div>
            </div>
          )}

          {/* Step 5: Verification Status */}
          {step === 5 && (
            <div className="space-y-5 animate-subtle-in">
              <div className="p-5 rounded-2xl bg-[#E6F7F8] border border-[#CCF0F2] flex items-center gap-4">
                <CheckCircle2 className="w-8 h-8 text-[#0D5C63] shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-[#0D5C63]">Registration Submitted</h3>
                  <p className="text-xs text-[#1F2933] mt-0.5">
                    Your documents are currently <strong>Under Review</strong>. Once approved by the verification team,
                    your Driver Membership Card will be activated.
                  </p>
                </div>
              </div>

              {uploadedDocs.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52606D]">
                    Document OCR & Validation Summary
                  </h4>
                  {uploadedDocs.map((d) => (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-xl border border-[#CCF0F2] bg-[#F4F7F8] flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <FileCheck2 className="w-4 h-4 text-[#0D5C63]" />
                        <div>
                          <div className="font-semibold text-[#1F2933]">{d.docType}</div>
                          <div className="text-xs text-[#52606D]">
                            Ref: {d.maskedDocNumber} · Provider: {d.providerCheckStatus}
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-[#CCF0F2] text-[#0D5C63]">
                        {d.verificationStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/verification-status')}
                  className="px-5 py-2.5 rounded-xl border border-[#CCF0F2] text-sm font-semibold text-[#0D5C63]"
                >
                  View Verification Center
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="px-6 py-2.5 rounded-xl bg-[#0D5C63] text-white font-semibold text-sm hover:bg-[#094348]"
                >
                  Go to Driver Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
