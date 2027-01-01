import React, { useEffect, useState } from 'react';
import { ShieldCheck, Upload, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { DriverLayout } from '../components/DriverLayout';
import api, { getApiError } from '../services/api';

const DOC_TYPES = [
  { key: 'AADHAAR', label: 'Aadhaar Card' },
  { key: 'DRIVING_LICENCE', label: 'Driving Licence' },
  { key: 'RC', label: 'Vehicle Registration Certificate (RC)' },
  { key: 'INSURANCE', label: 'Vehicle Insurance' },
  { key: 'POLLUTION_CERT', label: 'Pollution Certificate' },
];

export const VerificationStatusPage: React.FC = () => {
  const [statusData, setStatusData] = useState<any>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadStatus = async () => {
    try {
      const res = await api.get('/documents/status');
      setStatusData(res.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load verification status'));
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleUpload = async (docType: string, file: File) => {
    setError('');
    setMessage('');
    setUploading(docType);
    try {
      const formData = new FormData();
      formData.append('docType', docType);
      formData.append('document', file);
      await api.post('/documents/upload', formData);
      setMessage(`${docType} uploaded and processed via OCR.`);
      await loadStatus();
    } catch (err) {
      setError(getApiError(err, 'Upload failed'));
    } finally {
      setUploading(null);
    }
  };

  const docsMap: Record<string, any> = {};
  (statusData?.documents || []).forEach((d: any) => {
    docsMap[d.docType] = d;
  });

  return (
    <DriverLayout title="Document Verification & Status">
      <div className="space-y-6">
        {message && (
          <div className="p-3.5 rounded-xl bg-[#E6F7F8] border border-[#0D5C63]/30 text-[#0D5C63] text-sm">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Overall Status Card */}
        <div className="bg-white rounded-2xl border border-[#CCF0F2] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E6F7F8] text-[#0D5C63] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#52606D]">
                Overall Verification Status
              </div>
              <div className="text-xl font-bold text-[#1F2933] mt-0.5">
                {statusData?.verificationStatus || 'PENDING'}
              </div>
              <div className="text-xs text-[#52606D] mt-0.5">
                Account Status: <strong>{statusData?.accountStatus || 'PENDING_VERIFICATION'}</strong>
              </div>
            </div>
          </div>

          <div className="text-xs text-[#52606D] bg-[#F4F7F8] px-4 py-2.5 rounded-xl border border-[#CCF0F2] max-w-md">
            Aadhaar numbers are masked in the interface. Automated OCR checks format and expiry; final verification
            uses an authorized provider or manual admin review.
          </div>
        </div>

        {/* Document List */}
        <div className="grid gap-4">
          {DOC_TYPES.map((dt) => {
            const doc = docsMap[dt.key];
            const status = doc?.verificationStatus || 'NOT_UPLOADED';
            return (
              <div
                key={dt.key}
                className="bg-white rounded-2xl border border-[#CCF0F2] p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-[#1F2933]">{dt.label}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
                        status === 'VERIFIED'
                          ? 'bg-[#E6F7F8] text-[#0D5C63]'
                          : status === 'REJECTED'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-[#F4F7F8] text-[#52606D]'
                      }`}
                    >
                      {status === 'VERIFIED' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : status === 'REJECTED' ? (
                        <AlertCircle className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {status}
                    </span>
                  </div>

                  {doc ? (
                    <div className="text-xs text-[#52606D] space-y-0.5">
                      <div>
                        File: {doc.originalFileName} · Masked Ref: <strong>{doc.maskedDocNumber}</strong>
                      </div>
                      <div>
                        Provider Check: {doc.providerCheckStatus}
                        {doc.expiryDate && ` · Detected Expiry: ${new Date(doc.expiryDate).toLocaleDateString()}`}
                      </div>
                      {doc.rejectionReason && (
                        <div className="text-red-600 font-medium">Rejection Reason: {doc.rejectionReason}</div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-[#52606D]">Not uploaded yet</div>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#CCF0F2] text-[#0D5C63] text-xs font-semibold cursor-pointer transition-colors self-start md:self-center">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading === dt.key ? 'Uploading...' : doc ? 'Resubmit Document' : 'Upload Document'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    disabled={uploading === dt.key}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUpload(dt.key, f);
                    }}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </DriverLayout>
  );
};
