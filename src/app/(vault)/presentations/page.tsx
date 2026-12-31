import type { Metadata } from "next";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { PresentationsManager } from "@/components/vault/presentations-manager";
import type { PresentationWithFile } from "@/types/database";

export const metadata: Metadata = {
  title: "Presentations",
};

export default async function PresentationsPage() {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const supabase = await createClient();
  const [decksRes, prefsRes] = await Promise.all([
    supabase
      .from("presentations")
      .select(
        "*, file:files(id, name, mime_type, extension, size_bytes, bucket_id, storage_path)"
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("user_preferences")
      .select("presenter_timer_minutes")
      .eq("user_id", user.id)
      .single(),
  ]);

  return (
    <PresentationsManager
      initialPresentations={(decksRes.data ?? []) as PresentationWithFile[]}
      defaultTimerMinutes={prefsRes.data?.presenter_timer_minutes ?? 15}
    />
  );
}
