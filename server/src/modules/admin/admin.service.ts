import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/db';
import { ENV } from '../../config/env';
import { formatHall } from '../halls/hall.service';
import { sendBookingConfirmedEmail, sendBookingCancelledEmail } from '../../services/email.service';
import { createAndSendOtp, verifyOtpCode, getOtpEntry } from '../../services/otp.service';

export const validateCredentialsAndSendOtp = async (email: string, password: string) => {
  const admin = await prisma.adminUser.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (!admin) {
    throw new Error('Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    throw new Error('Invalid email or password');
  }

  const isAdmin =
    admin.role === 'SUPER_ADMIN' ||
    admin.role === 'ADMIN' ||
    admin.email.toLowerCase() === 'admin@hallbooking.com';

  // For Admin users: NO OTP REQUIRED! Direct login!
  if (isAdmin) {
    const token = jwt.sign(
      {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
      ENV.JWT_SECRET,
      { expiresIn: '30d' }
    );

    return {
      requiresOtp: false,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
      token,
      email: admin.email,
      name: admin.name,
    };
  }

  // For regular users: require 6-digit Gmail OTP
  const user = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  };

  const otp = await createAndSendOtp(admin.email, user, 'LOGIN');

  return {
    requiresOtp: true,
    email: admin.email,
    name: admin.name,
    otp,
  };
};

export const initiateSignupAndSendOtp = async (name: string, email: string, password: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await prisma.adminUser.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new Error('An account with this email already exists. Please log in.');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const otp = await createAndSendOtp(
    normalizedEmail,
    { email: normalizedEmail, name: name.trim(), role: 'USER' },
    'SIGNUP',
    passwordHash
  );

  return {
    email: normalizedEmail,
    name: name.trim(),
    otp,
  };
};

export const verifyOtpAndGenerateToken = async (email: string, otp: string) => {
  const result = await verifyOtpCode(email, otp);

  if (!result.success) {
    throw new Error(result.error || 'Invalid verification code');
  }

  let user = result.user;

  // If this was a signup verification, create the user in database now!
  if (result.type === 'SIGNUP' && result.pendingUser) {
    const created = await prisma.adminUser.create({
      data: {
        name: result.pendingUser.name,
        email: result.pendingUser.email,
        passwordHash: result.pendingUser.passwordHash,
        role: 'USER',
      },
    });

    user = {
      id: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
    };
  }

  if (!user) {
    throw new Error('User profile could not be resolved');
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    ENV.JWT_SECRET,
    { expiresIn: '30d' }
  );

  return {
    admin: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    token,
  };
};

export const resendOtpForUser = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const cached = getOtpEntry(normalizedEmail);
  const admin = await prisma.adminUser.findUnique({
    where: { email: normalizedEmail },
  });

  if (!admin && !cached) {
    throw new Error('No active verification session or account found for this email');
  }

  const name = admin?.name || cached?.userData.name || 'Valued Guest';
  const role = admin?.role || cached?.userData.role || 'USER';
  const id = admin?.id || cached?.userData.id || 0;
  const type = cached?.type || (admin ? 'LOGIN' : 'SIGNUP');
  const pendingPasswordHash = cached?.pendingUser?.passwordHash;

  const otp = await createAndSendOtp(
    normalizedEmail,
    { id, email: normalizedEmail, name, role },
    type,
    pendingPasswordHash
  );

  return {
    email: normalizedEmail,
    name,
    otp,
  };
};

export const initiatePasswordReset = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await prisma.adminUser.findUnique({
    where: { email: normalizedEmail },
  });

  // Always return a generic response if the account doesn't exist (prevents email enumeration)
  if (!user) {
    return { email: normalizedEmail, sent: false };
  }

  await createAndSendOtp(
    user.email,
    { id: user.id, email: user.email, name: user.name, role: user.role },
    'RESET'
  );

  return { email: user.email, sent: true };
};

export const confirmPasswordReset = async (
  email: string,
  otp: string,
  newPassword: string
) => {
  const normalizedEmail = email.toLowerCase().trim();
  const result = await verifyOtpCode(normalizedEmail, otp);

  if (!result.success) {
    throw new Error(result.error || 'Invalid or expired reset code');
  }

  if (result.type !== 'RESET') {
    throw new Error('Invalid reset code. Please request a new password reset code.');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.adminUser.update({
    where: { email: normalizedEmail },
    data: { passwordHash },
  });

  return { email: normalizedEmail };
};

export const adminLogin = async (email: string, password: string) => {
  const admin = await prisma.adminUser.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (!admin) {
    throw new Error('Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    throw new Error('Invalid email or password');
  }

  const token = jwt.sign(
    {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    },
    ENV.JWT_SECRET,
    { expiresIn: '30d' }
  );

  return {
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    },
    token,
  };
};

export const registerUser = async (name: string, email: string, password: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await prisma.adminUser.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new Error('An account with this email already exists');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await prisma.adminUser.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    },
  });

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    ENV.JWT_SECRET,
    { expiresIn: '8h' }
  );

  return {
    admin: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    token,
  };
};

