# UCampus Backend v3 — Enterprise SaaS API

Production-ready Node.js + Express + MongoDB backend for campus food ordering.
Built to Swiggy/Zomato-level standards: clean architecture, hybrid auth, full security stack.

---

## 🏗️ Architecture

```
backend/
├── server.js              # Entry point — boot sequence, graceful shutdown
├── app.js                 # Express factory — all middleware wired here
├── config/
│   ├── db.js              # Mongoose connection + reconnect + graceful close
│   └── env.js             # Fail-fast env validation at startup
├── constants/
│   └── index.js           # HTTP codes, error codes, roles, statuses
├── models/
│   ├── User.js            # Full auth model (password, OTP, lock, reset)
│   ├── Vendor.js
│   ├── MenuItem.js
│   └── Order.js
├── services/              # ← ALL business logic lives here
│   ├── authService.js
│   ├── orderService.js
│   ├── vendorService.js
│   └── adminService.js
├── controllers/           # ← Request/response only, delegates to services
│   ├── authController.js
│   ├── orderController.js
│   ├── vendorController.js
│   └── adminController.js
├── routes/
│   ├── authRoutes.js
│   ├── vendorRoutes.js
│   ├── orderRoutes.js
│   └── adminRoutes.js
├── middleware/
│   ├── authMiddleware.js  # JWT protect, role guard, token signing
│   ├── errorHandler.js    # Global error handler + 404
│   ├── rateLimiter.js     # Fine-grained rate limiters per route
│   └── validate.js        # Generic Joi validation middleware factory
├── validators/
│   ├── authValidator.js   # Joi schemas for all auth routes
│   ├── orderValidator.js
│   └── vendorValidator.js
└── utils/
    ├── AppError.js        # Custom operational error class
    ├── generateOtp.js     # Cryptographically secure OTP
    ├── logger.js          # Winston logger (dev: colored, prod: JSON)
    └── sendEmail.js       # Nodemailer + retry logic + HTML templates
```

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your values
```

**Minimum required values in `.env`:**
```
MONGO_URI=mongodb://localhost:27017/ucampus
JWT_SECRET=<min 32 chars, random>
JWT_REFRESH_SECRET=<different random string>
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=you@gmail.com
EMAIL_PASS=your_app_password
```

### 3. Run
```bash
npm run dev       # Development (nodemon + colored logs)
npm start         # Production
```

### 4. Verify health
```
GET http://localhost:5000/health
```

### 5. Seed data (requires admin JWT)
```
POST http://localhost:5000/api/admin/seed
Authorization: Bearer <admin_token>
```

---

## 🔐 Auth System

### Hybrid: Password + OTP

| Flow | Endpoint | Method |
|------|----------|--------|
| Register | `/api/auth/register` | POST |
| Login (password) | `/api/auth/login` | POST |
| Send OTP | `/api/auth/send-otp` | POST |
| Verify OTP | `/api/auth/verify-otp` | POST |
| Resend OTP | `/api/auth/resend-otp` | POST |
| Forgot Password | `/api/auth/forgot-password` | POST |
| Reset Password | `/api/auth/reset-password` | POST |
| Change Password | `/api/auth/change-password` | PATCH |
| Refresh Token | `/api/auth/refresh-token` | POST |
| Get Profile | `/api/auth/me` | GET |
| Update Profile | `/api/auth/me` | PATCH |

### Token System
- **Access Token**: Short-lived (default 15m). Sent in `Authorization: Bearer <token>`.
- **Refresh Token**: Long-lived (default 7d). Used to obtain a new access token.
- **RememberMe**: Extends access token to 30d when `rememberMe: true`.

### Account Security
| Feature | Config |
|---------|--------|
| Max login attempts | 5 (then 15min lockout) |
| OTP expiry | 10 min (env: `OTP_EXPIRY_MINUTES`) |
| OTP max attempts | 5 (then clear + require resend) |
| OTP resend cooldown | 30s (env: `OTP_RESEND_COOLDOWN_SECONDS`) |
| Password reset expiry | 30 min (env: `PASSWORD_RESET_EXPIRY_MINUTES`) |
| Bcrypt rounds | 12 (env: `BCRYPT_ROUNDS`) |

---

## 🛡️ Security Stack

| Layer | Implementation |
|-------|---------------|
| HTTP headers | `helmet` |
| CORS | Allowlist-based, credentials supported |
| Rate limiting | Per-route limiters (login, OTP, register, reset) + global 1000/15min |
| NoSQL injection | `express-mongo-sanitize` |
| XSS | Inline HTML-tag stripper on req.body + req.query |
| Payload size | 10kb JSON limit |
| Brute force | Account lockout after 5 failed logins |
| Token security | Separate secrets for access & refresh tokens |
| Password | bcrypt (12 rounds) + strength validation |
| OTP | `crypto.randomInt` (no modulo bias) + hashed in DB |
| Timing attacks | Dummy bcrypt compare on unknown email |
| Error leakage | Production errors stripped of stack traces |

---

## 📋 API Response Format

**Success:**
```json
{ "success": true, "message": "...", "data": {...} }
```

**Error:**
```json
{ "success": false, "message": "Human-readable message", "errorCode": "MACHINE_READABLE_CODE" }
```

**Error Codes:**
```
VALIDATION_ERROR | INVALID_CREDENTIALS | ACCOUNT_LOCKED | TOKEN_EXPIRED |
TOKEN_INVALID | OTP_EXPIRED | OTP_INVALID | OTP_TOO_MANY_ATTEMPTS |
DUPLICATE_KEY | NOT_FOUND | FORBIDDEN | TOO_MANY_REQUESTS | INTERNAL_ERROR
```

---

## ⚡ Rate Limits

| Endpoint | Window | Max |
|----------|--------|-----|
| POST /register | 1 hour | 5 |
| POST /login | 15 min | 10 (failed only) |
| POST /send-otp | 15 min | 5 |
| POST /verify-otp | 15 min | 15 |
| POST /forgot-password | 1 hour | 3 |
| POST /reset-password | 1 hour | 3 |
| Global (all routes) | 15 min | 1000 |

---

## 🔌 Full API Reference

### Auth
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/send-otp
POST   /api/auth/verify-otp
POST   /api/auth/resend-otp
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
POST   /api/auth/refresh-token
PATCH  /api/auth/change-password   [protected]
GET    /api/auth/me                 [protected]
PATCH  /api/auth/me                 [protected]
```

