# GrandVenues — Party & Wedding Hall Booking System: Complete Project Q&A

This document covers every technical, architectural, functional, security, database, and operational question that can be asked about the **GrandVenues (Party & Wedding Hall Booking System)** project, with answers grounded directly in the codebase.

---

## 1. Project Overview & Features

### Q1. What is GrandVenues and what problem does it solve?
**Answer:**  
GrandVenues is a full-stack web application for browsing party and wedding halls, checking real-time slot availability by date, reserving venues online with conflict and race-condition protection, tracking/cancelling bookings via a unique reference ID (`HALL-YYYY-XXXXX`), and managing halls, bookings, and revenue from an admin dashboard.  
It solves common manual venue-booking issues: double-booking of overlapping time slots (e.g., booking a Morning slot when Full Day is already reserved), lack of transparent pricing/availability, and manual tracking of booking status and payments.

### Q2. Who are the users of the system and what can each role do?
**Answer:**  
- **Customers / Regular Users (`USER`):** Sign up/log in (with email + password + 6-digit Gmail OTP), browse and filter halls, view hall details and tariff breakdowns, check real-time date/slot availability, submit a booking, pay online (or reserve as `PENDING`/`UNPAID`), and track or cancel their booking using `bookingRef`.
- **Admin / Staff (`SUPER_ADMIN`, `ADMIN`, `STAFF`):** Log in directly without OTP (for `SUPER_ADMIN`, `ADMIN`, or `admin@hallbooking.com`), view dashboard analytics, filter/search bookings, export bookings to CSV, confirm or cancel bookings, and create, update, delete, or upload photos for halls.

### Q3. How is the repository structured?
**Answer:**  
It is a monorepo with two main apps orchestrated from the root `package.json`:
- **`/client`** (`hall-booking-client`): React 18 + Vite + TypeScript + Tailwind CSS frontend (port `5173`).
- **`/server`** (`hall-booking-server`): Node.js + Express + TypeScript + Prisma ORM backend (port `5000`).
- **Root (`package.json`, `start.bat`):** Uses `concurrently` to run both `server` and `client` in dev mode (`npm run dev`), install all dependencies (`npm run install:all`), build both (`npm run build`), and seed the database (`npm run seed`).

---

## 2. Tech Stack & Architecture

### Q4. What is the complete tech stack?
**Answer:**
- **Frontend (`/client`):** React 18, TypeScript, Vite 6, React Router v6, Zustand (global state), Axios (HTTP client + interceptors), React Hook Form (form validation), Tailwind CSS, Framer Motion, Lucide React, React Hot Toast, `date-fns`, `@emailjs/browser`.
- **Backend (`/server`):** Node.js, Express 4, TypeScript (`tsx` for dev/scripts, `tsc` for build), Prisma ORM 5, SQLite (`dev.db`), Zod (request validation), `jsonwebtoken` (JWT), `bcryptjs` (password hashing), Multer (image uploads), Nodemailer + `@emailjs/nodejs` (emails/OTPs), Helmet, CORS, `express-rate-limit`, `cookie-parser`.

### Q5. Why was Prisma with SQLite chosen, and can it switch to PostgreSQL?
**Answer:**  
SQLite (`provider = "sqlite"` in `server/prisma/schema.prisma`) requires zero external database installation, making local setup and demos frictionless (`dev.db` file). Because data access goes through Prisma Client, migrating to PostgreSQL or Supabase only requires changing `provider = "postgresql"` in `schema.prisma`, updating `DATABASE_URL` in `server/.env`, and running `npx prisma db push` / migrations (plus replacing JSON-stringified `images`/`amenities` with native array/JSON columns if desired).

### Q6. How is the backend organized?
**Answer:**  
The backend follows a **modular layered architecture** inside `server/src/`:
- **`config/`**: `env.ts` (environment variables) and `db.ts` (Prisma client singleton).
- **`middleware/`**: `auth.middleware.ts` (JWT verification), `validate.middleware.ts` (Zod validation), `errorHandler.ts` (centralized error formatting).
- **`modules/`**: Feature modules (`halls`, `availability`, `bookings`, `admin`), each separated into `*.router.ts`, `*.controller.ts`, `*.service.ts`, and `*.schema.ts`.
- **`services/`**: Cross-cutting services (`email.service.ts`, `emailjs.service.ts`, `otp.service.ts`, `payment.service.ts`).

---

## 3. Database Schema & Data Modeling

