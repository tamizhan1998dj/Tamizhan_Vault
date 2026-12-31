# Deployment Guide — Obsidian Vault (Free-Tier Friendly)

This guide walks through deploying Obsidian Vault using **GitHub Free**, **Supabase Free**, and **Vercel Hobby** (subject to each provider's current free-tier terms and limits).

---

## 1. Supabase Free Setup

1. Create a free project at [supabase.com](https://supabase.com).
   - *Free-tier reminders:* 1 GB file storage per project and a 50 MB maximum per object. The vault allows up to 1 GB per user, but Supabase's project-wide storage cap is shared across all users and both buckets.
2. Open **SQL Editor** and run these migrations in order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_storage_buckets.sql`
   3. `supabase/migrations/0003_upgrade_storage_to_1gb.sql`
3. Verify in **Table Editor** that RLS shows **Enabled** on all 7 tables:
   `profiles`, `user_preferences`, `folders`, `files`, `presentations`, `tasks`, `activity_logs`.
4. Verify in **Storage** that both `vault-files` and `vault-presentations` are marked **Private**.
5. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(Optional, for full `auth.users` deletion in Settings)* `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side!).
6. Go to **Authentication → URL Configuration**:
   - **Site URL:** `https://your-app.vercel.app`
   - **Redirect URLs:** add:
     - `http://localhost:3000/auth/callback`
     - `https://your-app.vercel.app/auth/callback`

---

## 2. GitHub Setup

```bash
git init
git add .
git status   # Confirm .env.local is NOT staged
git commit -m "feat: initial Obsidian Vault full-stack application"
git branch -M main
git remote add origin https://github.com/<your-username>/obsidian-vault.git
git push -u origin main
```

---

## 3. Vercel Deployment

1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Framework Preset: **Next.js** (auto-detected).
3. Add **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (`https://your-app.vercel.app`)
   - `NEXT_PUBLIC_MAX_UPLOAD_MB` (`50`)
   - *(Optional)* `SUPABASE_SERVICE_ROLE_KEY`
4. Click **Deploy**.
5. Once deployed, update **Supabase → Authentication → URL Configuration** with your exact final Vercel domain (`https://...`).
6. *(Optional Custom Domain)* Under **Vercel → Settings → Domains**, add your custom domain, update DNS records as instructed, wait for automatic HTTPS certificate issuance, and update `NEXT_PUBLIC_SITE_URL` + Supabase Redirect URLs.

---

## 4. Post-Deployment Verification Checklist

- [ ] `GET /api/health` returns `{ "status": "ok", "supabaseConfigured": true }`.
- [ ] Register Account A → verify email → sign in → confirm redirect to `/dashboard`.
- [ ] Upload a PDF and an image in `/files` → confirm preview and download work via signed URL.
- [ ] Attempt uploading a `.exe` or spoofed `.pdf` file → confirm server rejects with `400`.
- [ ] Create a presentation in `/presentations`, launch Present Mode, test timer + speaker notes save.
- [ ] Register Account B → verify Account B **cannot** see Account A's files, folders, presentations, or tasks, and receives `404` when requesting Account A's signed URL.
- [ ] Toggle Dark / Light / System themes and confirm persistence across page reloads.
- [ ] Check security headers via browser DevTools Network tab (CSP, HSTS, X-Frame-Options, nosniff).
- [ ] Test desktop, tablet, and mobile viewports for overflow and navigation drawer behavior.
