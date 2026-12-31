import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Verify Email",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <AuthShell
      title="Verify your email"
      description="Confirm your email to activate your Tamizhan Vault account."
    >
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary border border-primary/25">
          <MailCheck className="h-7 w-7" />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Check {email ? <span className="font-medium text-foreground">{email}</span> : "your inbox"}{" "}
          and click the verification link to unlock your vault. If you don&apos;t see it, check
          your spam or promotions folder.
        </p>
        <div className="flex flex-col gap-2">
          <Button asChild className="w-full">
            <Link href="/login">Continue to sign in</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href="/register">Use a different email</Link>
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
