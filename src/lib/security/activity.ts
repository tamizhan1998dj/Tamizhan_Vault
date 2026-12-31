import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityResourceType } from "@/types/database";

export async function logActivity(
  supabase: SupabaseClient,
  params: {
    userId: string;
    action: string;
    resourceType: ActivityResourceType;
    resourceId?: string | null;
    resourceName?: string | null;
    metadata?: Record<string, unknown>;
  }
) {
  try {
    await supabase.from("activity_logs").insert({
      user_id: params.userId,
      action: params.action.slice(0, 64),
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      resource_name: params.resourceName ? params.resourceName.slice(0, 200) : null,
      metadata: params.metadata ?? {},
    });
  } catch (err) {
    // Activity logging should never crash the primary user operation
    if (process.env.NODE_ENV !== "production") {
      console.warn("[ActivityLog]", err);
    }
  }
}
