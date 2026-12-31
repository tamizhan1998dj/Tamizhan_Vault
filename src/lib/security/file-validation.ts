import type { FileCategory, VaultBucketId } from "@/types/database";

export interface AllowedFileSpec {
  extension: string;
  mimeTypes: string[];
  category: FileCategory;
  signature: "pdf" | "png" | "jpeg" | "gif" | "webp" | "zip" | "ole" | "text";
}

export const ALLOWED_FILE_SPECS: AllowedFileSpec[] = [
  {
    extension: "pdf",
    mimeTypes: ["application/pdf"],
    category: "document",
    signature: "pdf",
  },
  {
    extension: "ppt",
    mimeTypes: ["application/vnd.ms-powerpoint"],
    category: "presentation",
    signature: "ole",
  },
  {
    extension: "pptx",
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ],
    category: "presentation",
    signature: "zip",
  },
  {
    extension: "doc",
    mimeTypes: ["application/msword"],
    category: "document",
    signature: "ole",
  },
  {
    extension: "docx",
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
    category: "document",
    signature: "zip",
  },
  {
    extension: "xls",
    mimeTypes: ["application/vnd.ms-excel"],
    category: "spreadsheet",
    signature: "ole",
  },
  {
    extension: "xlsx",
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
    category: "spreadsheet",
    signature: "zip",
  },
  {
    extension: "txt",
    mimeTypes: ["text/plain"],
    category: "document",
    signature: "text",
  },
  {
    extension: "csv",
    mimeTypes: ["text/csv", "application/vnd.ms-excel"],
    category: "spreadsheet",
    signature: "text",
  },
  {
    extension: "md",
    mimeTypes: ["text/markdown", "text/plain"],
    category: "document",
    signature: "text",
  },
  {
    extension: "png",
    mimeTypes: ["image/png"],
    category: "image",
    signature: "png",
  },
  {
    extension: "jpg",
    mimeTypes: ["image/jpeg"],
    category: "image",
    signature: "jpeg",
  },
  {
    extension: "jpeg",
    mimeTypes: ["image/jpeg"],
    category: "image",
    signature: "jpeg",
  },
  {
    extension: "webp",
    mimeTypes: ["image/webp"],
    category: "image",
    signature: "webp",
  },
  {
    extension: "gif",
    mimeTypes: ["image/gif"],
    category: "image",
    signature: "gif",
  },
  {
    extension: "zip",
    mimeTypes: ["application/zip", "application/x-zip-compressed"],
    category: "archive",
    signature: "zip",
  },
];

export const PRESENTATION_EXTENSIONS = new Set(["pdf", "ppt", "pptx", "png", "jpg", "jpeg", "webp"]);
export const PREVIEWABLE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
export const PREVIEWABLE_TEXT_EXTENSIONS = new Set(["txt", "md", "csv"]);

export function extractFileExtension(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "";
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) return "";
  return base.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function getAllowedFileSpec(extension: string): AllowedFileSpec | undefined {
  return ALLOWED_FILE_SPECS.find((spec) => spec.extension === extension.toLowerCase());
}

/**
 * Inspects file header magic bytes to reject spoofed extensions / MIME types.
 * Note: Magic-byte inspection detects format mismatches but does NOT replace
 * dedicated antivirus/malware scanning.
 */
