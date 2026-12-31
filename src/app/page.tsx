import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FolderLock,
  Play,
  Presentation,
  Upload,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export default async function HomePage() {
  const { user } = await getAuthenticatedUser();

  return (
    <div className="relative min-h-screen flex flex-col bg-background text-foreground overflow-hidden">
      {/* Animated ambient orange orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -left-24 h-[420px] w-[420px] rounded-full bg-primary/18 blur-[110px] animate-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 -right-28 h-[380px] w-[380px] rounded-full bg-primary/14 blur-[110px] animate-orb-alt"
      />

      {/* Clean Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 glass-nav">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Button asChild size="sm" className="tv-btn-shine">
                <Link href="/dashboard">
                  Open Vault
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hover:scale-105 transition-transform">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="tv-btn-shine">
                  <Link href="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Clean, Spacious, Animated Hero */}
      <main className="relative flex-1 flex flex-col items-center justify-center vault-grid px-4 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="animate-fade-up text-4xl font-semibold tracking-tight text-foreground sm:text-6xl leading-[1.1]">
            Tamizhan{" "}
            <span className="bg-gradient-to-r from-primary via-primary-soft to-primary bg-clip-text text-transparent animate-gradient-text">
              Vault
            </span>
          </h1>
          <p className="animate-fade-up delay-100 mx-auto mt-4 max-w-md text-base text-muted-foreground sm:text-lg">
            Private files, presentations, and to-do lists — in one clean place.
          </p>

          <div className="animate-fade-up delay-200 mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto tv-btn-shine animate-pulse-glow px-8"
            >
              <Link href={user ? "/dashboard" : "/register"}>
                {user ? "Open My Vault" : "Start Free"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
            {!user && (
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto bg-surface/70 tv-card"
              >
                <Link href="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </div>

        {/* 3 Crisp Animated Feature Cards (Only Reference Features) */}
        <div className="mx-auto mt-16 grid w-full max-w-5xl gap-5 sm:grid-cols-3">
          {/* Card 1: Private Vault */}
          <Link
            href={user ? "/files" : "/register"}
            className="group animate-fade-up delay-200 animate-float tv-card rounded-[20px] border border-border glass-panel p-6 flex flex-col gap-4 focus-visible:outline-none"
          >
            <div className="flex items-center justify-between">
              <span className="tv-icon-pop flex h-12 w-12 items-center justify-center rounded-[14px] bg-primary/14 text-primary border border-primary/25 group-hover:bg-primary group-hover:text-primary-foreground">
                <FolderLock className="h-6 w-6" />
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:translate-x-1.5 group-hover:text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Private Vault</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Upload PDFs, slides &amp; files.
              </p>
            </div>
            <div className="mt-auto flex items-center gap-2 rounded-[12px] border border-border/80 bg-secondary-bg/80 px-3 py-2 text-xs text-muted-foreground transition-colors group-hover:border-primary/40">
              <Upload className="h-3.5 w-3.5 text-primary" />
              <span className="truncate">Notes.pdf · 2.4 MB</span>
            </div>
          </Link>

          {/* Card 2: Presentations */}
          <Link
            href={user ? "/presentations" : "/register"}
            className="group animate-fade-up delay-300 animate-float-delayed tv-card rounded-[20px] border border-border glass-panel p-6 flex flex-col gap-4 focus-visible:outline-none"
          >
            <div className="flex items-center justify-between">
              <span className="tv-icon-pop flex h-12 w-12 items-center justify-center rounded-[14px] bg-primary/14 text-primary border border-primary/25 group-hover:bg-primary group-hover:text-primary-foreground">
                <Presentation className="h-6 w-6" />
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:translate-x-1.5 group-hover:text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Present Mode</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Live timer &amp; speaker notes.
              </p>
            </div>
            <div className="mt-auto flex items-center justify-between rounded-[12px] border border-border/80 bg-secondary-bg/80 px-3 py-2 text-xs transition-colors group-hover:border-primary/40">
              <span className="inline-flex items-center gap-1.5 text-foreground font-medium">
                <Play className="h-3 w-3 text-primary fill-primary" />
                Slide 3 / 10
              </span>
              <span className="font-mono font-semibold text-primary">14:20</span>
            </div>
          </Link>

          {/* Card 3: To-Do Lists */}
          <Link
            href={user ? "/tasks" : "/register"}
            className="group animate-fade-up delay-400 animate-float tv-card rounded-[20px] border border-border glass-panel p-6 flex flex-col gap-4 focus-visible:outline-none"
          >
            <div className="flex items-center justify-between">
              <span className="tv-icon-pop flex h-12 w-12 items-center justify-center rounded-[14px] bg-primary/14 text-primary border border-primary/25 group-hover:bg-primary group-hover:text-primary-foreground">
                <CheckSquare className="h-6 w-6" />
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:translate-x-1.5 group-hover:text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">To-Do Lists</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Simple lists &amp; reminders.
              </p>
            </div>
            <div className="mt-auto space-y-1.5 rounded-[12px] border border-border/80 bg-secondary-bg/80 px-3 py-2 text-xs transition-colors group-hover:border-primary/40">
              <div className="flex items-center gap-2 text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                <span className="line-through text-muted-foreground truncate">Upload final slides</span>
              </div>
              <div className="flex items-center gap-2 text-foreground">
                <span className="h-3.5 w-3.5 rounded-full border border-primary shrink-0" />
                <span className="truncate">Practice demo</span>
              </div>
            </div>
          </Link>
        </div>
      </main>

      {/* Minimal Footer — Zero Watermarks / Clutter */}
      <footer className="relative border-t border-border/60 bg-secondary-bg/50">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Tamizhan Vault</span>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-primary transition-colors">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-primary transition-colors">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