### Q7. Explain the Prisma database models and their relationships.
**Answer:**  
Defined in `server/prisma/schema.prisma`:
1. **`Hall`**: Stores venue details (`id`, `name`, `description`, `capacity`, `location`, `pricePerSlot`, `images`, `amenities`, `isActive`, timestamps). Has one-to-many relations to `Booking` and `HallTimeSlot`.
2. **`TimeSlot`**: Master list of slots (`id`, `label` like `"Morning"`, `"Evening"`, `"Full Day"`, `startTime`, `endTime`, `defaultPrice`).
3. **`HallTimeSlot`**: Join table between `Hall` and `TimeSlot` with an optional `price` override (`Float?`). Enforces `@@unique([hallId, timeSlotId])` and `onDelete: Cascade` so each hall can only link a given slot once.
4. **`Booking`**: Stores `bookingRef` (`@unique`), `hallId`, `timeSlotId`, `date` (UTC midnight), `status` (`PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`), customer info (`customerName`, `customerEmail`, `customerPhone`, `guestCount`, `specialRequests`), and payment info (`totalAmount`, `paymentStatus` = `UNPAID` | `PAID` | `REFUNDED`, `paymentId`).
5. **`AdminUser`**: Stores user/admin accounts (`id`, `email` `@unique`, `passwordHash`, `name`, `role` defaulting to `STAFF`). Regular signups are created with `role: 'USER'`.

### Q8. Why are `images` and `amenities` stored as `String` in `Hall` instead of `String[]`?
**Answer:**  
SQLite does not support native scalar array columns (`String[]`) in Prisma. Therefore, `images` and `amenities` are stored as JSON-serialized strings (`@default("[]")`) and parsed into arrays by `formatHall()` in `hall.service.ts` before sending responses to the client.

### Q9. How is slot pricing calculated?
**Answer:**  
In both `availability.service.ts` and `booking.service.ts`, pricing follows a 3-level fallback hierarchy:
```ts
const totalAmount = slotOverride?.price ?? hall.pricePerSlot ?? timeSlot.defaultPrice;
```
1. Hall-specific slot override price (`HallTimeSlot.price`)
2. Hall base price (`Hall.pricePerSlot`)
3. Global slot default price (`TimeSlot.defaultPrice`)

---

## 4. Availability, Overlap Rules & Concurrency

### Q10. How does slot overlap/conflict detection work?
**Answer:**  
A hall supports three slots: **Morning** (`09:00 - 14:00`), **Evening** (`18:00 - 23:00`), and **Full Day** (`09:00 - 23:00`).  
In `availability.service.ts` and `booking.service.ts`:
- Only bookings with `status IN ['CONFIRMED', 'PENDING']` for that `hallId` and `date` block availability (`CANCELLED` bookings free the slot).
- **If `Full Day` is booked:** Morning, Evening, and Full Day are all marked unavailable.
- **If `Morning` or `Evening` is booked:** That specific slot is unavailable, **and `Full Day` is also marked unavailable** (because the full day overlaps with Morning/Evening).
- **If `Morning` is booked and `Evening` is free:** `Evening` remains available.

### Q11. How does the system prevent double-booking / race conditions?
**Answer:**  
In `booking.service.ts` (`createBooking`), the entire check-and-insert flow runs inside **`prisma.$transaction(async (tx) => { ... })`**:
1. Validates the date is not in the past.
2. Fetches the active hall and requested time slot.
3. Queries all `CONFIRMED` or `PENDING` bookings for that `hallId` on that date.
4. Checks `isSameSlotBooked || isFullDayAlreadyBooked || (isFullDayRequested && hasAnyExistingBooking)`. If true, throws `SLOT_ALREADY_BOOKED`.
5. Generates a unique `bookingRef` (`HALL-YYYY-XXXXX`) and creates the `Booking` record inside the same transaction.

