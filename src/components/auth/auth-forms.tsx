"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import {
  forgotPasswordAction,
  resendVerificationAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
} from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function InlineAlert({
  variant,
  children,
}: {
  variant: "error" | "success" | "warning";
  children: React.ReactNode;
}) {
  const styles =
    variant === "error"
      ? "border-danger/30 bg-danger/10 text-danger"
      : variant === "success"
        ? "border-success/30 bg-success/10 text-success"
        : "border-warning/30 bg-warning/10 text-warning";
  const Icon = variant === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-[10px] border px-3.5 py-2.5 text-xs leading-relaxed ${styles}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function LoginForm({
  setupRequired,
  callbackError,
}: {
  setupRequired?: boolean;
  callbackError?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    callbackError ? "Authentication link could not be verified. Please try signing in again." : null
  );
  const [needsVerify, setNeedsVerify] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [resending, startResend] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNeedsVerify(false);
    startTransition(async () => {
      const res = await signInAction({ email, password });
      if (!res.success) {
        setError(res.error ?? "Sign-in failed.");
        setNeedsVerify(Boolean(res.data?.emailNotConfirmed));
        return;
      }
      toast.success("Welcome back!");
      router.push(res.data?.redirectTo ?? "/dashboard");
      router.refresh();
    });
  }

  function handleResend() {
    if (!email.trim()) return;
    startResend(async () => {
      const res = await resendVerificationAction({ email });
      if (!res.success) {
        toast.error(res.error ?? "Could not resend email.");
        return;
      }
      toast.success("Verification email sent! Check your inbox & spam.");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {setupRequired && (
        <InlineAlert variant="warning">
          Supabase environment variables are not configured yet. Copy{" "}
          <code className="font-mono">.env.example</code> to{" "}
          <code className="font-mono">.env.local</code>, add your project URL &amp; anon key, and
          restart the server.
        </InlineAlert>
      )}
      {error && (
        <div className="space-y-2">
          <InlineAlert variant="error">{error}</InlineAlert>
          {needsVerify && (
            <Button
              type="button"
              variant="soft"
              size="sm"
              className="w-full"
              onClick={handleResend}
              disabled={resending}
            >
              {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Resend verification email
            </Button>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email address</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={pending}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={pending}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}

export function RegisterForm({ setupRequired }: { setupRequired?: boolean }) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await signUpAction({ fullName, email, password, confirmPassword });
      if (!res.success) {
        setError(res.error ?? "Unable to register.");
        return;
      }
      if (res.data?.needsVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        toast.success("Account created!");
        router.push("/dashboard");
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {setupRequired && (
        <InlineAlert variant="warning">
          Configure Supabase keys in <code className="font-mono">.env.local</code> before creating
          an account.
        </InlineAlert>
      )}
      {error && <InlineAlert variant="error">{error}</InlineAlert>}

      <div className="space-y-1.5">
        <Label htmlFor="reg-name">Full name</Label>
        <Input
          id="reg-name"
          type="text"
          autoComplete="name"
          placeholder="Alex Morgan"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          minLength={2}
          maxLength={100}
          disabled={pending}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-email">Email address</Label>
        <Input
          id="reg-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={pending}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-password">Password</Label>
        <div className="relative">
          <Input
            id="reg-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="8+ chars, upper, lower & number"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={pending}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-confirm">Confirm password</Label>
        <Input
          id="reg-confirm"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          disabled={pending}
        />
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Create account
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await forgotPasswordAction({ email });
      if (!res.success) {
        setError(res.error ?? "Unable to send reset email.");
        return;
      }
      setSubmitted(true);
    });
  }

  if (submitted) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
          <MailCheck className="h-6 w-6" />
        </div>
        <p className="text-sm text-foreground">
          If an account exists for <span className="font-medium">{email}</span>, we sent a
          password reset link. Check your inbox and spam folder.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Return to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <InlineAlert variant="error">{error}</InlineAlert>}
      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Email address</Label>
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={pending}
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await resetPasswordAction({ password, confirmPassword });
      if (!res.success) {
        setError(res.error ?? "Unable to update password.");
        return;
      }
      setDone(true);
      toast.success("Password updated successfully.");
      setTimeout(() => router.push("/dashboard"), 1200);
    });
  }

  if (done) {
    return (
      <InlineAlert variant="success">
        Your password has been updated. Redirecting to your vault...
      </InlineAlert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <InlineAlert variant="error">{error}</InlineAlert>}
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          placeholder="8+ chars, upper, lower & number"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={pending}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm-new-password">Confirm new password</Label>
        <Input
          id="confirm-new-password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          disabled={pending}
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Update password
      </Button>
    </form>
  );
}
