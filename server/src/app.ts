import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';

import { ENV } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import hallRouter from './modules/halls/hall.router';
import availabilityRouter from './modules/availability/availability.router';
import bookingRouter from './modules/bookings/booking.router';
import adminRouter from './modules/admin/admin.router';
import {
  handleAdminLogin,
  handleAdminLogout,
  handleRegister,
  handleInitiateRegister,
  handleInitiateLogin,
  handleVerifyOtp,
  handleResendOtp,
  handleForgotPassword,
  handleResetPassword,
} from './modules/admin/admin.controller';
import { validateRequest } from './middleware/validate.middleware';
import {
  adminLoginSchema,
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './modules/admin/admin.schema';

const app = express();

// Trust Render / reverse proxy for accurate client IP rate limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security Middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
    hsts: { maxAge: 31536000, includeSubDomains: true },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

const allowedOrigins = new Set(
  [
    ENV.CLIENT_URL,
    process.env.RENDER_EXTERNAL_URL,
  ].filter(Boolean) as string[]
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server requests
      if (!origin) return callback(null, true);
      // Allow local development origins
      if (
        process.env.NODE_ENV !== 'production' &&
        (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))
      ) {
        return callback(null, true);
      }
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Blocked by CORS policy'));
    },
    credentials: true,
  })
);

// General API Rate Limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api', limiter);

// Strict Brute-Force Rate Limiter for Login / OTP / Register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please wait 15 minutes.' },
});
app.use('/api/auth', authLimiter);
app.use('/api/admin/auth', authLimiter);

// Parsing (with body size limit to prevent payload DoS)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Static Uploads Directory
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth aliases according to plan specification (/api/auth/login)
app.post('/api/auth/send-otp', validateRequest(adminLoginSchema), handleInitiateLogin);
app.post('/api/auth/register-otp', validateRequest(registerSchema), handleInitiateRegister);
app.post('/api/auth/verify-otp', validateRequest(verifyOtpSchema), handleVerifyOtp);
app.post('/api/auth/resend-otp', validateRequest(resendOtpSchema), handleResendOtp);
app.post('/api/auth/forgot-password', validateRequest(forgotPasswordSchema), handleForgotPassword);
app.post('/api/auth/reset-password', validateRequest(resetPasswordSchema), handleResetPassword);
app.post('/api/auth/login', validateRequest(adminLoginSchema), handleAdminLogin);
app.post('/api/auth/register', validateRequest(registerSchema), handleRegister);
app.post('/api/auth/logout', handleAdminLogout);

// Core Modules
app.use('/api/halls', hallRouter);
app.use('/api/availability', availabilityRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/admin', adminRouter);

// Serve built React frontend in production (single-service deploy)
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

// Global Error Handler
app.use(errorHandler);

export default app;
