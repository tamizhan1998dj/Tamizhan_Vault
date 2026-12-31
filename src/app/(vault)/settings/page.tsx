import type { Metadata } from "next";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { SettingsPanel } from "@/components/vault/settings-panel";
import type { ActivityLog, FileViewMode, ThemePreference } from "@/types/database";

export const metadata: Metadata = {
  title: "Profile & Settings",
};

export default async function SettingsPage() {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const supabase = await createClient();
  const [profileRes, prefsRes, filesRes, logsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("user_preferences").select("*").eq("user_id", user.id).single(),
    supabase.from("files").select("size_bytes").eq("user_id", user.id),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const storageUsedBytes = (filesRes.data ?? []).reduce(
    (sum, item) => sum + Number(item.size_bytes ?? 0),
    0
  );

  return (
    <SettingsPanel
      profile={{
        id: user.id,
        email: user.email ?? "",
        fullName:
          profileRes.data?.full_name ||
          (typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : "") ||
          "",
        storageQuotaBytes: Number(profileRes.data?.storage_quota_bytes ?? 1073741824),
        createdAt: profileRes.data?.created_at ?? user.created_at,
      }}
      preferences={{
        theme: (prefsRes.data?.theme as ThemePreference) ?? "system",
        defaultFileView: (prefsRes.data?.default_file_view as FileViewMode) ?? "grid",
        presenterTimerMinutes: Number(prefsRes.data?.presenter_timer_minutes ?? 15),
        showStorageWidget: prefsRes.data?.show_storage_widget ?? true,
      }}
      activityLogs={(logsRes.data ?? []) as ActivityLog[]}
      storageUsedBytes={storageUsedBytes}
    />
  );
}
