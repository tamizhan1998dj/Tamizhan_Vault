import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string; error?: string }>;
}) {
  const params = await searchParams;
  const setupRequired = params.setup === "required" || !isSupabaseConfigured();
  const callbackError =
    params.error === "auth_callback_failed" || params.error === "link_expired";

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to Tamizhan Vault."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm setupRequired={setupRequired} callbackError={callbackError} />
    </AuthShell>
  );
}
