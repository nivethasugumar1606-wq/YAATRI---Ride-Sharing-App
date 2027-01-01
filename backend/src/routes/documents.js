const express = require('express');
const prisma = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { docUpload, encryptBufferToFile, decryptFileToBuffer } = require('../middleware/upload');
const { extractAndValidateDocument } = require('../services/ocrVerificationService');

const router = express.Router();

const VALID_DOC_TYPES = ['AADHAAR', 'DRIVING_LICENCE', 'RC', 'INSURANCE', 'POLLUTION_CERT'];

// POST /api/documents/upload
router.post(
  '/upload',
  authenticate,
  authorizeRoles('DRIVER'),
  docUpload.single('document'),
  async (req, res) => {
    try {
      const { docType } = req.body;
      if (!VALID_DOC_TYPES.includes(docType)) {
        return res.status(400).json({ error: `Invalid docType. Must be one of: ${VALID_DOC_TYPES.join(', ')}` });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Document file is required' });
      }

      const driver = await prisma.driver.findUnique({
        where: { userId: req.user.id },
        include: { user: true, vehicle: true },
      });
      if (!driver) return res.status(404).json({ error: 'Driver profile not found' });

      // Encrypt file at rest using AES-256-CBC
      const encrypted = encryptBufferToFile(req.file.buffer, req.file.originalname);

      // Run OCR + expiry check + Aadhaar provider check
      const ocrResult = await extractAndValidateDocument({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        docType,
        driverSubmitted: {
          fullName: driver.user.fullName,
          registrationNumber: driver.vehicle?.registrationNumber,
        },
      });

      // Replace existing doc of same type if resubmitting
      const existing = await prisma.driverDocument.findFirst({
        where: { driverId: driver.id, docType },
      });

      const docData = {
        driverId: driver.id,
        docType,
        encryptedFilePath: encrypted.filePath,
        originalFileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        extractedDataJson: JSON.stringify(ocrResult.extracted),
        maskedDocNumber: ocrResult.maskedDocNumber,
        expiryDate: ocrResult.expiryDate,
        verificationStatus: ocrResult.extracted.isExpired ? 'REJECTED' : 'UNDER_REVIEW',
        providerCheckStatus: ocrResult.providerCheckStatus,
        rejectionReason: ocrResult.extracted.isExpired ? 'Uploaded document appears to be expired' : null,
        uploadedAt: new Date(),
        reviewedAt: null,
      };

      const savedDoc = existing
        ? await prisma.driverDocument.update({ where: { id: existing.id }, data: docData })
        : await prisma.driverDocument.create({ data: docData });

      // Update overall driver verification to UNDER_REVIEW
      await prisma.driver.update({
        where: { id: driver.id },
        data: { verificationStatus: 'UNDER_REVIEW' },
      });
      await prisma.driverVerification.upsert({
        where: { driverId: driver.id },
        update: { overallStatus: 'UNDER_REVIEW', submittedAt: new Date() },
        create: {
          driverId: driver.id,
          overallStatus: 'UNDER_REVIEW',
          aadhaarProviderStatus: ocrResult.providerCheckStatus,
        },
      });

      res.status(201).json({
        document: {
          id: savedDoc.id,
          docType: savedDoc.docType,
          originalFileName: savedDoc.originalFileName,
          maskedDocNumber: savedDoc.maskedDocNumber,
          expiryDate: savedDoc.expiryDate,
          verificationStatus: savedDoc.verificationStatus,
          providerCheckStatus: savedDoc.providerCheckStatus,
          rejectionReason: savedDoc.rejectionReason,
          extractedData: ocrResult.extracted,
          uploadedAt: savedDoc.uploadedAt,
        },
      });
    } catch (err) {
      console.error('[Documents] upload error:', err);
      res.status(500).json({ error: err.message || 'Document upload failed' });
    }
  }
);

// GET /api/documents/status
router.get('/status', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  const driver = await prisma.driver.findUnique({
    where: { userId: req.user.id },
    include: {
      verification: true,
      documents: {
        select: {
          id: true,
          docType: true,
          originalFileName: true,
          mimeType: true,
          fileSize: true,
          maskedDocNumber: true,
          expiryDate: true,
          verificationStatus: true,
          providerCheckStatus: true,
          rejectionReason: true,
          extractedDataJson: true,
          uploadedAt: true,
          reviewedAt: true,
        },
      },
    },
  });

  if (!driver) return res.status(404).json({ error: 'Driver not found' });
  res.json({
    verificationStatus: driver.verificationStatus,
    accountStatus: driver.accountStatus,
    verification: driver.verification,
    documents: driver.documents,
  });
});

// GET /api/documents/:id/preview (Restricted to Admin or owning Driver)
router.get('/:id/preview', authenticate, async (req, res) => {
  try {
    const doc = await prisma.driverDocument.findUnique({
      where: { id: req.params.id },
      include: { driver: true },
    });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const isAdmin = req.user.role === 'ADMIN';
    const isOwner = doc.driver.userId === req.user.id;
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: 'Restricted access: unauthorized to view identity document' });
    }

    const decrypted = decryptFileToBuffer(doc.encryptedFilePath);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalFileName}"`);
    res.send(decrypted);
  } catch (err) {
    res.status(500).json({ error: 'Failed to decrypt document' });
  }
});

module.exports = router;
