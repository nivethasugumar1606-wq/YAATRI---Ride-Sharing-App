const Tesseract = require('tesseract.js');
const axios = require('axios');
const env = require('../config/env');

function maskAadhaar(num) {
  const digits = String(num || '').replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

function maskGenericDoc(num) {
  const clean = String(num || '').trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`;
}

function parseExpiryDate(text) {
  const matches = text.match(/\b(\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/g);
  if (!matches || matches.length === 0) return null;
  for (const m of matches) {
    const parts = m.split(/[\/\-]/);
    const d = parseInt(parts[0], 10);
    const mo = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    const dt = new Date(y, mo, d);
    if (!isNaN(dt.getTime()) && y >= 2020 && y <= 2050) {
      return dt;
    }
  }
  return null;
}

/**
 * Runs OCR on image documents (JPG/PNG/WEBP) and extracts structured fields.
 * Never claims an Aadhaar image is genuine solely from OCR.
 */
async function extractAndValidateDocument({ buffer, mimeType, docType, driverSubmitted }) {
  let rawText = '';
  let ocrStatus = 'OCR_NOT_APPLICABLE_FOR_PDF';

  if (mimeType && mimeType.startsWith('image/')) {
    try {
      const ocrPromise = (async () => {
        const worker = await Tesseract.createWorker('eng', 1, {
          errorHandler: () => {},
        });
        try {
          const result = await worker.recognize(buffer);
          return result?.data?.text || '';
        } finally {
          await worker.terminate();
        }
      })();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('OCR timeout or offline')), 5000)
      );
      rawText = await Promise.race([ocrPromise, timeoutPromise]);
      ocrStatus = rawText.trim().length > 10 ? 'OCR_EXTRACTED' : 'OCR_LOW_TEXT';
    } catch (err) {
      console.warn('[OCR] Tesseract fallback (manual review required):', err.message);
      ocrStatus = 'OCR_OFFLINE_FALLBACK';
    }
  }

  const extracted = {
    ocrStatus,
    textLength: rawText.length,
    detectedExpiry: null,
    isExpired: false,
    nameMatch: null,
    providerStatus: 'MANUAL_REVIEW_REQUIRED',
    disclaimer: 'OCR extracts text only. Identity authenticity requires authorized provider or admin review.',
  };

  let maskedDocNumber = null;
  let expiryDate = parseExpiryDate(rawText);

  if (expiryDate) {
    extracted.detectedExpiry = expiryDate.toISOString();
    if (expiryDate < new Date()) {
      extracted.isExpired = true;
    }
  }

  if (driverSubmitted?.fullName && rawText) {
    const firstWord = driverSubmitted.fullName.trim().split(/\s+/)[0].toLowerCase();
    extracted.nameMatch = rawText.toLowerCase().includes(firstWord);
  }

  if (docType === 'AADHAAR') {
    const aadhaarMatch = rawText.match(/\b\d{4}\s?\d{4}\s?\d{4}\b/);
    if (aadhaarMatch) {
      maskedDocNumber = maskAadhaar(aadhaarMatch[0]);
      extracted.maskedAadhaar = maskedDocNumber;
    } else {
      maskedDocNumber = 'XXXX-XXXX-PENDING';
    }

    // Check authorized Aadhaar verification provider if configured
    if (env.aadhaarApiUrl && env.aadhaarApiKey && aadhaarMatch) {
      try {
        const resp = await axios.post(
          env.aadhaarApiUrl,
          { aadhaarNumber: aadhaarMatch[0].replace(/\s/g, '') },
          { headers: { Authorization: `Bearer ${env.aadhaarApiKey}` }, timeout: 5000 }
        );
        extracted.providerStatus = resp.data?.verified ? 'PROVIDER_VERIFIED' : 'PROVIDER_FAILED';
      } catch (err) {
        extracted.providerStatus = 'PROVIDER_UNAVAILABLE_MANUAL_REQUIRED';
      }
    } else {
      extracted.providerStatus = 'MANUAL_REVIEW_REQUIRED';
    }
  } else if (docType === 'DRIVING_LICENCE') {
    const dlMatch = rawText.match(/\b[A-Z]{2}[-\s]?\d{2}[-\s]?\d{4,11}\b/i);
    maskedDocNumber = dlMatch ? maskGenericDoc(dlMatch[0]) : 'DL-PENDING-REVIEW';
    extracted.detectedLicence = maskedDocNumber;
  } else if (docType === 'RC') {
    const rcMatch = rawText.match(/\b[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}\b/i);
    maskedDocNumber = rcMatch ? rcMatch[0].toUpperCase() : maskGenericDoc(driverSubmitted?.registrationNumber || 'RC');
    extracted.detectedRegNumber = maskedDocNumber;
  } else {
    maskedDocNumber = `${docType}-UPLOADED`;
  }

  return {
    extracted,
    maskedDocNumber,
    expiryDate,
    providerCheckStatus: extracted.providerStatus,
  };
}

module.exports = {
  extractAndValidateDocument,
  maskAadhaar,
  maskGenericDoc,
};
