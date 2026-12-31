import { redirect } from "next/navigation";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { VaultShell } from "@/components/vault/vault-shell";

export const dynamic = "force-dynamic";

export default async function VaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured) {
    redirect("/login?setup=required");
  }
  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
  const [profileRes, prefsRes, filesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, storage_quota_bytes")
      .eq("id", user.id)
      .single(),
    supabase
      .from("user_preferences")
      .select("show_storage_widget")
      .eq("user_id", user.id)
      .single(),
    supabase.from("files").select("size_bytes").eq("user_id", user.id),
  ]);

  const fullName =
    profileRes.data?.full_name ||
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") ||
    user.email?.split("@")[0] ||
    "Vault Member";

  const storageQuotaBytes = Number(profileRes.data?.storage_quota_bytes ?? 1073741824);
  const storageUsedBytes = (filesRes.data ?? []).reduce(
    (sum, item) => sum + Number(item.size_bytes ?? 0),
    0
  );
  const showStorageWidget = prefsRes.data?.show_storage_widget ?? true;

  return (
    <VaultShell
      user={{
        id: user.id,
        email: user.email ?? "",
        fullName,
      }}
      storageUsedBytes={storageUsedBytes}
      storageQuotaBytes={storageQuotaBytes}
      showStorageWidget={showStorageWidget}
    >
      {children}
    </VaultShell>
  );
}
