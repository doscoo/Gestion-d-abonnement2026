# Subscriber & Billing Portal

A production-shaped starting point for a **legitimate SaaS subscriber management platform**:
customer accounts, plan subscriptions billed through Stripe, an admin dashboard, 2FA,
session/security auditing, and role-based access.

## Stack

- Next.js 14 (App Router) + TypeScript
- Prisma + PostgreSQL
- Stripe (Checkout + webhooks) for billing
- JWT access/refresh tokens, bcrypt, TOTP 2FA (otplib)
- Tailwind CSS, Recharts for the dashboard

## What's included

- `prisma/schema.prisma` — Users, Plans, Subscriptions, Invoices, Sessions, AuditLog, Notifications
- `POST /api/auth/register`, `POST /api/auth/login` — account creation & sign-in (with optional 2FA step)
- `POST/PUT /api/auth/2fa` — TOTP enrollment (QR code) and confirmation
- `POST/GET /api/subscriptions` — start a Stripe Checkout session / list a user's subscriptions
- `POST /api/billing/webhook` — Stripe webhook that is the *source of truth* for subscription status
- `GET /api/admin/stats` — role-gated aggregate stats for the dashboard
- `/dashboard` — admin overview (subscriber counts, status breakdown, recent signups)
- `docker-compose.yml`, `.env.example` — local dev with Postgres

## Mobile Money via FedaPay

Alongside Stripe, subscriptions can be billed through
[FedaPay](https://www.fedapay.com) — Mobile Money (MTN, Moov, etc.) and card
payments across the UEMOA zone, settled to your own Mobile Money or bank
account a few business days later.

- `POST /api/billing/fedapay/create` — creates a FedaPay transaction + payment
  link for a plan, and a `Subscription` row in `PENDING_PAYMENT` status.
- `POST /api/billing/fedapay/renew` — generates the next period's payment link
  for an existing FedaPay subscription.
- `POST /api/billing/fedapay/webhook` — verifies `X-FEDAPAY-SIGNATURE` and, on
  `transaction.approved`, activates the subscription and (for renewals)
  extends `currentPeriodEnd`.

**Why there's a separate `/renew` endpoint:** unlike a card on file, Mobile
Money has no silent auto-debit — the customer approves each charge on their
phone with their Mobile Money PIN. So FedaPay-billed subscriptions aren't
"fire and forget" like Stripe's: you (or a cron job / reminder email) need to
call `/renew` before `currentPeriodEnd` and send the customer the resulting
payment link, e.g. via the `trial_ending_3d` / `expiration in 3 days`
notification templates already in the schema.

**Amounts:** FedaPay's `XOF` currency has no minor unit — store the whole
FCFA amount in `Plan.priceCents` for FedaPay-billed plans (e.g. `5000` = 5 000 F CFA),
not fractional cents like you would for Stripe/USD.

**Setup:**
1. Create a FedaPay account (sandbox first) and grab your secret/public keys
   from the dashboard.
2. In the dashboard's Webhooks section, add an endpoint pointing at
   `/api/billing/fedapay/webhook` and copy its signing secret into
   `FEDAPAY_WEBHOOK_SECRET`.
3. Fill in `FEDAPAY_SECRET_KEY`, `FEDAPAY_PUBLIC_KEY`, `FEDAPAY_ENV` in `.env`.

**Receiving directly to your own Mobile Money number, without an API:**
if you'd rather skip the integration entirely for now, FedaPay also supports
plain shareable payment links you generate by hand in the dashboard and send
to customers — no code required, same underlying settlement to your Mobile
Money account. The API above is only needed once you want it wired into your
subscription/renewal flow automatically.

## Getting started

```bash
cp .env.example .env        # fill in DB + Stripe + JWT secrets
npm install
npm run db:push             # create tables
npm run dev
```

Point your Stripe webhook (`stripe listen --forward-to localhost:3000/api/billing/webhook`)
at the webhook route while developing.

## Design decisions worth knowing

- **Subscription status is never set from the client.** Only the Stripe webhook
  (`checkout.session.completed`, `customer.subscription.updated/deleted`, `invoice.paid`)
  writes `Subscription.status`. This avoids the classic bug/exploit of a client claiming
  "I paid" without Stripe having actually confirmed it.
- **`Session` is a login-session record** (browser/device the user signed into *this app*
  with), shown to the user as "where you're signed in" and revocable — a standard account-
  security feature, not a content-access gate.
- **Passwords** are hashed with bcrypt (cost 12); **2FA** is standard TOTP compatible with
  any authenticator app (Google Authenticator, 1Password, Authy, etc.).

## Scope note

This starter deliberately does **not** include a "digital license key" system, per-content
device-fingerprint locking, or link/token generation gating access to third-party streamed
media — that combination of features is the standard architecture of pirate IPTV reseller
panels, and I won't build that regardless of framing. Everything above is aimed at a normal
SaaS product: sign up, pick a plan, pay, manage your account, admins see subscriber health.

## Next steps you'd likely want

- Email notifications (Resend is wired into `.env.example`; add the actual send calls in the
  webhook handlers for "subscription created", "payment failed", etc.)
- A customer-facing account page (view/cancel subscription, invoice history, manage 2FA)
- Rate limiting on `/api/auth/*` (e.g. Upstash Ratelimit)
- CI (GitHub Actions: lint, typecheck, `prisma migrate deploy`, deploy to Vercel)
- Tests for the auth and webhook routes (Vitest is already a devDependency)
