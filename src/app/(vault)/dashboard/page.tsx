import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckSquare,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Play,
  Presentation,
  Upload,
} from "lucide-react";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { QuickTasksWidget } from "@/components/vault/quick-tasks-widget";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import type { FileCategory, Presentation as Deck, VaultFile, VaultTask } from "@/types/database";

export const metadata: Metadata = {
  title: "Home",
};

function CategoryIcon({ category }: { category: FileCategory }) {
  switch (category) {
    case "presentation":
      return <Presentation className="h-4 w-4 text-primary" />;
    case "image":
      return <ImageIcon className="h-4 w-4 text-info" />;
    case "spreadsheet":
      return <FileSpreadsheet className="h-4 w-4 text-success" />;
    case "archive":
      return <FileArchive className="h-4 w-4 text-warning" />;
    default:
      return <FileText className="h-4 w-4 text-primary" />;
  }
}

export default async function DashboardPage() {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const supabase = await createClient();

  const [profileRes, filesRes, decksRes, tasksRes] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase
      .from("files")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("presentations")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("is_completed", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const files = (filesRes.data ?? []) as VaultFile[];
  const recentFiles = files.slice(0, 6);
  const presentations = (decksRes.data ?? []) as Deck[];
  const tasks = (tasksRes.data ?? []) as VaultTask[];
  const openTasksCount = tasks.filter((t) => !t.is_completed).length;

  const displayName = profileRes.data?.full_name || user.email?.split("@")[0] || "Buddy";

  return (
    <div className="space-y-6">
      {/* Clean greeting */}
      <div className="animate-fade-up flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Hi, <span className="text-primary">{displayName}</span>
        </h1>
        <div className="flex gap-2">
          <Button asChild size="sm" className="tv-btn-shine">
            <Link href="/files?upload=1">
              <Upload className="h-3.5 w-3.5" />
              Upload
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="hover:border-primary/50 hover:scale-[1.03] transition-all">
            <Link href="/presentations">
              <Presentation className="h-3.5 w-3.5" />
              New Deck
            </Link>
          </Button>
        </div>
      </div>

      {/* 3 clean animated stat tiles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/files" className="group animate-fade-up delay-100">
          <Card className="glass-panel tv-card">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Vault Files</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
                  {files.length}
                </p>
              </div>
              <span className="tv-icon-pop flex h-11 w-11 items-center justify-center rounded-[12px] bg-primary/14 text-primary group-hover:bg-primary group-hover:text-primary-foreground">
                <FolderOpen className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/presentations" className="group animate-fade-up delay-200">
          <Card className="glass-panel tv-card">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Presentations</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
                  {presentations.length}
                </p>
              </div>
              <span className="tv-icon-pop flex h-11 w-11 items-center justify-center rounded-[12px] bg-primary/14 text-primary group-hover:bg-primary group-hover:text-primary-foreground">
                <Presentation className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/tasks" className="group animate-fade-up delay-300">
          <Card className="glass-panel tv-card">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">To-Do Left</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
                  {openTasksCount}
                </p>
              </div>
              <span className="tv-icon-pop flex h-11 w-11 items-center justify-center rounded-[12px] bg-primary/14 text-primary group-hover:bg-primary group-hover:text-primary-foreground">
                <CheckSquare className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main 2-column workspace: Files + To-Do */}
      <div className="grid gap-5 lg:grid-cols-5 animate-fade-up delay-200">
        <Card className="lg:col-span-3 tv-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle>Recent Files</CardTitle>
            <Link
              href="/files"
              className="group inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentFiles.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-border py-12 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium text-foreground">No files yet</p>
                <Button asChild size="sm" className="mt-4 tv-btn-shine">
                  <Link href="/files?upload=1">Upload file</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentFiles.map((file) => (
                  <Link
                    key={file.id}
                    href={`/files?q=${encodeURIComponent(file.name)}`}
                    className="group flex items-center gap-3 rounded-[12px] border border-border/70 bg-secondary-bg/60 px-3 py-2.5 transition-all duration-200 hover:border-primary/45 hover:translate-x-1"
                  >
                    <span className="tv-icon-pop flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-elevated border border-border">
                      <CategoryIcon category={file.category} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(file.size_bytes)} · {formatRelativeTime(file.created_at)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <QuickTasksWidget initialTasks={tasks} />
        </div>
      </div>

      {/* Presentations row */}
      <Card className="animate-fade-up delay-300 tv-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle>Presentations</CardTitle>
          <Link
            href="/presentations"
            className="group inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            All decks
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
          </Link>
        </CardHeader>
        <CardContent>
          {presentations.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">No decks yet.</p>
              <Button asChild size="sm" variant="soft" className="mt-3 tv-btn-shine">
                <Link href="/presentations">Create deck</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {presentations.map((deck) => (
                <div
                  key={deck.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-border/80 bg-secondary-bg/70 p-3.5 transition-all duration-200 hover:border-primary/45 hover:-translate-y-1"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{deck.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {deck.slide_count} slides · {deck.target_duration_minutes}m
                    </p>
                  </div>
                  <Button asChild size="sm" variant="soft" className="shrink-0 tv-btn-shine">
                    <Link href={`/presentations/${deck.id}/present`}>
                      <Play className="h-3 w-3" />
                      Present
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
