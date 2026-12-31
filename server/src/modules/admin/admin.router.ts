import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  handleAdminLogin,
  handleAdminLogout,
  handleGetMe,
  handleGetAdminBookings,
  handleGetAdminBookingById,
  handleConfirmBooking,
  handleCancelBooking,
  handleExportBookings,
  handleGetDashboardStats,
  handleGetAdminHalls,
  handleCreateHall,
  handleUpdateHall,
  handleDeleteHall,
  handleUploadImage,
  handleRegister,
  handleInitiateLogin,
  handleVerifyOtp,
  handleResendOtp,
  handleForgotPassword,
  handleResetPassword,
} from './admin.controller';
import { authenticateAdmin, requireAdminRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import {
  adminLoginSchema,
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateBookingStatusSchema,
} from './admin.schema';
import { createHallSchema, updateHallSchema } from '../halls/hall.schema';

const router = Router();

// Configure Multer storage
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `hall-${uniqueSuffix}${ext}`);
  },
});

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_EXTS.has(ext) && ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WEBP image files are allowed'));
    }
  },
});

// Public Auth routes
router.post('/auth/send-otp', validateRequest(adminLoginSchema), handleInitiateLogin);
router.post('/auth/verify-otp', validateRequest(verifyOtpSchema), handleVerifyOtp);
router.post('/auth/resend-otp', validateRequest(resendOtpSchema), handleResendOtp);
router.post('/auth/forgot-password', validateRequest(forgotPasswordSchema), handleForgotPassword);
router.post('/auth/reset-password', validateRequest(resetPasswordSchema), handleResetPassword);
router.post('/auth/login', validateRequest(adminLoginSchema), handleAdminLogin);
router.post('/auth/register', validateRequest(registerSchema), handleRegister);
router.post('/auth/logout', handleAdminLogout);

// Protected routes (authenticated user)
router.use(authenticateAdmin as any);

router.get('/auth/me', handleGetMe as any);

// Admin-only routes (blocks normal USER role with 403 Forbidden)
router.use(requireAdminRole as any);

// Dashboard
router.get('/stats', handleGetDashboardStats);

// Bookings
router.get('/bookings', handleGetAdminBookings);
router.get('/bookings/export', handleExportBookings);
router.get('/bookings/:id', handleGetAdminBookingById);
router.patch('/bookings/:id/confirm', handleConfirmBooking);
router.patch('/bookings/:id/cancel', validateRequest(updateBookingStatusSchema), handleCancelBooking);

// Halls
router.get('/halls', handleGetAdminHalls);
router.post('/halls', validateRequest(createHallSchema), handleCreateHall);
router.put('/halls/:id', validateRequest(updateHallSchema), handleUpdateHall);
router.delete('/halls/:id', handleDeleteHall);

// Image Upload
router.post('/upload', upload.single('image'), handleUploadImage);

export default router;