*(Note: Under high concurrency in SQLite, write transactions are serialized by SQLite's file-level write lock; in PostgreSQL, adding a `SERIALIZABLE` isolation level or exclusion constraint would further harden concurrent writes.)*

### Q12. How are `bookingRef` IDs generated and guaranteed unique?
**Answer:**  
`generateBookingRef()` builds `HALL-${year}-${random}` using a 5-character uppercase base-36 random string. Inside the `prisma.$transaction`, `createBooking` checks `tx.booking.findUnique({ where: { bookingRef } })` in a `while (existingRef)` loop and regenerates if a collision occurs, backed by `@unique` on `Booking.bookingRef` in the database.

---

## 5. Authentication, Authorization & OTP Flow

### Q13. How does authentication work across the frontend and backend?
**Answer:**  
- **Backend:** Passwords are hashed with `bcryptjs` (`genSalt(10)`). Upon login/OTP verification, `jsonwebtoken` signs a 30-day JWT containing `{ id, email, name, role }` using `ENV.JWT_SECRET`. The token is returned in the JSON response (and/or cookie) and checked by `authenticateAdmin` middleware in `auth.middleware.ts`, which reads `req.cookies?.token` or the `Authorization: Bearer <token>` header.
- **Frontend:** `App.tsx` acts as a route gatekeeper—if `token` is missing in `useAuthStore` (initialized from `localStorage.getItem('admin_token')`), any route other than `/login`, `/signup`, or `/admin/login` redirects to `/login`. Axios (`client/src/api/client.ts`) attaches `Authorization: Bearer <token>` on every request and clears `localStorage` + redirects to `/login` on `401` responses.

### Q14. How does the 6-digit OTP flow work, and why do admins skip it?
**Answer:**  
In `admin.service.ts` (`validateCredentialsAndSendOtp`):
- **Admins** (`role === 'SUPER_ADMIN'`, `role === 'ADMIN'`, or `admin@hallbooking.com`) receive a JWT immediately after password verification (`requiresOtp: false`) for fast administrative access.
- **Regular users** (`USER`) trigger `createAndSendOtp()` in `otp.service.ts`:
  - Generates a cryptographically secure 6-digit code via `crypto.randomInt(100000, 1000000)`.
  - Attempts delivery via **EmailJS** (`sendEmailJsOtp`), falling back to **Nodemailer SMTP** (`sendLoginOtpEmail`). If both fail, an error is thrown and the OTP is **not** cached.
  - Stores the OTP in an in-memory `Map<string, OtpEntry>` (`otpCache`) keyed by normalized email with a **5-minute expiration**, **maximum 5 verification attempts**, and a 60-second background cleanup interval (`cleanupTimer.unref()`).
  - For signups (`type: 'SIGNUP'`), the user record is only written to `AdminUser` in SQLite **after** `verifyOtpCode()` succeeds.

---

## 6. Payments, Booking Lifecycle & Notifications

### Q15. What are the booking and payment statuses, and how do they transition?
**Answer:**
- **Booking `status`:** `PENDING` → `CONFIRMED` (upon payment verification or admin confirmation) or `CANCELLED` (by customer or admin) or `COMPLETED`.
- **Payment `paymentStatus`:** `UNPAID` → `PAID` (upon `POST /api/bookings/:bookingRef/pay`) → `REFUNDED` (automatically set when a `PAID` booking is cancelled via `cancelBookingByCustomer`).

### Q16. How does payment integration work?
**Answer:**  
In `server/src/services/payment.service.ts`:
- **Production / Razorpay mode:** If `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set in `.env`, `createPaymentOrder` calls `POST https://api.razorpay.com/v1/orders` (converting rupees to paise: `Math.round(amount * 100)`). `verifyPaymentSignature` validates the Razorpay webhook/checkout signature using HMAC-SHA256 (`crypto.createHmac('sha256', ENV.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex')`).
- **Development / Mock mode:** When Razorpay keys are absent, it returns a mock order (`order_mock_...`, `isMock: true`), and `verifyPaymentSignature` accepts `order_mock_` orders automatically so the full booking-to-payment flow works offline.

### Q17. How are email notifications handled?
**Answer:**  
`booking.service.ts` and `admin.service.ts` call `email.service.ts` functions (`sendBookingReceivedEmail`, `sendBookingConfirmedEmail`, `sendBookingCancelledEmail`, `sendAdminNewBookingAlert`) in a **fire-and-forget** pattern (`.catch(console.error)`), so slow or failing SMTP servers do not block or roll back booking creation/confirmation responses. Nodemailer also supports a mock transport fallback when SMTP credentials are not configured.

---

## 7. API Endpoints & Security

### Q18. What are all the API endpoints exposed by the server?
**Answer:**
- **Health:** `GET /api/health`
- **Auth (`/api/auth/*` and `/api/admin/auth/*`):**
  - `POST /api/auth/send-otp` (login step 1)
  - `POST /api/auth/register-otp` (signup step 1)
  - `POST /api/auth/verify-otp`
  - `POST /api/auth/resend-otp`
  - `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`
  - `GET /api/admin/auth/me` (protected)
- **Halls (`/api/halls`):** `GET /`, `GET /:id`
- **Availability (`/api/availability`):** `GET /?hallId=...&date=...`
- **Bookings (`/api/bookings`):**
  - `POST /` (create booking)
  - `GET /:bookingRef` (track booking)
  - `PATCH /:bookingRef/cancel` (customer cancel)
  - `POST /:bookingRef/pay` (confirm payment)
- **Admin (`/api/admin/*`, all protected by `authenticateAdmin`):**
  - `GET /stats`
  - `GET /bookings`, `GET /bookings/export` (CSV), `GET /bookings/:id`, `PATCH /bookings/:id/confirm`, `PATCH /bookings/:id/cancel`
  - `GET /halls`, `POST /halls`, `PUT /halls/:id`, `DELETE /halls/:id`
  - `POST /upload` (Multer single image upload, field `image`)

### Q19. What security measures are implemented?
**Answer:**
1. **HTTP Security Headers:** `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` (allows uploaded hall images on `/uploads` to load on the frontend origin).
2. **Rate Limiting:** `express-rate-limit` on `/api` (300 requests per 15-minute window).
3. **Input Validation:** Every route uses `validateRequest(zodSchema)` middleware to validate `body`, `params`, and `query` before reaching controllers; invalid inputs return HTTP 400 with field-level Zod errors.
4. **Password Hashing & JWT:** `bcryptjs` hashing + signed JWT verification.
5. **Upload Restrictions:** Multer enforces a **5 MB** file size limit and only accepts `image/*` MIME types.

---

## 8. Frontend Architecture & State

### Q20. How is frontend state managed?
**Answer:**  
Using **Zustand**:
- `useAuthStore` (`client/src/store/authStore.ts`): Manages `admin`, `token`, OTP login/signup actions (`requestLoginOtp`, `requestSignupOtp`, `verifyLoginOtp`, `resendLoginOtp`), `login`, `signup`, `logout`, and `checkAuth()`. Restores session synchronously from `localStorage` on page refresh.
- `useBookingStore` (`client/src/store/bookingStore.ts`): Holds the multi-step booking selection (`selectedHall`, `selectedDate`, `selectedSlot`) as the user navigates from `HallDetail` to `BookingPage`.

### Q21. What are the main frontend routes?
**Answer:**  
Defined in `client/src/App.tsx`:
- **Auth:** `/login`, `/signup`, `/admin/login` (rendered by `SignInCard2`), plus `/admin/legacy-login` (`AdminLogin`).
- **Customer:** `/` (`Home`), `/halls` (`Halls`), `/halls/:id` (`HallDetail`), `/book` (`BookingPage`), `/booking-success` (`BookingSuccess`), `/check-booking` (`CheckBooking`).
- **Admin:** `/admin` (`AdminDashboard`), `/admin/bookings` (`AdminBookings`), `/admin/halls` (`AdminHalls`).

---

## 9. Running, Testing, Limitations & Future Improvements

### Q22. How do you set up, seed, run, and test the project?
**Answer:**
1. **Install:** `npm run install:all`
2. **Seed database:** `npm run seed` (creates sample halls, time slots, bookings, and default admin `admin@hallbooking.com` / `admin123`)
3. **Run dev servers:** `npm run dev` (starts Express on `:5000` and Vite on `:5173`)
4. **Run automated integration tests:**
   ```bash
   cd server
   npx tsx test-api.ts
   ```
   This tests hall retrieval, slot calculations, race-condition collision guards, email dispatching, payment verification, and admin dashboard metrics.

### Q23. What are the current limitations and what would you improve for production?
**Answer:**
1. **In-memory OTP cache (`otpCache`):** Stored in Node.js process memory, so OTPs are lost on server restart and wouldn't share across multiple server instances. *Fix:* Move OTP storage to **Redis** with TTL.
2. **SQLite concurrency & scaling:** SQLite locks the database file on writes. *Fix:* Switch Prisma datasource to **PostgreSQL** with connection pooling.
3. **Permissive CORS fallback:** `app.ts` currently returns `callback(null, true)` for unknown origins in dev (`// Permissive in dev`). *Fix:* Reject disallowed origins in production (`NODE_ENV === 'production'`).
4. **Admin role check on `/api/admin/*`:** `authenticateAdmin` verifies a valid JWT, and `App.tsx` gates the UI, while regular `USER` accounts also receive a JWT. *Fix:* Add a dedicated `requireAdminRole` middleware checking `req.admin.role` (`SUPER_ADMIN`, `ADMIN`, `STAFF`) on all `/api/admin/*` endpoints.
5. **JWT in `localStorage`:** Vulnerable to XSS compared to `httpOnly`-only cookies. *Fix:* Rely exclusively on `httpOnly`, `Secure`, `SameSite` cookies in production.
6. **File uploads on local disk:** Multer saves to `server/uploads/`, which doesn't persist on ephemeral cloud containers. *Fix:* Upload to **S3 / Cloudinary / Supabase Storage**.
