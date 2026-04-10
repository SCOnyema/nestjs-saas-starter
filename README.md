# nestjs-saas-starter

A production-ready NestJS SaaS starter with multi-tenancy, JWT auth, Paystack billing, and Resend email.

---

## Features

- **JWT authentication** with access/refresh token rotation and secure token hashing
- **Multi-tenant architecture** with role-based access control (OWNER / ADMIN / MEMBER / VIEWER)
- **Paystack billing** — subscription initialization, invoice tracking, and webhook handling
- **Resend transactional email** — verification and password-reset flows
- **Prisma ORM** with PostgreSQL (Neon) and a ready-to-run seed script
- **Redis via Upstash** — used for email verification and password-reset tokens
- **Zod validation pipe** for schema-safe request parsing
- **Global exception filter** — consistent structured error responses
- **Clean modular NestJS structure** — one folder per domain, no cross-module leakage

---

## Tech Stack

| Technology | Purpose |
|---|---|
| NestJS | Server framework and dependency injection |
| Prisma | ORM and database migrations |
| PostgreSQL (Neon) | Primary relational database |
| Redis (Upstash) | Ephemeral token storage |
| Paystack | Subscription billing and payment processing |
| Resend | Transactional email delivery |
| TypeScript | Language |
| Zod | Request body validation |

---

## Project Structure

```
src/
├── auth/        JWT strategies, register/login/refresh/verify flows
├── billing/     Paystack payment init, subscription management, webhook handler
├── common/      Shared decorators, guards, filters, pipes, and types
├── config/      App config factory (maps env vars to typed nested keys)
├── mail/        Resend email service and HTML templates
├── plans/       Plan listing and seed endpoint
├── prisma/      PrismaService (global module)
├── redis/       RedisService wrapping Upstash (global module)
├── tenants/     Tenant CRUD and member management
└── users/       User profile endpoints
```

---

## Getting Started

1. **Clone the repository**

   ```bash
   git clone https://github.com/SCOnyema/nestjs-saas-starter.git
   cd nestjs-saas-starter
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Configure environment**

   ```bash
   cp .env.example .env
   # Fill in all values — see Environment Variables below
   ```

4. **Apply database migrations**

   ```bash
   npx prisma migrate dev
   ```

5. **Seed the database**

   ```bash
   pnpm seed
   # Creates: Starter / Business / Pro plans, demo user (admin@demo.com / Demo@1234),
   # and a demo-company tenant with the demo user as OWNER
   ```

6. **Start the development server**

   ```bash
   pnpm start:dev
   ```

   The API is available at **http://localhost:4000/api/v1**

---

## API Overview

### Auth — `/auth`

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user |
| POST | `/auth/login` | Login and receive access + refresh tokens |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/auth/verify-email` | Verify email via token query param |
| POST | `/auth/forgot-password` | Send password-reset email |
| POST | `/auth/reset-password` | Reset password via token |
| GET | `/auth/me` | Get authenticated user from JWT payload |

### Users — `/users`

| Method | Path | Description |
|---|---|---|
| GET | `/users/me` | Get full profile from database |
| PATCH | `/users/me` | Update firstName, lastName, or avatarUrl |

### Tenants — `/tenants`

| Method | Path | Description |
|---|---|---|
| POST | `/tenants` | Create a new tenant (caller becomes OWNER) |
| GET | `/tenants` | List all tenants the current user belongs to |
| GET | `/tenants/:tenantId` | Get tenant details including members and subscription |
| PATCH | `/tenants/:tenantId` | Update tenant name or logo (OWNER / ADMIN) |
| POST | `/tenants/:tenantId/members` | Invite a member by email (OWNER / ADMIN) |
| PATCH | `/tenants/:tenantId/members/:userId` | Update a member's role (OWNER only) |
| DELETE | `/tenants/:tenantId/members/:userId` | Remove a member (OWNER / ADMIN / self) |

### Plans — `/plans`

| Method | Path | Description |
|---|---|---|
| GET | `/plans` | List all active plans (public) |
| GET | `/plans/:id` | Get a single plan by ID (public) |

### Billing — `/billing`

| Method | Path | Description |
|---|---|---|
| POST | `/billing/initialize` | Start a Paystack checkout (OWNER only) |
| GET | `/billing/subscription` | Get current subscription |
| GET | `/billing/invoices` | List all invoices |
| DELETE | `/billing/subscription` | Cancel active subscription (OWNER only) |
| POST | `/billing/webhook` | Paystack webhook receiver (public, HMAC verified) |

---

## Tenant Resolution

Protected tenant-scoped routes resolve the active tenant via the `x-tenant-slug` request header.
The `TenantGuard` looks up the tenant and verifies the caller is a member, then attaches
`request.tenant` and `request.membership` for downstream use.

```bash
curl -H "Authorization: Bearer <access_token>" \
     -H "x-tenant-slug: demo-company" \
     http://localhost:4000/api/v1/billing/subscription
```

---

## Environment Variables

```env
# PostgreSQL connection string (Neon recommended)
DATABASE_URL=""

# Upstash Redis REST URL
UPSTASH_REDIS_URL=""

# Upstash Redis REST token
UPSTASH_REDIS_TOKEN=""

# Secret for signing access tokens
JWT_ACCESS_SECRET=""

# Secret for signing refresh tokens
JWT_REFRESH_SECRET=""

# Access token TTL (e.g. 15m)
JWT_ACCESS_EXPIRES_IN=""

# Refresh token TTL (e.g. 7d)
JWT_REFRESH_EXPIRES_IN=""

# Paystack secret key (sk_live_... or sk_test_...)
PAYSTACK_SECRET_KEY=""

# Paystack webhook signing secret
PAYSTACK_WEBHOOK_SECRET=""

# Resend API key
RESEND_API_KEY=""

# From address for outgoing emails
RESEND_FROM_EMAIL=""

# Frontend URL — used in email links and CORS origin
FRONTEND_URL=""

# Port the server listens on
PORT=
```

---

## License

MIT
