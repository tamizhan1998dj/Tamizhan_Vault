import type { Metadata } from "next";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { TasksManager } from "@/components/vault/tasks-manager";
import type { VaultTask } from "@/types/database";

export const metadata: Metadata = {
  title: "Tasks & Reminders",
};

export default async function TasksPage() {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", user.id)
    .order("is_completed", { ascending: true })
    .order("created_at", { ascending: false });

  return <TasksManager initialTasks={(data ?? []) as VaultTask[]} />;
}
