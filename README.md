# TrekFast

TrekFast is a trek discovery and booking platform. Organizers publish treks, trekkers book and pay securely through Razorpay, and both sides track bookings from their dashboards.

- **Frontend:** static HTML + Tailwind CSS + vanilla JS in `Client/`
- **Backend:** Node.js + Express + MongoDB (Mongoose) in `Server/`
- **Payments:** Razorpay Orders + signature verification + optional webhook + automatic refunds on cancellation
- **Email:** Brevo, Resend, Google Apps Script, or SMTP (pluggable mailer)

## Project structure

```
Client/
  HTML/           14 pages (login, register, trek listings, booking, dashboards...)
  CSS/            input.css + compiled tailwind.css
  JS/             config.js, app.js (shared helpers) and page scripts
  Assets/         images and compressed background videos
Server/
  Server.js       Express app, static hosting, error handling, DB connection
  src/
    config.js     Environment parsing/validation
    Controller/   Auth, OTP, password reset, treks, payments, contact
    Middleware/   JWT auth/roles, uploads, rate limiting
    model/        User, Organizer, Trek, Booking, Contact, Otp
    Routes/       API routes
    utils/        Helpers, API error, OTP store, mailer
  test/           Node built-in unit tests
  .env.example    Copy to .env and fill in values
```

## Quick start

Prerequisites: Node.js 20+ (tested on 22), npm, and a MongoDB database (local or Atlas).

```bash
# 1. Install backend dependencies
npm --prefix Server install

# 2. Install frontend build tooling (only needed when changing Tailwind classes)
npm install

# 3. Create the server environment file
cp Server/.env.example Server/.env   # Windows: copy Server\.env.example Server\.env
# Edit Server/.env (see the table below)

# 4. Build the stylesheet (already committed; rebuild after HTML/JS class changes)
npm run build:css

# 5. Start the server (serves API + Client on http://localhost:3000)
npm run dev
```

Open <http://localhost:3000>. The Express server serves `Client/HTML/index.html` at `/` and all other pages/CSS/JS/assets relatively, so no separate frontend server is required.

If you prefer to serve `Client/` with another static server, set `window.TREKFAST_API_BASE` before loading `Client/JS/config.js`, or add `<meta name="trekfast-api-base" content="https://your-api.example.com">` to the page. The client also accepts a `trekfast_api_base` value in `localStorage`. By default it uses same-origin in production and `http://localhost:3000` for `file://` local previews.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret used to sign login tokens (use a long random value) |
| `PORT` | No | Server port (default `3000`) |
| `NODE_ENV` | No | `development` or `production` |
| `APP_URL` | Recommended | Public site URL used in email links; defaults to `RENDER_EXTERNAL_URL` or localhost |
| `CORS_ORIGINS` | No | Comma-separated additional browser origins. Production is same-origin by default |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | For payments | Razorpay API credentials |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Verifies `/razorpay/webhook` requests |
| `BREVO_API_KEY` / `RESEND_API_KEY` / `GMAIL_WEBAPP_URL` / `SMTP_*` / `GMAIL`+`GMAILPASS` | For email | Pick one provider (first configured wins) |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`, `SUPPORT_EMAIL` | No | Sender and support contact details |
| `OTP_PEPPER` | No | Extra secret mixed into OTP hashes (defaults to `JWT_SECRET`) |
| `OTP_FALLBACK` | No | When no mail provider is configured, return OTPs in API responses. Only for local development; defaults to enabled in dev and disabled in production unless explicitly `"true"` |

## API overview

Auth and OTP:

- `POST /sendotp`, `POST /verifyotp` — registration OTP (6 digits, 10 min TTL, resend cooldown, attempt limit, stored hashed in MongoDB)
- `POST /register` — trekker registration (requires previously verified OTP); returns JWT + user
- `POST /organizeregistration` — multipart organizer registration with uploaded documents (JPG/PNG/WEBP/PDF, max 5 MB each); requires verified OTP
- `POST /login` — role-aware login (`trekker` or `organizer`)
- `POST /send-reset-otp`, `POST /verify-reset-otp`, `POST /reset-password` — password reset flow

Public:

- `GET /gettreks` — active treks (supports `search`, `difficulty`, `state`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`; bounded to 100 results)
- `GET /treks/:id` — single active trek (used by booking page; client no longer trusts URL prices)
- `POST /contact` — contact form
- `GET /health` — health check

