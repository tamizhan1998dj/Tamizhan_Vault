"use server";

import { revalidatePath } from "next/cache";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  deleteAccountSchema,
  preferencesUpdateSchema,
  profileUpdateSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import { logActivity } from "@/lib/security/activity";
import { safeErrorMessage } from "@/lib/utils";
import type { ActionResult, FileViewMode, ThemePreference } from "@/types/database";

export async function updateProfileAction(input: {
  fullName: string;
}): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid name." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to update profile.", error) };
  }

  await supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  });

  await logActivity(supabase, {
    userId: user.id,
    action: "updated_profile",
    resourceType: "account",
    resourceName: parsed.data.fullName,
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updatePreferencesAction(input: {
  theme?: ThemePreference;
  defaultFileView?: FileViewMode;
  presenterTimerMinutes?: number;
  showStorageWidget?: boolean;
  compactSidebar?: boolean;
}): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = preferencesUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid preferences." };
  }

  const payload: Record<string, unknown> = { user_id: user.id };
  if (parsed.data.theme !== undefined) payload.theme = parsed.data.theme;
  if (parsed.data.defaultFileView !== undefined)
    payload.default_file_view = parsed.data.defaultFileView;
  if (parsed.data.presenterTimerMinutes !== undefined)
    payload.presenter_timer_minutes = parsed.data.presenterTimerMinutes;
  if (parsed.data.showStorageWidget !== undefined)
    payload.show_storage_widget = parsed.data.showStorageWidget;
  if (parsed.data.compactSidebar !== undefined)
    payload.compact_sidebar = parsed.data.compactSidebar;

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_preferences")
    .upsert(payload, { onConflict: "user_id" });

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to save preferences.", error) };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function changePasswordAction(input: {
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, error: "Could not update password. Please try again." };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "changed_password",
    resourceType: "security",
    resourceName: "account password",
  });

  return { success: true };
}

export async function deleteAccountAction(input: {
  confirmation: string;
}): Promise<ActionResult<{ deletedAuthUser: boolean }>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Confirmation required." };
  }

  const supabase = await createClient();

  // 1. Delete all user objects from private storage buckets
  const { data: userFiles } = await supabase
    .from("files")
    .select("storage_path, bucket_id")
    .eq("user_id", user.id);

  if (userFiles && userFiles.length > 0) {
    const filePaths = userFiles
      .filter((f) => f.bucket_id === "vault-files")
      .map((f) => f.storage_path);
    const deckPaths = userFiles
      .filter((f) => f.bucket_id === "vault-presentations")
      .map((f) => f.storage_path);

    if (filePaths.length > 0) {
      await supabase.storage.from("vault-files").remove(filePaths);
    }
    if (deckPaths.length > 0) {
      await supabase.storage.from("vault-presentations").remove(deckPaths);
    }
  }

  // 2. Delete user-owned database records
  await supabase.from("activity_logs").delete().eq("user_id", user.id);
  await supabase.from("tasks").delete().eq("user_id", user.id);
  await supabase.from("presentations").delete().eq("user_id", user.id);
  await supabase.from("files").delete().eq("user_id", user.id);
  await supabase.from("folders").delete().eq("user_id", user.id);
  await supabase.from("user_preferences").delete().eq("user_id", user.id);
  await supabase.from("profiles").delete().eq("id", user.id);

  // 3. Remove auth identity when server-side service role key is configured
  const adminClient = createAdminClient();
  let deletedAuthUser = false;
  if (adminClient) {
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (!deleteErr) deletedAuthUser = true;
  }

  await supabase.auth.signOut();
  revalidatePath("/", "layout");

  return { success: true, data: { deletedAuthUser } };
}
