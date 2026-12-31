"use server";

import { revalidatePath } from "next/cache";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { fileRenameSchema, folderSchema, uuidSchema } from "@/lib/validation/schemas";
import { isPathOwnedByUser } from "@/lib/security/file-validation";
import { logActivity } from "@/lib/security/activity";
import { safeErrorMessage } from "@/lib/utils";
import type { ActionResult, Folder, VaultFile } from "@/types/database";

export async function createFolderAction(input: {
  name: string;
  color?: string;
  parentId?: string | null;
}): Promise<ActionResult<Folder>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = folderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid folder details." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("folders")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      color: parsed.data.color,
      parent_id: parsed.data.parentId ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { success: false, error: "A folder with that name already exists here." };
    }
    return { success: false, error: safeErrorMessage("Unable to create folder.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "created_folder",
    resourceType: "folder",
    resourceId: data.id,
    resourceName: data.name,
  });

  revalidatePath("/files");
  revalidatePath("/dashboard");
  return { success: true, data: data as Folder };
}

export async function renameFolderAction(input: {
  id: string;
  name: string;
  color?: string;
}): Promise<ActionResult<Folder>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const idParsed = uuidSchema.safeParse(input.id);
  const parsed = folderSchema.safeParse({ name: input.name, color: input.color ?? "#F97316" });
  if (!idParsed.success || !parsed.success) {
    return { success: false, error: parsed.error?.issues[0]?.message ?? "Invalid folder data." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("folders")
    .update({
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .eq("id", idParsed.data)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to rename folder.", error) };
  }

  revalidatePath("/files");
  return { success: true, data: data as Folder };
}

export async function deleteFolderAction(folderId: string): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(folderId);
  if (!parsed.success) return { success: false, error: "Invalid folder ID." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("folders")
    .select("id, name")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .single();

  if (!existing) return { success: false, error: "Folder not found." };

  const { error } = await supabase
    .from("folders")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to delete folder.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "deleted_folder",
    resourceType: "folder",
    resourceId: existing.id,
    resourceName: existing.name,
  });

  revalidatePath("/files");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateFileAction(input: {
  id: string;
  name: string;
  description?: string;
  folderId?: string | null;
}): Promise<ActionResult<VaultFile>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = fileRenameSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid file data." };
  }

  const supabase = await createClient();
  const updatePayload: Record<string, unknown> = {
    name: parsed.data.name,
  };
  if (parsed.data.description !== undefined) {
    updatePayload.description = parsed.data.description;
  }
  if (parsed.data.folderId !== undefined) {
    updatePayload.folder_id = parsed.data.folderId;
  }

  const { data, error } = await supabase
    .from("files")
    .update(updatePayload)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to update file.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "updated_file",
    resourceType: "file",
    resourceId: data.id,
    resourceName: data.name,
  });

  revalidatePath("/files");
  revalidatePath("/dashboard");
  return { success: true, data: data as VaultFile };
}

export async function toggleFileStarAction(
  fileId: string,
  isStarred: boolean
): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(fileId);
  if (!parsed.success) return { success: false, error: "Invalid file ID." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("files")
    .update({ is_starred: Boolean(isStarred) })
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to update file.", error) };
  }

  revalidatePath("/files");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteFileAction(fileId: string): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(fileId);
  if (!parsed.success) return { success: false, error: "Invalid file ID." };

  const supabase = await createClient();
  const { data: file, error: fetchError } = await supabase
    .from("files")
    .select("id, name, storage_path, bucket_id, user_id")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !file) {
    return { success: false, error: "File not found." };
  }

  if (!isPathOwnedByUser(file.storage_path, user.id)) {
    return { success: false, error: "Unauthorized file path." };
  }

  const { error: storageError } = await supabase.storage
    .from(file.bucket_id)
    .remove([file.storage_path]);

  if (storageError) {
    return { success: false, error: safeErrorMessage("Failed to remove stored file.", storageError) };
  }

  const { error: deleteError } = await supabase
    .from("files")
    .delete()
    .eq("id", file.id)
    .eq("user_id", user.id);

  if (deleteError) {
    return { success: false, error: safeErrorMessage("Failed to delete file record.", deleteError) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "deleted_file",
    resourceType: "file",
    resourceId: file.id,
    resourceName: file.name,
  });

  revalidatePath("/files");
  revalidatePath("/presentations");
  revalidatePath("/dashboard");
  return { success: true };
}
