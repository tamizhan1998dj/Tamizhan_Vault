import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen flex flex-col bg-background text-foreground overflow-hidden vault-grid">
      {/* Subtle animated ambient orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -left-24 h-[360px] w-[360px] rounded-full bg-primary/16 blur-[100px] animate-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -right-20 h-[320px] w-[320px] rounded-full bg-primary/14 blur-[100px] animate-orb-alt"
      />

      <header className="relative flex h-16 items-center justify-between px-4 sm:px-8">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="text-xs font-medium text-muted-foreground hover:text-primary transition-colors px-2 py-1"
          >
            Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="animate-fade-up w-full max-w-md rounded-[22px] border border-border glass-panel p-6 sm:p-8 vault-glow">
          <div className="mb-6 space-y-1 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {children}
          {footer && (
            <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