export const getAdminBookings = async (filters: {
  status?: string;
  hallId?: number;
  date?: string;
  search?: string;
}) => {
  const where: any = {};

  if (filters.status && filters.status !== 'ALL') {
    where.status = filters.status;
  }

  if (filters.hallId) {
    where.hallId = filters.hallId;
  }

  if (filters.date) {
    const startDate = new Date(`${filters.date}T00:00:00.000Z`);
    const endDate = new Date(`${filters.date}T23:59:59.999Z`);
    where.date = { gte: startDate, lte: endDate };
  }

  if (filters.search) {
    const q = filters.search.trim();
    if (q) {
      where.OR = [
        { bookingRef: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { customerEmail: { contains: q, mode: 'insensitive' } },
        { customerPhone: { contains: q, mode: 'insensitive' } },
      ];
    }
  }

  const bookings = await prisma.booking.findMany({
    where,
    include: {
      hall: true,
      timeSlot: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return bookings.map((b) => ({
    ...b,
    hall: formatHall(b.hall),
  }));
};

export const getAdminBookingById = async (id: number) => {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      hall: true,
      timeSlot: true,
    },
  });

  if (!booking) return null;

  return {
    ...booking,
    hall: formatHall(booking.hall),
  };
};

export const confirmBooking = async (id: number) => {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { hall: true, timeSlot: true },
  });

  if (!booking) {
    throw new Error('Booking not found');
  }

  if (booking.status === 'CONFIRMED') {
    return booking;
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: 'CONFIRMED' },
    include: { hall: true, timeSlot: true },
  });

  sendBookingConfirmedEmail({
    bookingRef: updated.bookingRef,
    customerName: updated.customerName,
    customerEmail: updated.customerEmail,
    hallName: updated.hall.name,
    date: updated.date.toISOString().split('T')[0],
    timeSlotLabel: updated.timeSlot.label,
    timeSlotTime: `${updated.timeSlot.startTime} - ${updated.timeSlot.endTime}`,
    totalAmount: updated.totalAmount,
    guestCount: updated.guestCount,
    location: updated.hall.location,
  }).catch(console.error);

  return updated;
};

export const cancelBooking = async (id: number, reason?: string) => {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { hall: true, timeSlot: true },
  });

  if (!booking) {
    throw new Error('Booking not found');
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      paymentStatus: booking.paymentStatus === 'PAID' ? 'REFUNDED' : booking.paymentStatus,
    },
    include: { hall: true, timeSlot: true },
  });

  sendBookingCancelledEmail({
    bookingRef: updated.bookingRef,
    customerName: updated.customerName,
    customerEmail: updated.customerEmail,
    hallName: updated.hall.name,
    date: updated.date.toISOString().split('T')[0],
    timeSlotLabel: updated.timeSlot.label,
    timeSlotTime: `${updated.timeSlot.startTime} - ${updated.timeSlot.endTime}`,
    totalAmount: updated.totalAmount,
    reason,
  }).catch(console.error);

  return updated;
};

export const exportBookingsToCsv = async () => {
  const bookings = await prisma.booking.findMany({
    include: { hall: true, timeSlot: true },
    orderBy: { createdAt: 'desc' },
  });

  const headers = [
    'Booking Reference',
    'Hall Name',
    'Date',
    'Time Slot',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Guests',
    'Amount (INR)',
    'Status',
    'Payment Status',
    'Created At',
  ];

  const rows = bookings.map((b) => [
    `"${b.bookingRef}"`,
    `"${b.hall.name}"`,
    `"${b.date.toISOString().split('T')[0]}"`,
    `"${b.timeSlot.label} (${b.timeSlot.startTime}-${b.timeSlot.endTime})"`,
    `"${b.customerName}"`,
    `"${b.customerEmail}"`,
    `"${b.customerPhone}"`,
    b.guestCount || '',
    b.totalAmount,
    `"${b.status}"`,
    `"${b.paymentStatus}"`,
    `"${b.createdAt.toISOString()}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
};

export const getDashboardStats = async () => {
  const totalBookings = await prisma.booking.count();
  const pendingBookings = await prisma.booking.count({ where: { status: 'PENDING' } });
  const confirmedBookings = await prisma.booking.count({ where: { status: 'CONFIRMED' } });

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  const todayBookings = await prisma.booking.count({
    where: {
      date: { gte: todayStart, lte: todayEnd },
      status: { in: ['CONFIRMED', 'PENDING'] },
    },
  });

  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const revenueAgg = await prisma.booking.aggregate({
    _sum: { totalAmount: true },
    where: {
      createdAt: { gte: firstDayOfMonth },
      status: { in: ['CONFIRMED', 'COMPLETED'] },
    },
  });

  const totalHalls = await prisma.hall.count({ where: { isActive: true } });
  const totalSlotsCount = await prisma.hallTimeSlot.count();
  // Simple occupancy calculation based on current month bookings
  const monthlyConfirmedCount = await prisma.booking.count({
    where: {
      createdAt: { gte: firstDayOfMonth },
      status: { in: ['CONFIRMED', 'COMPLETED'] },
    },
  });

  const possibleSlotsPerMonth = Math.max(1, totalSlotsCount * 30);
  const occupancyRate = Math.min(100, Math.round((monthlyConfirmedCount / possibleSlotsPerMonth) * 100));

  return {
    totalBookings,
    pendingBookings,
    confirmedBookings,
    todayBookings,
    monthlyRevenue: revenueAgg._sum.totalAmount || 0,
    occupancyRate,
    totalHalls,
  };
};
