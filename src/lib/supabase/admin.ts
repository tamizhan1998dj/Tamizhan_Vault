import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/env";

/**
 * Strictly server-only Supabase admin client.
 * Used ONLY for permanent account deletion (auth.admin.deleteUser).
 * Never import this module from any Client Component.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("Admin client must never be invoked in the browser.");
  }

  const { url } = getSupabasePublicConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !url ||
    !serviceRoleKey ||
    serviceRoleKey.includes("your-supabase-service-role-key")
  ) {
    return null;
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
