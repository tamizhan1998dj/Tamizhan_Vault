# Security Architecture — Obsidian Vault

Obsidian Vault follows OWASP guidance and defense-in-depth principles across the browser, Next.js server, database, and object storage layers.

## 1. Authentication & Session Security
- Powered by **Supabase Auth** with `@supabase/ssr` cookie-based sessions.
- Middleware (`src/middleware.ts`) and server helpers (`getAuthenticatedUser`) always call `supabase.auth.getUser()` — never trusting client-provided IDs or unverified `getSession()` cookies.
- Strong password policy enforced with Zod (`8+` chars, uppercase, lowercase, number).
- `/forgot-password` returns a generic success message regardless of account existence to prevent user enumeration.
- `/auth/callback` strictly validates relative redirect paths to block open-redirect attacks.

## 2. Database Access Control (PostgreSQL RLS)
- Row Level Security is enabled on every user-owned table:
  - `profiles`
  - `user_preferences`
  - `folders`
  - `files`
  - `presentations`
  - `tasks`
  - `activity_logs`
- Every policy checks `(select auth.uid()) = user_id` (or `id` for `profiles`) and applies exclusively to the `authenticated` role.
- `activity_logs` has no `UPDATE` policy to prevent tampering with recorded events.
- Ownership-integrity triggers (`enforce_folder_parent_ownership`, `enforce_file_folder_ownership`, `enforce_presentation_file_ownership`) reject cross-account foreign-key linking even against direct API calls.

## 3. Private Storage & File Upload Security
- Both buckets (`vault-files`, `vault-presentations`) are created with `public = false`.
- Every object is stored under `<user_id>/<random-uuid>.<ext>`, preventing filename collisions, path traversal, and user-controlled keys.
- `POST /api/files/upload` performs:
  1. Server-side auth verification (`401` if unauthenticated).
  2. Sliding-window rate limiting (`20 uploads / min / user`).
  3. File extension allowlist (blocks `.exe`, `.sh`, `.html`, `.js`, `.svg`, etc.).
  4. MIME type consistency check.
  5. File header magic-byte inspection (`PDF`, `PNG`, `JPEG`, `GIF`, `WEBP`, `ZIP/OOXML`, `OLE`, and null-byte rejection for text).
  6. Per-user storage quota enforcement.
  7. Folder ownership check.
  8. Orphan object cleanup if the database insert fails.
- Downloads and inline previews strictly use short-lived (5-minute) signed URLs issued by `GET /api/files/[id]/signed-url` after verifying DB ownership and path prefix.

> **Important Note on Malware Scanning:** Magic-byte header inspection detects spoofed file formats, but does **not** constitute antivirus/malware scanning. For high-risk or public-facing multi-tenant deployments, integrate an external malware scanning pipeline (e.g., ClamAV worker or a cloud scanning API) before marking files clean.

## 4. HTTP Security Headers (`next.config.ts`)
- `Content-Security-Policy` (restricts scripts, objects, frames, base URI, form actions, and `frame-ancestors 'none'`).
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `X-Frame-Options: DENY`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()`.
- `Cross-Origin-Opener-Policy: same-origin`.
- `poweredByHeader: false`.

## 5. Secrets Management
- `.env.local` and all secret env files are ignored via `.gitignore`.
- `.env.example` contains placeholder values only.
- `SUPABASE_SERVICE_ROLE_KEY` is optional and strictly server-only (`src/lib/supabase/admin.ts` guards against browser import and never uses the `NEXT_PUBLIC_` prefix).

## 6. Operational Considerations
- The built-in rate limiter (`src/lib/security/rate-limit.ts`) is in-memory per serverless instance. For globally consistent rate limiting across multiple Vercel regions, consider pairing it with Upstash Redis (free tier) or Vercel Firewall rules.
- Test RLS isolation across **two independent Supabase accounts** before going live in production.
