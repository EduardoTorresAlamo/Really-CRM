# Really CRM

> **Next.js 16 project.** `cookies()` is async: always `await createClient()`. Route `params` is a Promise: always `await params`.

Mobile-first Spanish (Puerto Rico) CRM built for real estate agents. Manage buyers and sellers from first contact through closing, save property inventory, track follow-ups and documents, send previewed emails safely, and match properties to active buyers.

## Features

- **Invite-only auth**: Email + password sign-in with magic-link fallback and invite-gated account creation (`/api/auth/register` verified against `REALTOR_INVITE_CODE`)
- **Clients & pipeline**: Buyers and sellers with budget range, preferred Puerto Rico locations, property types, sale type (cash or loan), email opt-out, and stage tracking (`/clients`, `/pipeline`)
- **Properties & quick matching**: Save property inventory, paste WhatsApp/Facebook text or mixed URL + text listings, edit parsed specs inline when scraping is blocked or incomplete, and rank compatible buyers (`/properties`, with `/property-match` redirecting to `/properties?mode=quick`)
- **Follow-ups hub**: Schedule, complete, reschedule, and send manual email reminders per client (`/follow-ups`)
- **Email templates & safe bulk send**: Reusable Spanish message templates (`/templates`) with preview confirmation, opt-out filtering, unresolved `{{propertyAddress}}` checks, per-realtor daily cap (20), and global daily cap (70) enforced via `service_role`
- **Document tracking**: Upload and manage client documents (ID, pre-approval letter, contract, other) in private Supabase Storage with status tracking (`pending` / `received` / `verified`)
- **Immutable history & profile**: Audit trail of client changes plus editable realtor profile and avatar upload (`/profile`)
- **Daily digest cron**: Vercel Cron runs at `0 13 * * *` (9:00 AM AST in Puerto Rico, UTC-4), sends at most one digest email per realtor who explicitly opted in (`profiles.daily_reminder_enabled = true`), and never emails clients automatically

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Database & Auth | Supabase (PostgreSQL + Row Level Security) |
| File storage | Supabase Storage (`avatars` folder-scoped, `documents` private) |
| UI | Tailwind CSS v4 + shadcn/ui |
| Matching | Local deterministic scorer with optional Claude enrichment (`ANTHROPIC_API_KEY`, default `claude-haiku-4-5-20251001`) |
| Email | Resend |
| Testing & CI | Vitest + ESLint + TypeScript + GitHub Actions |
| Deployment | Vercel |

## Project Structure

```text
app/
├── (auth)/login/                 # Email/password login, invite signup, magic-link fallback
├── (app)/
│   ├── dashboard/                # Today's follow-ups, KPIs, and recent activity
│   ├── clients/                  # Client list, create, detail tabs, and edit
│   ├── properties/               # Saved inventory, quick match, and inline overrides
│   ├── property-match/           # Redirects to /properties?mode=quick
│   ├── follow-ups/               # Daily, overdue, and upcoming follow-ups hub
│   ├── pipeline/                 # Stage board for buyers and sellers
│   ├── templates/                # Reusable email message templates
│   └── profile/                  # Realtor profile, avatar upload, and digest opt-in
└── api/
    ├── auth/register/            # Invite-only registration (REALTOR_INVITE_CODE)
    ├── property-match/           # SSRF-safe listing parser, cache, and buyer matcher
    ├── bulk-email/               # Confirmed batch send with per-user & global daily caps
    ├── send-followup-email/      # Manual single follow-up reminder email
    ├── cron/send-daily-followups/# Daily 9:00 AM AST digest (Vercel Cron)
    └── health/                   # Health check endpoint
```

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/EduardoTorresAlamo/Really-CRM.git
cd Really-CRM
npm install
```

### 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor for a fresh install. For existing deployments, apply the idempotent hardening migration [`supabase/migrations/20261217_realtor_mvp_hardening.sql`](./supabase/migrations/20261217_realtor_mvp_hardening.sql).
3. Create the two Storage buckets:
   - `avatars` (owner folder-scoped policies)
   - `documents` (private)

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Invite-only registration
REALTOR_INVITE_CODE=cambia-este-codigo-seguro

# Optional Anthropic enrichment (local scorer runs when empty)
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-haiku-4-5-20251001

# Resend (email)
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=reminders@yourdomain.com

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Cron (random 32-char secret)
CRON_SECRET=<generate-a-random-32-char-secret>
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in or create an account with your `REALTOR_INVITE_CODE`.

## Database & Security Model

All 10 application tables enable Row Level Security:

`profiles`, `clients`, `properties`, `email_templates`, `documents`, `follow_ups`, `client_history`, `property_match_cache`, `api_rate_limits`, `email_send_logs`

Key protections:
- Composite `(client_id, realtor_id)` foreign keys prevent cross-tenant FK injection.
- `fk_properties_seller_client` uses `ON DELETE SET NULL (seller_client_id)` so deleting a seller never clears `realtor_id`.
- `check_rate_limit` is restricted to `service_role` only (`PUBLIC`, `anon`, and `authenticated` revoked).
- Global daily email cap counting (`70/day`) uses the server-only service-role client strictly for head-only counting on `email_send_logs`.
- Outbound listing fetches enforce SSRF checks with DNS resolution, private IPv4/IPv6 blocking, redirect validation, and bounded response streaming.

## Scripts & CI

```bash
npm run lint       # ESLint (0 errors, 0 warnings)
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Vitest unit & route tests
npm run build      # Next.js production build
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, tests, and build on every push and pull request.

## Deployment

### Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Configure all environment variables from `.env.example` in the Vercel dashboard.
3. `vercel.json` schedules `/api/cron/send-daily-followups` at `0 13 * * *` (9:00 AM AST Puerto Rico). Secure it with `CRON_SECRET`.

## License

MIT
