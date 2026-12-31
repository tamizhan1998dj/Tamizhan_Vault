import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid identifier.");

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Password is required.").max(128),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name must be 100 characters or fewer."),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password is too long.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const folderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Folder name is required.")
    .max(80, "Folder name must be 80 characters or fewer.")
    .refine((v) => !/[<>:"/\\|?*\u0000-\u001f]/.test(v), "Folder name contains invalid characters."),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Select a valid color.")
    .default("#F97316"),
  parentId: z.string().uuid().nullable().optional(),
});

export const fileRenameSchema = z.object({
  id: uuidSchema,
  name: z
    .string()
    .trim()
    .min(1, "File name is required.")
    .max(200, "File name is too long.")
    .refine((v) => !/[<>:"/\\|?*\u0000-\u001f]/.test(v), "File name contains invalid characters."),
  description: z.string().trim().max(500).optional(),
  folderId: z.string().uuid().nullable().optional(),
});

export const slideNoteSchema = z.object({
  slide: z.number().int().min(1).max(500),
  note: z.string().max(4000),
});

export const slideOutlineItemSchema = z.object({
  title: z.string().trim().min(1).max(160),
  bullets: z.array(z.string().trim().max(300)).max(12),
});

export const presentationCreateSchema = z.object({
  title: z.string().trim().min(1, "Presentation title is required.").max(160),
  description: z.string().trim().max(1000).default(""),
  targetDurationMinutes: z.coerce.number().int().min(1).max(240).default(15),
  slideCount: z.coerce.number().int().min(1).max(500).default(1),
  fileId: z.string().uuid().nullable().optional(),
});

export const presentationUpdateSchema = z.object({
  id: uuidSchema,
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  targetDurationMinutes: z.coerce.number().int().min(1).max(240).optional(),
  slideCount: z.coerce.number().int().min(1).max(500).optional(),
  speakerNotes: z.array(slideNoteSchema).max(500).optional(),
  slidesOutline: z.array(slideOutlineItemSchema).max(100).optional(),
  isStarred: z.boolean().optional(),
});

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Task title is required.").max(200),
  listName: z.string().trim().min(1).max(40).default("Today"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueAt: z.string().datetime().nullable().optional(),
});

export const taskUpdateSchema = z.object({
  id: uuidSchema,
  title: z.string().trim().min(1).max(200).optional(),
  listName: z.string().trim().min(1).max(40).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueAt: z.string().datetime().nullable().optional(),
  isCompleted: z.boolean().optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
});

export const preferencesUpdateSchema = z.object({
  theme: z.enum(["system", "dark", "light"]).optional(),
  defaultFileView: z.enum(["grid", "list"]).optional(),
  presenterTimerMinutes: z.coerce.number().int().min(1).max(240).optional(),
  showStorageWidget: z.boolean().optional(),
  compactSidebar: z.boolean().optional(),
});

export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE MY VAULT", {
    errorMap: () => ({ message: 'Type "DELETE MY VAULT" exactly to confirm.' }),
  }),
});
