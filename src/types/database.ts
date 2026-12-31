export type ThemePreference = "system" | "dark" | "light";
export type FileViewMode = "grid" | "list";
export type FileCategory =
  | "document"
  | "presentation"
  | "image"
  | "spreadsheet"
  | "archive"
  | "other";
export type VaultBucketId = "vault-files" | "vault-presentations";
export type TaskPriority = "low" | "medium" | "high";
export type ActivityResourceType =
  | "file"
  | "folder"
  | "presentation"
  | "task"
  | "account"
  | "security";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  storage_quota_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  theme: ThemePreference;
  default_file_view: FileViewMode;
  presenter_timer_minutes: number;
  show_storage_widget: boolean;
  compact_sidebar: boolean;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface VaultFile {
  id: string;
  user_id: string;
  folder_id: string | null;
  name: string;
  original_name: string;
  storage_path: string;
  bucket_id: VaultBucketId;
  mime_type: string;
  extension: string;
  size_bytes: number;
  category: FileCategory;
  is_starred: boolean;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface SlideNote {
  slide: number;
  note: string;
}

export interface SlideOutlineItem {
  title: string;
  bullets: string[];
}

export interface Presentation {
  id: string;
  user_id: string;
  file_id: string | null;
  title: string;
  description: string;
  target_duration_minutes: number;
  slide_count: number;
  speaker_notes: SlideNote[];
  slides_outline: SlideOutlineItem[];
  is_starred: boolean;
  last_presented_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PresentationWithFile extends Presentation {
  file?: Pick<
    VaultFile,
    "id" | "name" | "mime_type" | "extension" | "size_bytes" | "bucket_id" | "storage_path"
  > | null;
}

export interface VaultTask {
  id: string;
  user_id: string;
  title: string;
  list_name: string;
  priority: TaskPriority;
  due_at: string | null;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  resource_type: ActivityResourceType;
  resource_id: string | null;
  resource_name: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}
