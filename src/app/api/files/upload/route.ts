import { NextResponse, type NextRequest } from "next/server";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { getMaxUploadBytes } from "@/lib/env";
import {
  generateSecureStoragePath,
  getAllowedFileSpec,
  getBucketForUpload,
  validateUploadMetadata,
  verifyMagicBytes,
} from "@/lib/security/file-validation";
import { checkRateLimit, getRequestClientKey } from "@/lib/security/rate-limit";
import { logActivity } from "@/lib/security/activity";
import { sanitizeDisplayName, safeErrorMessage } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { user, configured } = await getAuthenticatedUser();
    if (!configured) {
      return NextResponse.json(
        { error: "Supabase is not configured on this server." },
        { status: 503 }
      );
    }
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const rate = checkRateLimit(getRequestClientKey(request.headers, "upload", user.id), 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Upload rate limit exceeded. Please wait a moment and retry." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const uploaded = formData.get("file");
    const folderIdRaw = formData.get("folderId");
    const descriptionRaw = formData.get("description");
    const isPresentation = formData.get("kind") === "presentation";

    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    let folderId: string | null = null;
    if (typeof folderIdRaw === "string" && folderIdRaw.trim() !== "" && folderIdRaw !== "none") {
      const parsedFolder = uuidSchema.safeParse(folderIdRaw.trim());
      if (!parsedFolder.success) {
        return NextResponse.json({ error: "Invalid folder ID." }, { status: 400 });
      }
      folderId = parsedFolder.data;
    }

    const description =
      typeof descriptionRaw === "string" ? descriptionRaw.trim().slice(0, 500) : "";

    const maxBytes = getMaxUploadBytes();
    const validation = validateUploadMetadata({
      fileName: uploaded.name,
      mimeType: uploaded.type,
      sizeBytes: uploaded.size,
      maxBytes,
      requirePresentationType: isPresentation,
    });

    if (!validation.valid || !validation.extension || !validation.normalizedMime || !validation.category) {
      return NextResponse.json(
        { error: validation.error ?? "Invalid file." },
        { status: 400 }
      );
    }

    const arrayBuffer = await uploaded.arrayBuffer();
    const fileBytes = new Uint8Array(arrayBuffer);

    const spec = getAllowedFileSpec(validation.extension);
    if (!spec || !verifyMagicBytes(fileBytes, spec.signature)) {
      return NextResponse.json(
        {
          error:
            "File signature does not match its extension. Upload rejected for security.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Verify user's storage quota
    const [{ data: profile }, { data: existingFiles }] = await Promise.all([
      supabase
        .from("profiles")
        .select("storage_quota_bytes")
        .eq("id", user.id)
        .single(),
      supabase.from("files").select("size_bytes").eq("user_id", user.id),
    ]);

    const quotaBytes = profile?.storage_quota_bytes ?? 1024 * 1024 * 1024;
    const currentUsage = (existingFiles ?? []).reduce(
      (sum, row) => sum + Number(row.size_bytes ?? 0),
      0
    );

    if (currentUsage + uploaded.size > quotaBytes) {
      return NextResponse.json(
        { error: "Storage quota exceeded. Delete unused files to free up space." },
        { status: 413 }
      );
    }

    // Verify folder ownership before storing object
    if (folderId) {
      const { data: folder } = await supabase
        .from("folders")
        .select("id")
        .eq("id", folderId)
        .eq("user_id", user.id)
        .single();
      if (!folder) {
        return NextResponse.json({ error: "Target folder not found." }, { status: 404 });
      }
    }

    const bucketId = getBucketForUpload(isPresentation);
    const storagePath = generateSecureStoragePath(user.id, validation.extension);
    const safeName = sanitizeDisplayName(uploaded.name) || `file.${validation.extension}`;

    const { error: uploadError } = await supabase.storage
      .from(bucketId)
      .upload(storagePath, fileBytes, {
        contentType: validation.normalizedMime,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: safeErrorMessage("Storage upload failed.", uploadError) },
        { status: 500 }
      );
    }

    const { data: inserted, error: dbError } = await supabase
      .from("files")
      .insert({
        user_id: user.id,
        folder_id: folderId,
        name: safeName,
        original_name: safeName,
        storage_path: storagePath,
        bucket_id: bucketId,
        mime_type: validation.normalizedMime,
        extension: validation.extension,
        size_bytes: uploaded.size,
        category: validation.category,
        description,
      })
      .select("*")
      .single();

    if (dbError || !inserted) {
      // Clean up orphaned object if database insert fails
      await supabase.storage.from(bucketId).remove([storagePath]);
      return NextResponse.json(
        { error: safeErrorMessage("Failed to save file metadata.", dbError) },
        { status: 500 }
      );
    }

    await logActivity(supabase, {
      userId: user.id,
      action: isPresentation ? "uploaded_presentation_file" : "uploaded_file",
      resourceType: "file",
      resourceId: inserted.id,
      resourceName: inserted.name,
      metadata: { size_bytes: inserted.size_bytes, extension: inserted.extension },
    });

    return NextResponse.json({ file: inserted }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: safeErrorMessage("Unexpected error while uploading file.", error) },
      { status: 500 }
    );
  }
}