### Vendors
```
GET    /api/vendors
GET    /api/vendors/:outletId
GET    /api/vendors/:outletId/menu
POST   /api/vendors                         [admin]
PATCH  /api/vendors/:outletId               [vendor|admin]
PATCH  /api/vendors/:outletId/toggle        [admin]
POST   /api/vendors/:outletId/menu          [vendor|admin]
PATCH  /api/vendors/:outletId/menu/:itemId  [vendor|admin]
DELETE /api/vendors/:outletId/menu/:itemId  [vendor|admin]
```

### Orders
```
POST   /api/orders                          [student]
GET    /api/orders/my                       [student]
GET    /api/orders/vendor/:outletId         [vendor|admin]
GET    /api/orders                          [admin]
GET    /api/orders/stats                    [admin]
PATCH  /api/orders/:orderId/status          [vendor|admin]
```

### Admin
```
GET    /api/admin/users                     [admin]
PATCH  /api/admin/users/:id/toggle          [admin]
DELETE /api/admin/users/:id                 [admin]
POST   /api/admin/seed                      [admin]
```

---

## 🧪 Edge Cases Handled

| Case | Behaviour |
|------|-----------|
| Missing fields | 400 + specific Joi message |
| Invalid email format | 400 INVALID_EMAIL |
| Weak password | 400 WEAK_PASSWORD |
| Duplicate email | 409 EMAIL_EXISTS |
| Wrong password | 401 + attempts remaining |
| Account locked | 429 + unlock time |
| Expired OTP | 410 OTP_EXPIRED |
| Wrong OTP | 401 + attempts remaining |
| Too many OTP attempts | 429 + require resend |
| OTP resend too soon | 429 + wait seconds |
| Expired JWT | 401 TOKEN_EXPIRED |
| Invalid JWT | 401 TOKEN_INVALID |
| Role mismatch | 403 FORBIDDEN |
| User deleted mid-session | 401 UNAUTHORIZED |
| Password changed mid-session | 401 PASSWORD_CHANGED |
| DB duplicate key | 409 DUPLICATE_KEY |
| Email send failure | OTP rolled back, 500 EMAIL_FAILURE |
| Unknown routes | 404 NOT_FOUND |
| Server crash | Logged, 500 INTERNAL_ERROR (no stack in prod) |

---

## 📧 Email Configuration (Gmail)

1. Enable 2-Step Verification on your Google account
2. Go to Security → App Passwords → Generate
3. Use that 16-character password as `EMAIL_PASS`

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=you@gmail.com
EMAIL_PASS=xxxx xxxx xxxx xxxx
```

---

## 🧰 Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Environment |
| `PORT` | No | `5000` | HTTP port |
| `MONGO_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Access token secret (32+ chars) |
| `JWT_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | **Yes** | — | Refresh token secret |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token TTL |
| `BCRYPT_ROUNDS` | No | `12` | Bcrypt cost factor |
| `OTP_LENGTH` | No | `6` | OTP digit count |
| `OTP_EXPIRY_MINUTES` | No | `10` | OTP validity window |
| `OTP_MAX_ATTEMPTS` | No | `5` | Wrong OTP tries before clear |
| `OTP_RESEND_COOLDOWN_SECONDS` | No | `30` | Resend throttle |
| `PASSWORD_RESET_EXPIRY_MINUTES` | No | `30` | Reset link TTL |
| `EMAIL_HOST` | **Yes** | — | SMTP host |
| `EMAIL_PORT` | No | `587` | SMTP port |
| `EMAIL_SECURE` | No | `false` | TLS from start |
| `EMAIL_USER` | **Yes** | — | SMTP username |
| `EMAIL_PASS` | **Yes** | — | SMTP password / app password |
| `EMAIL_FROM` | No | `UCampus <noreply@ucampus.dev>` | From name |
| `CLIENT_URL` | No | `http://localhost:5173` | Frontend URL for CORS + reset links |