export function verifyMagicBytes(bytes: Uint8Array, signature: AllowedFileSpec["signature"]): boolean {
  if (bytes.length === 0) return false;

  switch (signature) {
    case "pdf":
      // %PDF-
      return (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      );

    case "png":
      // 89 50 4E 47 0D 0A 1A 0A
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );

    case "jpeg":
      // FF D8 FF
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

    case "gif":
      // GIF87a or GIF89a
      return (
        bytes.length >= 6 &&
        bytes[0] === 0x47 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x38 &&
        (bytes[4] === 0x37 || bytes[4] === 0x39) &&
        bytes[5] === 0x61
      );

    case "webp":
      // RIFF....WEBP
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );

    case "zip":
      // PK\x03\x04 or empty/spanned zip headers
      return (
        bytes.length >= 4 &&
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
        (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
      );

    case "ole":
      // D0 CF 11 E0 A1 B1 1A E1 (legacy MS Office binary format)
      return (
        bytes.length >= 8 &&
        bytes[0] === 0xd0 &&
        bytes[1] === 0xcf &&
        bytes[2] === 0x11 &&
        bytes[3] === 0xe0 &&
        bytes[4] === 0xa1 &&
        bytes[5] === 0xb1 &&
        bytes[6] === 0x1a &&
        bytes[7] === 0xe1
      );

    case "text": {
      // Reject binary content containing null bytes in the first 4KB
      const sampleLen = Math.min(bytes.length, 4096);
      for (let i = 0; i < sampleLen; i++) {
        if (bytes[i] === 0x00) return false;
      }
      return true;
    }

    default:
      return false;
  }
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
  normalizedMime?: string;
  category?: FileCategory;
}

export function validateUploadMetadata(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxBytes: number;
  requirePresentationType?: boolean;
}): FileValidationResult {
  const { fileName, mimeType, sizeBytes, maxBytes, requirePresentationType } = params;

  if (!fileName || fileName.trim().length === 0) {
    return { valid: false, error: "File name is required." };
  }

  if (fileName.includes("..") || fileName.includes("\0")) {
    return { valid: false, error: "Invalid file name." };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, error: "File cannot be empty." };
  }

  if (sizeBytes > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `File exceeds the ${mb} MB limit.` };
  }

  const ext = extractFileExtension(fileName);
  if (!ext) {
    return { valid: false, error: "File must have a valid extension." };
  }

  if (requirePresentationType && !PRESENTATION_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: "Presentations must be PDF, PPT, PPTX, PNG, JPG, or WebP files.",
    };
  }

  const spec = getAllowedFileSpec(ext);
  if (!spec) {
    return {
      valid: false,
      error: `File type ".${ext}" is not permitted for security reasons.`,
    };
  }

  const normalizedIncomingMime = mimeType.trim().toLowerCase();
  if (
    normalizedIncomingMime &&
    normalizedIncomingMime !== "application/octet-stream" &&
    !spec.mimeTypes.includes(normalizedIncomingMime)
  ) {
    return {
      valid: false,
      error: `MIME type "${normalizedIncomingMime}" does not match ".${ext}" files.`,
    };
  }

  return {
    valid: true,
    extension: spec.extension,
    normalizedMime: spec.mimeTypes[0],
    category: spec.category,
  };
}

export function generateSecureStoragePath(userId: string, extension: string): string {
  const safeUserId = userId.replace(/[^a-zA-Z0-9-]/g, "");
  const safeExt = extension.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!safeUserId || !safeExt) {
    throw new Error("Invalid user ID or file extension for storage path.");
  }
  const objectId = globalThis.crypto.randomUUID();
  return `${safeUserId}/${objectId}.${safeExt}`;
}

export function isPathOwnedByUser(storagePath: string, userId: string): boolean {
  if (!storagePath || !userId) return false;
  if (storagePath.includes("..") || storagePath.includes("\\") || storagePath.includes("\0")) {
    return false;
  }
  return storagePath.startsWith(`${userId}/`);
}

export function getBucketForUpload(requirePresentationType?: boolean): VaultBucketId {
  return requirePresentationType ? "vault-presentations" : "vault-files";
}

export const ACCEPT_FILES_ATTR = ALLOWED_FILE_SPECS.map((s) => `.${s.extension}`).join(",");
export const ACCEPT_PRESENTATIONS_ATTR = Array.from(PRESENTATION_EXTENSIONS)
  .map((ext) => `.${ext}`)
  .join(",");
