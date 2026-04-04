# 🔐 auth-system

> Production-ready authentication backend built from scratch — no Auth0, no Clerk, no shortcuts.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)

---

## What makes this different

Most auth implementations store refresh tokens as plain text and use a single JWT secret for everything. One database breach = every user compromised, forever.

This project takes a different approach:

- Refresh tokens are **never stored as plain text** — hashed with HMAC SHA-256 before saving
- **Separate secrets** for access and refresh tokens
- **Token rotation** on every refresh — old token dies immediately, replay attacks become impossible
- **Per-device session tracking** — know exactly which device is logged in
- **Logout all devices** — revoke every session with a single query

---

## Features

| Feature | Implementation |
|---|---|
| Access Token | JWT · 15 minute expiry · stateless |
| Refresh Token | JWT · 7 day expiry · tracked in DB |
| Token Rotation | Old token replaced on every refresh |
| Token Hashing | HMAC SHA-256 via Node.js `crypto` |
| Password Hashing | bcrypt with salt rounds |
| Session Management | Per-device · IP + user-agent tracked |
| Logout All Devices | Bulk session revoke · one query |
| OTP Verification | `crypto.randomInt()` · 10 min expiry |
| Email | Custom HTML template · Nodemailer |
| Request Logging | Morgan middleware |

---

## Tech Stack

```
Runtime    →  Node.js
Framework  →  Express.js
Database   →  MongoDB + Mongoose
Auth       →  JWT (jsonwebtoken)
Password   →  bcrypt
Tokens     →  Node.js crypto (HMAC SHA-256)
Email      →  Nodemailer
Cookies    →  cookie-parser
Logging    →  Morgan
Config     →  dotenv
```

---

## Project Structure

```
auth-system/
├── src/
│   ├── config/
│   │   └── config.js          # env variables — centralized
│   ├── controllers/
│   │   └── auth.controller.js # register, login, logout, otp, etc.
│   ├── models/
│   │   ├── user.model.js      # User schema
│   │   ├── session.model.js   # Session schema (refreshTokenHash)
│   │   └── otp.model.js       # OTP schema
│   ├── routes/
│   │   └── auth.routes.js     # all auth routes
│   ├── middleware/
│   │   └── auth.middleware.js # protect routes
│   └── utils/
│       └── otp.util.js        # generateOTP + getOtpHTML
├── server.js
├── .env.example
├── .gitignore
└── package.json
```

---

## API Endpoints

```
POST   /api/auth/register        →  Register new user
POST   /api/auth/login           →  Login + create session
GET    /api/auth/me              →  Get current user (protected)
POST   /api/auth/refresh-token   →  Rotate refresh token
POST   /api/auth/logout          →  Logout current device
POST   /api/auth/logout-all      →  Logout all devices
POST   /api/auth/send-otp        →  Send OTP to email
POST   /api/auth/verify-otp      →  Verify OTP
```

---

## Database Schema

### User
```js
{
  username:   String  // unique
  email:      String  // unique
  password:   String  // bcrypt hashed
  isVerified: Boolean // default: false
  timestamps: true
}
```

### Session
```js
{
  userId:           ObjectId  // ref: User
  refreshTokenHash: String    // HMAC SHA-256 — never plain text
  ip:               String
  userAgent:        String
  revoked:          Boolean   // default: false
  timestamps: true
}
```

### OTP
```js
{
  userId:    ObjectId  // ref: User
  otp:       String
  used:      Boolean   // default: false
  timestamps: true
}
```

---

## How Token Rotation Works

```
1. User logs in
   → Access Token  (15m) sent in response
   → Refresh Token (7d)  sent in httpOnly cookie
   → Refresh Token hashed → saved in Session DB

2. Access token expires
   → Client hits POST /refresh-token
   → Server verifies refresh token (jwt.verify)
   → Server rehashes token with crypto → finds session in DB
   → New access token + new refresh token generated
   → Old hash replaced with new hash in DB
   → Old token is now permanently dead

3. Attacker tries old stolen token
   → Rehash produces old hash
   → DB lookup: session not found (hash replaced)
   → 401 Invalid session
   → Attack blocked automatically
```

---

## Why `crypto` for tokens, not `bcrypt`

```
bcrypt  → random salt on every hash
          same input → DIFFERENT output every time
          perfect for passwords
          useless for token comparison ❌

crypto  → deterministic (HMAC with fixed secret)
          same input → SAME output every time
          perfect for tokens
          rehash at comparison = exact match ✅
```

Using `bcrypt` for refresh tokens will break your logout system. Ask me how I know.

---

## Getting Started

### Prerequisites

```
Node.js  >= 18
MongoDB  (local or Atlas)
Gmail account (for Nodemailer)
```

### Installation

```bash
# clone the repo
git clone https://github.com/Ayush93898/auth-system.git
cd auth-system

# install dependencies
npm install

# setup environment variables
cp .env.example .env
```

### Environment Variables

```env
# Server
PORT=3000
NODE_ENV=development

# Database
MONGO_URI=mongodb://localhost:27017/auth-system

# JWT — use different secrets for access and refresh
JWT_ACCESS_SECRET=your_access_secret_here
JWT_REFRESH_SECRET=your_refresh_secret_here
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Email (Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password
```

> **Note:** For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833), not your regular password.

### Run

```bash
# development
npm run dev

# production
npm start
```

---

## Example Requests

### Register
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"ayush_dev","email":"ayush@example.com","password":"Test@1234"}'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ayush@example.com","password":"Test@1234"}'
```

### Refresh Token
```bash
curl -X POST http://localhost:3000/api/auth/refresh-token \
  --cookie "refreshToken=<your_refresh_token>"
```

### Get Me (Protected)
```bash
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <your_access_token>"
```

---

## Security Decisions

**Why httpOnly cookies for refresh token?**
JavaScript cannot access httpOnly cookies — XSS attacks cannot steal the refresh token.

**Why separate JWT secrets?**
If `JWT_ACCESS_SECRET` leaks, refresh tokens remain safe. Two attack surfaces instead of one.

**Why HMAC SHA-256 instead of bcrypt for tokens?**
bcrypt is non-deterministic — it cannot be used for comparison without storing the token in plain text. HMAC produces the same hash every time, allowing direct DB lookup.

**Why `revoked: true` instead of deleting sessions?**
Keeps audit trail — you know when, from where, and which device a session was revoked. Useful for security dashboards and detecting suspicious activity.

---

## What I Learned Building This

- `bcrypt` and `crypto` solve different problems and are not interchangeable
- Stateless JWT alone cannot support logout-from-all-devices — you need a session layer
- Token rotation makes stolen tokens self-destruct without any manual intervention
- `secure: true` in cookies breaks `localhost` — always use `config.NODE_ENV === 'production'`
- Separate JWT secrets are non-negotiable in production

---



## Author

**Ayush** — [@Ayush93898](https://github.com/Ayush93898)


