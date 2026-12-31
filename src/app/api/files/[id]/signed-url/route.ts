import { NextResponse, type NextRequest } from "next/server";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { ALLOWED_SIGNED_URL_TTL_SECONDS } from "@/lib/env";
import { isPathOwnedByUser } from "@/lib/security/file-validation";
import { checkRateLimit, getRequestClientKey } from "@/lib/security/rate-limit";
import { uuidSchema } from "@/lib/validation/schemas";
import { safeErrorMessage } from "@/lib/utils";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, configured } = await getAuthenticatedUser();
    if (!configured) {
      return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
    }
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const rate = checkRateLimit(
      getRequestClientKey(request.headers, "signed-url", user.id),
      60,
      60_000
    );
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
    }

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: file, error } = await supabase
      .from("files")
      .select("id, name, storage_path, bucket_id, mime_type, extension, user_id")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .single();

    if (error || !file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    if (!isPathOwnedByUser(file.storage_path, user.id)) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const download = request.nextUrl.searchParams.get("download") === "1";

    const { data: signed, error: signError } = await supabase.storage
      .from(file.bucket_id)
      .createSignedUrl(file.storage_path, ALLOWED_SIGNED_URL_TTL_SECONDS, {
        download: download ? file.name : false,
      });

    if (signError || !signed?.signedUrl) {
      return NextResponse.json(
        { error: safeErrorMessage("Could not generate access URL.", signError) },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        url: signed.signedUrl,
        expiresIn: ALLOWED_SIGNED_URL_TTL_SECONDS,
        fileName: file.name,
        mimeType: file.mime_type,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: safeErrorMessage("Unable to process request.", error) },
      { status: 500 }
    );
  }
}
