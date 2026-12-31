"use server";

import { revalidatePath } from "next/cache";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import {
  presentationCreateSchema,
  presentationUpdateSchema,
  uuidSchema,
} from "@/lib/validation/schemas";
import { logActivity } from "@/lib/security/activity";
import { safeErrorMessage } from "@/lib/utils";
import type { ActionResult, Presentation, SlideNote, SlideOutlineItem } from "@/types/database";

export async function createPresentationAction(input: {
  title: string;
  description?: string;
  targetDurationMinutes?: number;
  slideCount?: number;
  fileId?: string | null;
}): Promise<ActionResult<Presentation>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = presentationCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid presentation data." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("presentations")
    .insert({
      user_id: user.id,
      file_id: parsed.data.fileId ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      target_duration_minutes: parsed.data.targetDurationMinutes,
      slide_count: parsed.data.slideCount,
      speaker_notes: [
        { slide: 1, note: "Welcome the audience and introduce the core objective of this deck." },
      ],
      slides_outline: [],
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to create presentation.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "created_presentation",
    resourceType: "presentation",
    resourceId: data.id,
    resourceName: data.title,
  });

  revalidatePath("/presentations");
  revalidatePath("/dashboard");
  return { success: true, data: data as Presentation };
}

export async function updatePresentationAction(input: {
  id: string;
  title?: string;
  description?: string;
  targetDurationMinutes?: number;
  slideCount?: number;
  speakerNotes?: SlideNote[];
  slidesOutline?: SlideOutlineItem[];
  isStarred?: boolean;
}): Promise<ActionResult<Presentation>> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = presentationUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid presentation update." };
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) payload.title = parsed.data.title;
  if (parsed.data.description !== undefined) payload.description = parsed.data.description;
  if (parsed.data.targetDurationMinutes !== undefined)
    payload.target_duration_minutes = parsed.data.targetDurationMinutes;
  if (parsed.data.slideCount !== undefined) payload.slide_count = parsed.data.slideCount;
  if (parsed.data.speakerNotes !== undefined) payload.speaker_notes = parsed.data.speakerNotes;
  if (parsed.data.slidesOutline !== undefined) payload.slides_outline = parsed.data.slidesOutline;
  if (parsed.data.isStarred !== undefined) payload.is_starred = parsed.data.isStarred;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("presentations")
    .update(payload)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: safeErrorMessage("Unable to update presentation.", error) };
  }

  revalidatePath("/presentations");
  revalidatePath(`/presentations/${parsed.data.id}/present`);
  revalidatePath("/dashboard");
  return { success: true, data: data as Presentation };
}

export async function markPresentedAction(presentationId: string): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(presentationId);
  if (!parsed.success) return { success: false, error: "Invalid presentation ID." };

  const supabase = await createClient();
  const { data } = await supabase
    .from("presentations")
    .update({ last_presented_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id, title")
    .single();

  if (data) {
    await logActivity(supabase, {
      userId: user.id,
      action: "presented_deck",
      resourceType: "presentation",
      resourceId: data.id,
      resourceName: data.title,
    });
  }

  revalidatePath("/presentations");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deletePresentationAction(presentationId: string): Promise<ActionResult> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured || !user) return { success: false, error: "Authentication required." };

  const parsed = uuidSchema.safeParse(presentationId);
  if (!parsed.success) return { success: false, error: "Invalid presentation ID." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("presentations")
    .select("id, title")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .single();

  if (!existing) return { success: false, error: "Presentation not found." };

  const { error } = await supabase
    .from("presentations")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: safeErrorMessage("Unable to delete presentation.", error) };
  }

  await logActivity(supabase, {
    userId: user.id,
    action: "deleted_presentation",
    resourceType: "presentation",
    resourceId: existing.id,
    resourceName: existing.title,
  });

  revalidatePath("/presentations");
  revalidatePath("/dashboard");
  return { success: true };
}
