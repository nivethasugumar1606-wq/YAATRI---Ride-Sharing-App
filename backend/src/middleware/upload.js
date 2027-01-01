const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const env = require('../config/env');

const uploadsRoot = path.join(__dirname, '../../uploads');
const docsDir = path.join(uploadsRoot, 'documents');
const photosDir = path.join(uploadsRoot, 'photos');

[uploadsRoot, docsDir, photosDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const ALLOWED_DOC_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const ALLOWED_PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DOC_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_PHOTO_SIZE = 3 * 1024 * 1024; // 3 MB

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_SIZE },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_DOC_MIMES.includes(file.mimetype)) {
      return cb(new Error('Invalid document format. Allowed: JPG, PNG, WEBP, PDF'));
    }
    cb(null, true);
  },
});

const photoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, photosDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `photo_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const photoUpload = multer({
  storage: photoStorage,
  limits: { fileSize: MAX_PHOTO_SIZE },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PHOTO_MIMES.includes(file.mimetype)) {
      return cb(new Error('Invalid photo format. Allowed: JPG, PNG, WEBP'));
    }
    cb(null, true);
  },
});

function encryptBufferToFile(buffer, originalName) {
  const key = Buffer.from(env.documentEncryptionKey.slice(0, 64), 'hex');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([iv, cipher.update(buffer), cipher.final()]);
  const filename = `enc_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.bin`;
  const filePath = path.join(docsDir, filename);
  fs.writeFileSync(filePath, encrypted);
  return { filePath, filename, originalName };
}

function decryptFileToBuffer(filePath) {
  const raw = fs.readFileSync(filePath);
  const key = Buffer.from(env.documentEncryptionKey.slice(0, 64), 'hex');
  const iv = raw.subarray(0, 16);
  const ciphertext = raw.subarray(16);
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

module.exports = {
  docUpload,
  photoUpload,
  encryptBufferToFile,
  decryptFileToBuffer,
  uploadsRoot,
  docsDir,
  photosDir,
};
