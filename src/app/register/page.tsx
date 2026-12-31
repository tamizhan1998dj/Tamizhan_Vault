import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/auth-forms";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Create Account",
};

export default function RegisterPage() {
  const setupRequired = !isSupabaseConfigured();

  return (
    <AuthShell
      title="Create your vault"
      description="Set up your Tamizhan Vault account."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm setupRequired={setupRequired} />
    </AuthShell>
  );
}
