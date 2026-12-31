/**
 * Safe public environment configuration helper.
 * Never imports or exposes SUPABASE_SERVICE_ROLE_KEY to client code.
 */

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabasePublicConfig();
  if (!url || !anonKey) return false;
  if (url.includes("your-project-ref") || anonKey.includes("your-supabase-anon-key")) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      return parsed.origin;
    } catch {
      // fall through
    }
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function getMaxUploadBytes(): number {
  const raw = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? "50");
  const clampedMb = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 50) : 50;
  return clampedMb * 1024 * 1024;
}

export const DEFAULT_MAX_UPLOAD_MB = Math.round(getMaxUploadBytes() / (1024 * 1024));
export const ALLOWED_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes
export const DEFAULT_PAGE_SIZE = 12;
