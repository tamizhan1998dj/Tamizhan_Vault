import { NextResponse } from "next/server";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";

export async function GET() {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  const [profileRes, prefsRes, foldersRes, filesRes, decksRes, tasksRes] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, storage_quota_bytes, created_at").eq("id", user.id).single(),
    supabase.from("user_preferences").select("*").eq("user_id", user.id).single(),
    supabase.from("folders").select("id, name, color, parent_id, created_at").eq("user_id", user.id),
    supabase
      .from("files")
      .select("id, name, extension, mime_type, size_bytes, category, folder_id, is_starred, description, created_at")
      .eq("user_id", user.id),
    supabase
      .from("presentations")
      .select("id, title, description, target_duration_minutes, slide_count, speaker_notes, is_starred, last_presented_at, created_at")
      .eq("user_id", user.id),
    supabase
      .from("tasks")
      .select("id, title, list_name, priority, due_at, is_completed, completed_at, created_at")
      .eq("user_id", user.id),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Tamizhan Vault",
    profile: profileRes.data ?? null,
    preferences: prefsRes.data ?? null,
    folders: foldersRes.data ?? [],
    files: filesRes.data ?? [],
    presentations: decksRes.data ?? [],
    tasks: tasksRes.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="tamizhan-vault-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
