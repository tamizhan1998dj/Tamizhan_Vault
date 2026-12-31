import type { Metadata } from "next";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { FilesManager } from "@/components/vault/files-manager";
import type { FileViewMode, Folder, VaultFile } from "@/types/database";

export const metadata: Metadata = {
  title: "My Files",
};

export default async function FilesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; upload?: string }>;
}) {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const params = await searchParams;
  const supabase = await createClient();

  const [filesRes, foldersRes, prefsRes] = await Promise.all([
    supabase
      .from("files")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("folders")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("user_preferences")
      .select("default_file_view")
      .eq("user_id", user.id)
      .single(),
  ]);

  return (
    <FilesManager
      initialFiles={(filesRes.data ?? []) as VaultFile[]}
      initialFolders={(foldersRes.data ?? []) as Folder[]}
      defaultView={(prefsRes.data?.default_file_view as FileViewMode) ?? "grid"}
      initialQuery={params.q ?? ""}
      openUploadOnLoad={params.upload === "1"}
    />
  );
}
