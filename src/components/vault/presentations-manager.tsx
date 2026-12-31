"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Clock,
  Download,
  Loader2,
  Play,
  Plus,
  Presentation,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import {
  createPresentationAction,
  deletePresentationAction,
  updatePresentationAction,
} from "@/actions/presentations";
import { ACCEPT_PRESENTATIONS_ATTR } from "@/lib/security/file-validation";
import { DEFAULT_MAX_UPLOAD_MB } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";
import type { PresentationWithFile } from "@/types/database";

export function PresentationsManager({
  initialPresentations,
  defaultTimerMinutes = 15,
}: {
  initialPresentations: PresentationWithFile[];
  defaultTimerMinutes?: number;
}) {
  const router = useRouter();
  const [decks, setDecks] = React.useState<PresentationWithFile[]>(initialPresentations);
  const [search, setSearch] = React.useState("");
  const [starredOnly, setStarredOnly] = React.useState(false);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [duration, setDuration] = React.useState(String(defaultTimerMinutes));
  const [slideCount, setSlideCount] = React.useState("10");
  const [deckFile, setDeckFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<PresentationWithFile | null>(null);
  const [pending, startTransition] = React.useTransition();

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return decks.filter((deck) => {
      if (starredOnly && !deck.is_starred) return false;
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        deck.description.toLowerCase().includes(q) ||
        (deck.file?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [decks, search, starredOnly]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      let fileId: string | null = null;
      let uploadedFileMeta: PresentationWithFile["file"] = null;

      if (deckFile) {
        const formData = new FormData();
        formData.append("file", deckFile);
        formData.append("kind", "presentation");
        formData.append("description", `Presentation deck: ${title.trim()}`);

        const uploadRes = await fetch("/api/files/upload", {
          method: "POST",
          body: formData,
        });
        const uploadPayload = await uploadRes.json();
        if (!uploadRes.ok) {
          toast.error(uploadPayload.error ?? "Deck file upload failed.");
          return;
        }
        fileId = uploadPayload.file.id;
        uploadedFileMeta = uploadPayload.file;
      }

      const res = await createPresentationAction({
        title: title.trim(),
        description: description.trim(),
        targetDurationMinutes: Number(duration) || defaultTimerMinutes,
        slideCount: Number(slideCount) || 1,
        fileId,
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to create presentation.");
        return;
      }

      setDecks((prev) => [{ ...res.data!, file: uploadedFileMeta }, ...prev]);
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setDeckFile(null);
      setDuration(String(defaultTimerMinutes));
      setSlideCount("10");
      toast.success("Presentation deck ready.");
      router.refresh();
    } catch {
      toast.error("Unexpected error while creating presentation.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleToggleStar(deck: PresentationWithFile) {
    const next = !deck.is_starred;
    setDecks((prev) =>
      prev.map((item) => (item.id === deck.id ? { ...item, is_starred: next } : item))
    );
    startTransition(async () => {
      const res = await updatePresentationAction({ id: deck.id, isStarred: next });
      if (!res.success) {
        setDecks((prev) =>
          prev.map((item) => (item.id === deck.id ? { ...item, is_starred: deck.is_starred } : item))
        );
        toast.error(res.error ?? "Unable to update star.");
      }
    });
  }

  async function handleDownload(deck: PresentationWithFile) {
    if (!deck.file?.id) {
      toast.error("No file attached to this presentation.");
      return;
    }
    try {
      const res = await fetch(`/api/files/${deck.file.id}/signed-url?download=1`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Unable to generate download link.");
        return;
      }
      const a = document.createElement("a");
      a.href = data.url;
      a.download = deck.file.name;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      toast.error("Download failed.");
    }
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deletePresentationAction(target.id);
      if (!res.success) {
        toast.error(res.error ?? "Unable to delete presentation.");
        return;
      }
      setDecks((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteTarget(null);
      toast.success("Presentation removed from library.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Presentations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Present with timer &amp; speaker notes.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)} className="tv-btn-shine">
          <Plus className="h-3.5 w-3.5" />
          New Deck
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search presentations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <button
          type="button"
          onClick={() => setStarredOnly((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
            starredOnly
              ? "border-warning/40 bg-warning/15 text-warning"
              : "border-border bg-secondary-bg text-muted-foreground hover:text-foreground"
          )}
        >
          <Star className={cn("h-3.5 w-3.5", starredOnly && "fill-warning")} />
          Starred only
        </button>
      </div>

      {/* Deck cards */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-border bg-surface/50 py-16 px-4 text-center">
          <Presentation className="h-10 w-10 text-muted-foreground" />
          <h2 className="mt-4 text-base font-semibold text-foreground">
            No presentations found
          </h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Upload a PDF, PPT, PPTX, or slide image — or create a speaker-notes-only talk outline.
          </p>
          <Button size="sm" className="mt-5" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create your first deck
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((deck) => (
            <div
              key={deck.id}
              className="group tv-card flex flex-col rounded-[16px] border border-border bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-primary/12 text-primary border border-primary/20">
                  <Presentation className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleToggleStar(deck)}
                    className="rounded-[8px] p-1.5 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
                    aria-label={deck.is_starred ? "Unstar deck" : "Star deck"}
                  >
                    <Star
                      className={cn("h-4 w-4", deck.is_starred && "fill-warning text-warning")}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(deck)}
                    className="rounded-[8px] p-1.5 text-muted-foreground hover:text-danger hover:bg-danger/10 cursor-pointer"
                    aria-label={`Delete ${deck.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex-1">
                <h2 className="text-base font-semibold text-foreground line-clamp-1">
                  {deck.title}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                  {deck.description || "No description provided."}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">
                    <Clock className="h-3 w-3" />
                    {deck.target_duration_minutes} min
                  </Badge>
                  <Badge variant="muted">{deck.slide_count} slides</Badge>
                  {deck.file && (
                    <Badge variant="default">
                      {deck.file.extension.toUpperCase()} · {formatBytes(deck.file.size_bytes)}
                    </Badge>
                  )}
                </div>

                {deck.last_presented_at && (
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    Last presented {formatRelativeTime(deck.last_presented_at)}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
                <Button asChild size="sm" className="flex-1">
                  <Link href={`/presentations/${deck.id}/present`}>
                    <Play className="h-3.5 w-3.5" />
                    Present Mode
                  </Link>
                </Button>
                {deck.file && (
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleDownload(deck)}
                    aria-label="Download deck file"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Deck Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Presentation Deck</DialogTitle>
            <DialogDescription>
              Optionally attach a PDF, PPT, PPTX, or image (max {DEFAULT_MAX_UPLOAD_MB} MB).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="deck-title">Title</Label>
              <Input
                id="deck-title"
                placeholder="e.g. Q1 Product Roadmap Keynote"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deck-desc">Description</Label>
              <Textarea
                id="deck-desc"
                placeholder="Audience, key goals, or summary..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="deck-duration">Timer (minutes)</Label>
                <Input
                  id="deck-duration"
                  type="number"
                  min={1}
                  max={240}
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="deck-slides">Slide count</Label>
                <Input
                  id="deck-slides"
                  type="number"
                  min={1}
                  max={500}
                  value={slideCount}
                  onChange={(e) => setSlideCount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deck-file">Attach slide file (optional)</Label>
              <div className="flex items-center gap-2 rounded-[10px] border border-dashed border-border bg-secondary-bg/60 p-3">
                <Upload className="h-4 w-4 text-primary shrink-0" />
                <Input
                  id="deck-file"
                  type="file"
                  accept={ACCEPT_PRESENTATIONS_ATTR}
                  onChange={(e) => setDeckFile(e.target.files?.[0] ?? null)}
                  className="border-0 bg-transparent p-0 h-auto text-xs cursor-pointer"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !title.trim()}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? "Creating..." : "Create Deck"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete presentation?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes &ldquo;{deleteTarget?.title}&rdquo; and its speaker notes. Any
              attached file remains safely in My Files.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={pending}>
              Delete Deck
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
