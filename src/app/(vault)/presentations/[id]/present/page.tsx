import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { ALLOWED_SIGNED_URL_TTL_SECONDS } from "@/lib/env";
import { isPathOwnedByUser } from "@/lib/security/file-validation";
import { uuidSchema } from "@/lib/validation/schemas";
import { PresenterStage } from "@/components/vault/presenter-stage";
import type { PresentationWithFile } from "@/types/database";

export const metadata: Metadata = {
  title: "Presentation Mode",
};

export default async function PresentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await getAuthenticatedUser();
  if (!user) return null;

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const supabase = await createClient();
  const { data: deck, error } = await supabase
    .from("presentations")
    .select(
      "*, file:files(id, name, mime_type, extension, size_bytes, bucket_id, storage_path)"
    )
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .single();

  if (error || !deck) notFound();

  const typedDeck = deck as PresentationWithFile;
  let signedFileUrl: string | null = null;

  if (
    typedDeck.file?.storage_path &&
    isPathOwnedByUser(typedDeck.file.storage_path, user.id)
  ) {
    const { data: signed } = await supabase.storage
      .from(typedDeck.file.bucket_id)
      .createSignedUrl(typedDeck.file.storage_path, ALLOWED_SIGNED_URL_TTL_SECONDS);
    signedFileUrl = signed?.signedUrl ?? null;
  }

  return <PresenterStage presentation={typedDeck} signedFileUrl={signedFileUrl} />;
}
