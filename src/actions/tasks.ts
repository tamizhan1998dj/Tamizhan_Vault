"use server";

import { revalidatePath } from "next/cache";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { taskCreateSchema, taskUpdateSchema, uuidSchema } from "@/lib/validation/schemas";
import { logActivity } from "@/lib/security/activity";
import { safeErrorMessage } from "@/lib/utils";
import type { ActionResult, TaskPriority, VaultTask } from "@/types/database";

export async function createTaskAction(input: {
  title: string;
  listName?: string;
  priority?: TaskPriority;
  dueAt?: string | null;
}): Promise<ActionResult<VaultTask>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = taskCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid task." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      list_name: parsed.data.listName,
      priority: parsed.data.priority,
      due_at: parsed.data.dueAt ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to create task.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "created_task",
    resourceType: "task",
    resourceId: data.id,
    resourceName: data.title,
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: true, data: data as VaultTask };
}

export async function toggleTaskAction(
  taskId: string,
  isCompleted: boolean
): Promise<ActionResult<VaultTask>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(taskId);
  if (!parsed.success) return { success: false, error: "Invalid task ID." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({
      is_completed: Boolean(isCompleted),
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to update task.", error) };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: true, data: data as VaultTask };
}

export async function updateTaskAction(input: {
  id: string;
  title?: string;
  listName?: string;
  priority?: TaskPriority;
  dueAt?: string | null;
  isCompleted?: boolean;
}): Promise<ActionResult<VaultTask>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = taskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid task update." };
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) payload.title = parsed.data.title;
  if (parsed.data.listName !== undefined) payload.list_name = parsed.data.listName;
  if (parsed.data.priority !== undefined) payload.priority = parsed.data.priority;
  if (parsed.data.dueAt !== undefined) payload.due_at = parsed.data.dueAt;
  if (parsed.data.isCompleted !== undefined) {
    payload.is_completed = parsed.data.isCompleted;
    payload.completed_at = parsed.data.isCompleted ? new Date().toISOString() : null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update(payload)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to update task.", error) };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: true, data: data as VaultTask };
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(taskId);
  if (!parsed.success) return { success: false, error: "Invalid task ID." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to delete task.", error) };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function clearCompletedTasksAction(): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("user_id", user.id)
    .eq("is_completed", true);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to clear completed tasks.", error) };
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: true };
}
