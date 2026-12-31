# Obsidian Vault

A secure, modern personal file, presentation, and productivity vault built with **Next.js App Router**, **TypeScript**, **Tailwind CSS v4**, **Radix UI / shadcn-style components**, and **Supabase** (PostgreSQL + Auth + Private Storage).

> **Design Identity:** Obsidian Orange + subtle Glassmorphism + Dark & Light Themes (with zero-flash persistence and system preference detection).

---

## Features

- **Commercial Landing Page (`/`)** — Sticky glassmorphic navbar, hero with live-style vault preview, capabilities grid, presenter studio showcase, defense-in-depth security highlights, and responsive footer.
- **Full Authentication Suite** — Registration, login, logout, email verification feedback (`/verify-email`), forgot password (`/forgot-password`), password reset (`/reset-password`), and PKCE callback handler (`/auth/callback`) with open-redirect protection.
- **Dashboard (`/dashboard`)** — Welcome header, key metrics (files, storage quota, presentations, open tasks), recent uploads, quick To-Do & Reminders widget, presentation overview, storage breakdown by category, and activity feed.
- **Private File Vault (`/files`)** — Drag-and-drop upload with extension/MIME/magic-byte verification, custom color-coded folders, grid & list view toggle, debounced search, category filters, sorting, pagination, star/unstar, rename/move, inline preview (PDF, images, text/markdown/CSV), 5-minute signed URL downloads, and delete confirmation.
- **Presentation Library & Live Studio (`/presentations`, `/presentations/[id]/present`)** — Deck library with metadata and optional file attachment, plus a distraction-free Presenter Mode with countdown/elapsed timer, pause/reset, overtime indicator, private per-slide speaker notes saved to Supabase, slide jump navigator, keyboard shortcuts (`←` `→` `Space` `F`), and fullscreen toggle.
- **Tasks & Reminders (`/tasks`)** — Custom lists, priorities (`low` / `medium` / `high`), optional due dates, completion toggles, and bulk cleanup of completed tasks.
- **Profile, Preferences & Security (`/settings`)** — Profile editor, theme selector (`dark` / `light` / `system`), default file view & presenter timer defaults, password update, activity log viewer, JSON metadata export (`/api/export`), and confirmed account deletion workflow.

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env.local
   ```

3. **Apply Supabase database & storage migrations:**
   In your Supabase project SQL Editor, run in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_buckets.sql`
   - `supabase/migrations/0003_upgrade_storage_to_1gb.sql`

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

5. **Run verification commands:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

---

## Project Structure

```text
├── next.config.ts                     # Security headers (CSP, HSTS, X-Frame-Options, etc.)
├── supabase/
│   └── migrations/
│       ├── 0001_initial_schema.sql    # Tables, indexes, ownership triggers, RLS policies
│       ├── 0002_storage_buckets.sql   # Private buckets & storage.objects RLS policies
│       └── 0003_upgrade_storage_to_1gb.sql # Upgrade existing vault quotas to 1 GB
├── src/
│   ├── actions/                       # Validated Next.js Server Actions
│   │   ├── auth.ts
│   │   ├── files.ts
│   │   ├── presentations.ts
│   │   ├── settings.ts
│   │   └── tasks.ts
│   ├── app/
│   │   ├── (vault)/                   # Authenticated workspace routes
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── files/page.tsx
│   │   │   ├── presentations/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [id]/present/page.tsx
│   │   │   ├── tasks/page.tsx
│   │   │   ├── settings/page.tsx
│   │   │   ├── layout.tsx
│   │   │   └── loading.tsx
│   │   ├── api/
│   │   │   ├── export/route.ts
│   │   │   ├── files/upload/route.ts
│   │   │   ├── files/[id]/signed-url/route.ts
│   │   │   └── health/route.ts
│   │   ├── auth/callback/route.ts
│   │   ├── forgot-password/page.tsx
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── reset-password/page.tsx
│   │   ├── verify-email/page.tsx
│   │   ├── error.tsx
│   │   ├── globals.css                # Obsidian Orange centralized design tokens
│   │   ├── layout.tsx                 # Geist/Inter fonts + ThemeProvider + Toaster
│   │   ├── not-found.tsx
│   │   └── page.tsx                   # Landing page
│   ├── components/
│   │   ├── auth/                      # Auth shell & forms
│   │   ├── ui/                        # Radix-backed UI primitives
│   │   ├── vault/                     # Shell, files, presenter, tasks, settings widgets
│   │   ├── brand-logo.tsx
│   │   ├── theme-provider.tsx
│   │   └── theme-toggle.tsx
│   ├── lib/
│   │   ├── security/                  # File validation, magic bytes, rate limiter, activity log
│   │   ├── supabase/                  # SSR browser, server, middleware & admin clients
│   │   ├── validation/schemas.ts      # Centralized Zod schemas
│   │   ├── env.ts
│   │   └── utils.ts
│   ├── middleware.ts                  # Session refresh & protected route enforcement
│   └── types/database.ts
├── tests/
│   ├── security.test.ts
│   ├── utils.test.ts
│   └── validation.test.ts
├── DEPLOYMENT.md
└── SECURITY.md
```

---

## Documentation

- [Security Architecture & Threat Controls](./SECURITY.md)
- [Supabase, GitHub & Vercel Deployment Guide](./DEPLOYMENT.md)