Organizer (`Authorization: Bearer <organizer JWT>`):

- `POST /addtrek`, `PUT /updatetrek/:id`, `DELETE /deletetrek/:id` (soft delete)
- `GET /my-treks`, `GET /getorganizertreks/:email` (legacy, owner-only)
- `GET /organizerbookings`
- `PATCH /cancelbooking/:bookingId` (owner of the booking)

Trekker (`Authorization: Bearer <trekker JWT>`):

- `POST /create-order` — validates trek/participants/seat availability and creates a Razorpay order + pending booking
- `POST /verify-payment` — verifies Razorpay signature, booking ownership, order binding and capacity; confirms once and emails both parties
- `GET /mybookings`
- `PATCH /cancelbooking/:bookingId` — cancels upcoming paid/pending bookings; paid bookings are refunded automatically

Both roles can access `PATCH /cancelbooking/:bookingId` for their own bookings only.

## Razorpay setup

1. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to `Server/.env`.
2. Optionally set `RAZORPAY_WEBHOOK_SECRET` and configure a Razorpay webhook pointing to `https://<your-domain>/razorpay/webhook` for `payment.captured`, `payment.failed`, and `order.paid`.
3. Refunds on cancellation use the Razorpay refunds API. If the refund call fails, the booking is still cancelled and the failure is stored on the booking (`refundStatus`, `refundError`) and reported to the user.

## Security notes

- Inputs are validated server-side; dynamic HTML in the client is escaped with the shared `esc()` helper.
- Organization documents are stored under `Server/uploads/` with randomized file names; only JPG/PNG/WEBP/PDF up to 5 MB are accepted.
- Login/OTP/contact/payment endpoints are rate limited in memory (single-instance). For multiple instances, move the limiter to Redis.
- Passwords are hashed with bcrypt (cost 12). OTPs are stored hashed, expire automatically, and are single-use.
- **Important:** `Server/.env` was accidentally committed in the repository history earlier. Rotate every credential that was ever present in it (MongoDB URI password, JWT secret, Razorpay keys/secrets, Brevo key, Gmail app password) and remove the file from git history with `git filter-repo` or BFG Repo-Cleaner before making the repository public. Deleting it in a new commit is not enough.

### If you use JWT in localStorage

The client currently stores the JWT in `localStorage` for compatibility with the existing static pages. XSS is mitigated by escaping rendered data, but for higher assurance consider moving to httpOnly cookies with CSRF protection.

## Tests and checks

```bash
npm test                          # Node built-in unit tests for validation helpers
# Syntax-check every server JS file (PowerShell):
Get-ChildItem Server\src,Server\Server.js -Recurse -File -Include *.js |
  ForEach-Object { node --check $_.FullName }
```

There is no automated browser/API integration suite yet. Manual smoke checklist:

1. Register a trekker (get OTP in dev fallback or email), login, browse treks.
2. Register an organizer with documents, add/edit/delete a trek, verify it appears in listings and dashboard.
3. Book a trek with Razorpay test keys, confirm booking appears in both dashboards and stats only count paid bookings.
4. Cancel a paid booking and confirm refund + cancellation emails.
5. Confirm a trekker token cannot access organizer endpoints (403) and vice versa.

## Deployment

- **Vercel (static frontend):** `vercel.json` serves the committed static files from the repo root at `/Client/HTML/...` without installing or building dependencies (`Client/CSS/tailwind.css` is committed). `/` redirects to `/Client/HTML/index.html`. The frontend automatically uses `https://trekfast.onrender.com` as its API on `*.vercel.app`; on the Render backend, add `https://trek-fast.vercel.app` to `CORS_ORIGINS`.
- **Render (Express API + optional static frontend):** deploy the repository as a single Node service, build command `npm --prefix Server install`, start command `npm start`, and set environment variables in the host dashboard.
- Set `NODE_ENV=production`, `APP_URL`, MongoDB `URI`, `JWT_SECRET`, Razorpay keys, and an email provider API key. Do not enable `OTP_FALLBACK` in production.
- Uploaded documents live on local disk; on ephemeral hosts mount a persistent disk or move uploads to object storage.
