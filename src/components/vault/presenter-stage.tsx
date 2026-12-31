"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  StickyNote,
} from "lucide-react";
import { markPresentedAction, updatePresentationAction } from "@/actions/presentations";
import { PREVIEWABLE_IMAGE_EXTENSIONS } from "@/lib/security/file-validation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn, formatDuration } from "@/lib/utils";
import type { PresentationWithFile, SlideNote } from "@/types/database";

export function PresenterStage({
  presentation,
  signedFileUrl,
}: {
  presentation: PresentationWithFile;
  signedFileUrl: string | null;
}) {
  const totalSlides = Math.max(1, presentation.slide_count || 1);
  const [currentSlide, setCurrentSlide] = React.useState(1);
  const [notes, setNotes] = React.useState<SlideNote[]>(presentation.speaker_notes ?? []);
  const [showNotes, setShowNotes] = React.useState(true);
  const [savingNotes, setSavingNotes] = React.useState(false);

  // Countdown timer
  const initialSeconds = Math.max(60, presentation.target_duration_minutes * 60);
  const [remainingSeconds, setRemainingSeconds] = React.useState(initialSeconds);
  const [timerRunning, setTimerRunning] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Log presentation launch once
  React.useEffect(() => {
    markPresentedAction(presentation.id).catch(() => {});
  }, [presentation.id]);

  // Timer tick
  React.useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => prev - 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Fullscreen state sync
  React.useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const goPrev = React.useCallback(() => {
    setCurrentSlide((s) => Math.max(1, s - 1));
  }, []);

  const goNext = React.useCallback(() => {
    setCurrentSlide((s) => Math.min(totalSlides, s + 1));
  }, [totalSlides]);

  const toggleFullscreen = React.useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Keyboard shortcuts
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " ") {
        e.preventDefault();
        setTimerRunning((r) => !r);
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFullscreen();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev, toggleFullscreen]);

  const activeNote = notes.find((n) => n.slide === currentSlide)?.note ?? "";

  function updateActiveNote(value: string) {
    setNotes((prev) => {
      const exists = prev.some((n) => n.slide === currentSlide);
      if (exists) {
        return prev.map((n) => (n.slide === currentSlide ? { ...n, note: value } : n));
      }
      return [...prev, { slide: currentSlide, note: value }];
    });
  }

  async function handleSaveNotes() {
    setSavingNotes(true);
    try {
      const res = await updatePresentationAction({
        id: presentation.id,
        speakerNotes: notes,
      });
      if (!res.success) {
        toast.error(res.error ?? "Failed to save speaker notes.");
        return;
      }
      toast.success("Speaker notes saved.");
    } finally {
      setSavingNotes(false);
    }
  }

  const isOvertime = remainingSeconds < 0;
  const formattedTimer = isOvertime
    ? `-${formatDuration(Math.abs(remainingSeconds))}`
    : formatDuration(remainingSeconds);

  const fileExt = presentation.file?.extension.toLowerCase() ?? "";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top presenter control bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary-bg px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="ghost" size="sm">
            <Link href="/presentations">
              <ArrowLeft className="h-4 w-4" />
              Exit
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">
              {presentation.title}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              Slide {currentSlide} of {totalSlides} · Keys: ← → navigate, Space timer, F fullscreen
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timer cluster */}
          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-sm font-semibold",
              isOvertime
                ? "border-danger/40 bg-danger/15 text-danger"
                : timerRunning
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-border bg-surface text-foreground"
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formattedTimer}</span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="ml-1 rounded-full p-1 hover:bg-surface-elevated cursor-pointer"
              aria-label={timerRunning ? "Pause timer" : "Start timer"}
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setRemainingSeconds(initialSeconds);
              }}
              className="rounded-full p-1 hover:bg-surface-elevated cursor-pointer"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant={showNotes ? "soft" : "outline"}
            size="sm"
            onClick={() => setShowNotes((v) => !v)}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Notes
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {/* Main presenter body */}
      <div className={cn("flex-1 grid gap-4 p-4", showNotes ? "lg:grid-cols-12" : "grid-cols-1")}>
        {/* Slide stage */}
        <section
          className={cn(
            "flex flex-col rounded-[20px] border border-border bg-secondary-bg overflow-hidden",
            showNotes ? "lg:col-span-8 xl:col-span-9" : ""
          )}
        >
          <div className="flex-1 min-h-[420px] flex items-center justify-center p-4 bg-black/20">
            {signedFileUrl && fileExt === "pdf" ? (
              <iframe
                src={`${signedFileUrl}#page=${currentSlide}`}
                title={presentation.title}
                className="h-[calc(100vh-200px)] min-h-[400px] w-full rounded-[12px] border border-border bg-white"
              />
            ) : signedFileUrl && PREVIEWABLE_IMAGE_EXTENSIONS.has(fileExt) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signedFileUrl}
                alt={presentation.title}
                className="max-h-[calc(100vh-220px)] w-auto rounded-[12px] object-contain shadow-xl"
              />
            ) : (
              <div className="max-w-lg text-center space-y-4 rounded-[18px] border border-border glass-panel p-8">
                <Badge variant="default">Slide {currentSlide} / {totalSlides}</Badge>
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                  {presentation.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {activeNote ||
                    presentation.description ||
                    "Use the Speaker Notes panel to prepare talking points for this slide."}
                </p>
                {signedFileUrl && (
                  <Button asChild size="sm" variant="soft">
                    <a href={signedFileUrl} target="_blank" rel="noopener noreferrer">
                      <Download className="h-3.5 w-3.5" />
                      Download .{fileExt.toUpperCase()} Deck
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Slide navigation footer */}
          <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-3">
            <Button variant="outline" size="sm" onClick={goPrev} disabled={currentSlide <= 1}>
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="text-xs font-mono text-muted-foreground">
              Slide <span className="font-semibold text-foreground">{currentSlide}</span> /{" "}
              {totalSlides}
            </div>
            <Button
              variant="default"
              size="sm"
              onClick={goNext}
              disabled={currentSlide >= totalSlides}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </section>

        {/* Speaker notes panel */}
        {showNotes && (
          <aside className="lg:col-span-4 xl:col-span-3 flex flex-col rounded-[20px] border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Speaker Notes</h2>
                <p className="text-[11px] text-muted-foreground">
                  Private notes for slide {currentSlide}
                </p>
              </div>
              <Button size="sm" variant="soft" onClick={handleSaveNotes} disabled={savingNotes}>
                {savingNotes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save
              </Button>
            </div>

            <Textarea
              value={activeNote}
              onChange={(e) => updateActiveNote(e.target.value)}
              placeholder={`Write talking points, cues, or key metrics for slide ${currentSlide}...`}
              className="flex-1 min-h-[260px] text-sm leading-relaxed resize-none"
              maxLength={4000}
            />

            <div className="rounded-[12px] border border-border bg-secondary-bg p-3 space-y-1.5">
              <p className="text-[11px] font-medium text-foreground">Jump to slide</p>
              <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                {Array.from({ length: Math.min(totalSlides, 40) }, (_, i) => i + 1).map((num) => {
                  const hasNote = notes.some((n) => n.slide === num && n.note.trim().length > 0);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCurrentSlide(num)}
                      className={cn(
                        "h-7 min-w-[28px] rounded-[6px] border px-1.5 text-xs font-mono transition-colors cursor-pointer",
                        currentSlide === num
                          ? "border-primary bg-primary text-primary-foreground"
                          : hasNote
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-border bg-surface text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
