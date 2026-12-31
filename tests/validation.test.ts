import { describe, expect, it } from "vitest";
import {
  deleteAccountSchema,
  folderSchema,
  presentationCreateSchema,
  registerSchema,
  taskCreateSchema,
} from "@/lib/validation/schemas";

describe("Validation schemas", () => {
  it("enforces strong passwords and matching confirmation on registration", () => {
    const weak = registerSchema.safeParse({
      fullName: "Alex",
      email: "alex@example.com",
      password: "password",
      confirmPassword: "password",
    });
    expect(weak.success).toBe(false);

    const mismatch = registerSchema.safeParse({
      fullName: "Alex",
      email: "alex@example.com",
      password: "Password123",
      confirmPassword: "Password124",
    });
    expect(mismatch.success).toBe(false);

    const valid = registerSchema.safeParse({
      fullName: "Alex Morgan",
      email: "alex@example.com",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(valid.success).toBe(true);
  });

  it("rejects dangerous characters in folder names and validates hex colors", () => {
    expect(folderSchema.safeParse({ name: "valid-folder", color: "#F97316" }).success).toBe(true);
    expect(folderSchema.safeParse({ name: "bad/folder", color: "#F97316" }).success).toBe(false);
    expect(folderSchema.safeParse({ name: "valid", color: "orange" }).success).toBe(false);
  });

  it("validates presentation bounds", () => {
    expect(
      presentationCreateSchema.safeParse({
        title: "Roadmap",
        targetDurationMinutes: 20,
        slideCount: 15,
      }).success
    ).toBe(true);
    expect(
      presentationCreateSchema.safeParse({
        title: "Roadmap",
        targetDurationMinutes: 999,
        slideCount: 10,
      }).success
    ).toBe(false);
  });

  it("validates task creation and account deletion phrase", () => {
    expect(taskCreateSchema.safeParse({ title: "Review deck", priority: "high" }).success).toBe(
      true
    );
    expect(deleteAccountSchema.safeParse({ confirmation: "delete my vault" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: "DELETE MY VAULT" }).success).toBe(true);
  });
});
