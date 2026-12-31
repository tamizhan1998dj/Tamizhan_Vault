"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl, isSupabaseConfigured } from "@/lib/env";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import { checkRateLimit, getRequestClientKey } from "@/lib/security/rate-limit";
import { logActivity } from "@/lib/security/activity";
import type { ActionResult } from "@/types/database";

export async function signInAction(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ redirectTo?: string; emailNotConfirmed?: boolean }>> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured yet. Add your project URL and anon key to .env.local.",
    };
  }

  const hdrs = await headers();
  const limit = checkRateLimit(getRequestClientKey(hdrs, "login"), 12, 60_000);
  if (!limit.allowed) {
    return {
      success: false,
      error: "Too many sign-in attempts. Please wait a minute and try again.",
    };
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid credentials." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[Auth SignIn]", error?.code, error?.message);
    }
    const code = error?.code ?? "";
    const msg = (error?.message ?? "").toLowerCase();
    if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
      return {
        success: false,
        error: "Your email isn't verified yet. Check your inbox/spam or resend the confirmation email below.",
        data: { emailNotConfirmed: true },
      };
    }
    return {
      success: false,
      error: "Incorrect email or password.",
    };
  }

  await logActivity(supabase, {
    userId: data.user.id,
    action: "signed_in",
    resourceType: "security",
    resourceName: data.user.email ?? "account",
  });

  revalidatePath("/", "layout");
  return { success: true, data: { redirectTo: "/dashboard" } };
}

export async function resendVerificationAction(input: {
  email: string;
}): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: "Supabase is not configured." };
  }

  const hdrs = await headers();
  const limit = checkRateLimit(getRequestClientKey(hdrs, "resend"), 5, 60_000);
  if (!limit.allowed) {
    return {
      success: false,
      error: "Please wait a minute before requesting another email.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const siteUrl = getSiteUrl();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return {
      success: false,
      error: "Could not resend email right now. Supabase free tier limits emails to a few per hour.",
    };
  }

  return { success: true };
}

export async function signUpAction(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult<{ needsVerification: boolean }>> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured yet. Add your project URL and anon key to .env.local.",
    };
  }

  const hdrs = await headers();
  const limit = checkRateLimit(getRequestClientKey(hdrs, "register"), 8, 60_000);
  if (!limit.allowed) {
    return {
      success: false,
      error: "Too many registration requests. Please wait a minute and try again.",
    };
  }

  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid registration details." };
  }

  const supabase = await createClient();
  const siteUrl = getSiteUrl();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/dashboard`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[Auth SignUp]", error.code, error.message);
    }
    return {
      success: false,
      error: "Unable to create account with those details. If you already registered, try signing in.",
    };
  }

  const needsVerification = !data.session;
  revalidatePath("/", "layout");
  return { success: true, data: { needsVerification } };
}

export async function forgotPasswordAction(input: {
  email: string;
}): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: "Supabase is not configured yet. Add your project URL and anon key to .env.local.",
    };
  }

  const hdrs = await headers();
  const limit = checkRateLimit(getRequestClientKey(hdrs, "forgot"), 6, 60_000);
  if (!limit.allowed) {
    return {
      success: false,
      error: "Too many reset requests. Please wait a minute and try again.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid email address." };
  }

  const supabase = await createClient();
  const siteUrl = getSiteUrl();

  // Intentionally return success regardless of account existence to prevent user enumeration
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  return { success: true };
}

export async function resetPasswordAction(input: {
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: "Supabase is not configured." };
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Your password reset session has expired. Please request a new reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      success: false,
      error: "Could not update password. Choose a stronger password and try again.",
    };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "password_reset",
    resourceType: "security",
    resourceName: "account password",
  });

  return { success: true };
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await logActivity(supabase, {
        userId: user.id,
        action: "signed_out",
        resourceType: "security",
        resourceName: user.email ?? "account",
      });
    }
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
