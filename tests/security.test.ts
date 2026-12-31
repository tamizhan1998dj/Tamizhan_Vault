import { describe, expect, it } from "vitest";
import {
  extractFileExtension,
  generateSecureStoragePath,
  isPathOwnedByUser,
  validateUploadMetadata,
  verifyMagicBytes,
} from "@/lib/security/file-validation";
import { checkRateLimit } from "@/lib/security/rate-limit";

describe("File upload security", () => {
  it("extracts lowercase extensions safely and strips path segments", () => {
    expect(extractFileExtension("C:\\evil\\path\\report.PDF")).toBe("pdf");
    expect(extractFileExtension("../../secret/deck.pptx")).toBe("pptx");
    expect(extractFileExtension("noext")).toBe("");
    expect(extractFileExtension(".hidden")).toBe("");
  });

  it("blocks executable and script extensions", () => {
    for (const fileName of ["malware.exe", "shell.sh", "payload.html", "script.js", "xss.svg"]) {
      const res = validateUploadMetadata({
        fileName,
        mimeType: "application/octet-stream",
        sizeBytes: 1024,
        maxBytes: 10 * 1024 * 1024,
      });
      expect(res.valid).toBe(false);
    }
  });

  it("blocks path traversal and null bytes in filenames", () => {
    expect(
      validateUploadMetadata({
        fileName: "../secret.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2048,
        maxBytes: 10 * 1024 * 1024,
      }).valid
    ).toBe(false);

    expect(
      validateUploadMetadata({
        fileName: "safe.pdf\0.exe",
        mimeType: "application/pdf",
        sizeBytes: 2048,
        maxBytes: 10 * 1024 * 1024,
      }).valid
    ).toBe(false);
  });

  it("rejects mismatched MIME types", () => {
    const res = validateUploadMetadata({
      fileName: "deck.pdf",
      mimeType: "text/html",
      sizeBytes: 2048,
      maxBytes: 10 * 1024 * 1024,
    });
    expect(res.valid).toBe(false);
  });

  it("rejects files exceeding max size or empty files", () => {
    expect(
      validateUploadMetadata({
        fileName: "empty.pdf",
        mimeType: "application/pdf",
        sizeBytes: 0,
        maxBytes: 10 * 1024 * 1024,
      }).valid
    ).toBe(false);

    expect(
      validateUploadMetadata({
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        sizeBytes: 26 * 1024 * 1024,
        maxBytes: 25 * 1024 * 1024,
      }).valid
    ).toBe(false);
  });

  it("restricts presentation uploads to allowed deck formats", () => {
    expect(
      validateUploadMetadata({
        fileName: "archive.zip",
        mimeType: "application/zip",
        sizeBytes: 1024,
        maxBytes: 25 * 1024 * 1024,
        requirePresentationType: true,
      }).valid
    ).toBe(false);

    expect(
      validateUploadMetadata({
        fileName: "keynote.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        maxBytes: 25 * 1024 * 1024,
        requirePresentationType: true,
      }).valid
    ).toBe(true);
  });

  it("verifies magic bytes accurately and rejects spoofed headers", () => {
    const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const exeHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const zipHeader = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const textBytes = new TextEncoder().encode("Hello Obsidian Vault!");
    const binaryText = new Uint8Array([0x48, 0x65, 0x00, 0x6c, 0x6f]);

    expect(verifyMagicBytes(pdfHeader, "pdf")).toBe(true);
    expect(verifyMagicBytes(exeHeader, "pdf")).toBe(false);
    expect(verifyMagicBytes(pngHeader, "png")).toBe(true);
    expect(verifyMagicBytes(exeHeader, "png")).toBe(false);
    expect(verifyMagicBytes(zipHeader, "zip")).toBe(true);
    expect(verifyMagicBytes(textBytes, "text")).toBe(true);
    expect(verifyMagicBytes(binaryText, "text")).toBe(false);
  });

  it("generates randomized user-scoped storage paths and validates ownership", () => {
    const userA = "11111111-1111-4111-8111-111111111111";
    const userB = "22222222-2222-4222-8222-222222222222";
    const path1 = generateSecureStoragePath(userA, "pdf");
    const path2 = generateSecureStoragePath(userA, "pdf");

    expect(path1).not.toBe(path2);
    expect(isPathOwnedByUser(path1, userA)).toBe(true);
    expect(isPathOwnedByUser(path1, userB)).toBe(false);
    expect(isPathOwnedByUser(`${userA}/../${userB}/file.pdf`, userA)).toBe(false);
  });
});

describe("Rate limiter", () => {
  it("enforces request limits within the sliding window", () => {
    const key = `test-limit-${Date.now()}`;
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 3, 60_000).allowed).toBe(false);
  });
});
