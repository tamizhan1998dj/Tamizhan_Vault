"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  Grid3X3,
  Image as ImageIcon,
  List,
  Loader2,
  MoreVertical,
  Pencil,
  Presentation,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import {
  createFolderAction,
  deleteFileAction,
  deleteFolderAction,
  toggleFileStarAction,
  updateFileAction,
} from "@/actions/files";
import {
  ACCEPT_FILES_ATTR,
  PREVIEWABLE_IMAGE_EXTENSIONS,
  PREVIEWABLE_TEXT_EXTENSIONS,
} from "@/lib/security/file-validation";
import { DEFAULT_MAX_UPLOAD_MB, DEFAULT_PAGE_SIZE } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatBytes, formatShortDate } from "@/lib/utils";
import type { FileCategory, Folder, VaultFile } from "@/types/database";

const FOLDER_COLORS = ["#F97316", "#3B82F6", "#22C55E", "#F59E0B", "#EC4899", "#8B5CF6"];

function FileIcon({ category, className }: { category: FileCategory; className?: string }) {
  switch (category) {
    case "presentation":
      return <Presentation className={cn("h-5 w-5 text-primary", className)} />;
    case "image":
      return <ImageIcon className={cn("h-5 w-5 text-info", className)} />;
    case "spreadsheet":
      return <FileSpreadsheet className={cn("h-5 w-5 text-success", className)} />;
    case "archive":
      return <FileArchive className={cn("h-5 w-5 text-warning", className)} />;
    default:
      return <FileText className={cn("h-5 w-5 text-primary", className)} />;
  }
}

export function FilesManager({
  initialFiles,
  initialFolders,
  defaultView = "grid",
  initialQuery = "",
  openUploadOnLoad = false,
}: {
  initialFiles: VaultFile[];
  initialFolders: Folder[];
  defaultView?: "grid" | "list";
  initialQuery?: string;
  openUploadOnLoad?: boolean;
}) {
  const router = useRouter();
  const [files, setFiles] = React.useState<VaultFile[]>(initialFiles);
  const [folders, setFolders] = React.useState<Folder[]>(initialFolders);
  const [viewMode, setViewMode] = React.useState<"grid" | "list">(defaultView);
  const [selectedFolderId, setSelectedFolderId] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [sortBy, setSortBy] = React.useState<"newest" | "oldest" | "name" | "size">("newest");
  const [searchInput, setSearchInput] = React.useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = React.useState(initialQuery);
  const [page, setPage] = React.useState(1);

  // Dialog states
  const [uploadOpen, setUploadOpen] = React.useState(openUploadOnLoad);
  const [uploading, setUploading] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const [uploadFolderId, setUploadFolderId] = React.useState<string>("none");
  const [uploadDescription, setUploadDescription] = React.useState("");
  const [selectedUploadFile, setSelectedUploadFile] = React.useState<File | null>(null);

  const [folderDialogOpen, setFolderDialogOpen] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [newFolderColor, setNewFolderColor] = React.useState(FOLDER_COLORS[0]);

  const [renameTarget, setRenameTarget] = React.useState<VaultFile | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [renameDescription, setRenameDescription] = React.useState("");
  const [renameFolderId, setRenameFolderId] = React.useState<string>("none");

  const [deleteTarget, setDeleteTarget] = React.useState<VaultFile | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = React.useState<Folder | null>(null);

  const [previewTarget, setPreviewTarget] = React.useState<VaultFile | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewText, setPreviewText] = React.useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);

  const [pending, startTransition] = React.useTransition();

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Filter & sort files
  const filteredFiles = React.useMemo(() => {
    let result = [...files];

    if (selectedFolderId === "starred") {
      result = result.filter((f) => f.is_starred);
    } else if (selectedFolderId === "unfiled") {
      result = result.filter((f) => f.folder_id === null);
    } else if (selectedFolderId !== "all") {
      result = result.filter((f) => f.folder_id === selectedFolderId);
    }

    if (categoryFilter !== "all") {
      result = result.filter((f) => f.category === categoryFilter);
    }

    if (debouncedQuery) {
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(debouncedQuery) ||
          f.extension.toLowerCase().includes(debouncedQuery) ||
          f.description.toLowerCase().includes(debouncedQuery)
      );
    }

    result.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "name":
          return a.name.localeCompare(b.name);
        case "size":
          return b.size_bytes - a.size_bytes;
        case "newest":
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

    return result;
  }, [files, selectedFolderId, categoryFilter, debouncedQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredFiles.length / DEFAULT_PAGE_SIZE));
  const pagedFiles = filteredFiles.slice(
    (page - 1) * DEFAULT_PAGE_SIZE,
    page * DEFAULT_PAGE_SIZE
  );

  const folderMap = React.useMemo(() => {
    const map = new Map<string, Folder>();
    folders.forEach((f) => map.set(f.id, f));
    return map;
  }, [folders]);

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUploadFile) {
      toast.error("Choose a file to upload.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedUploadFile);
      formData.append("folderId", uploadFolderId === "none" ? "" : uploadFolderId);
      formData.append("description", uploadDescription.trim());

      const response = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error ?? "Upload failed.");
        return;
      }

      if (payload.file) {
        setFiles((prev) => [payload.file as VaultFile, ...prev]);
      }
      setUploadOpen(false);
      setSelectedUploadFile(null);
      setUploadDescription("");
      setUploadFolderId("none");
      toast.success("File uploaded securely to your vault.");
      router.refresh();
    } catch {
      toast.error("Network error while uploading file.");
    } finally {
      setUploading(false);
    }
  }

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    startTransition(async () => {
      const res = await createFolderAction({ name, color: newFolderColor });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to create folder.");
        return;
      }
      setFolders((prev) => [...prev, res.data!].sort((a, b) => a.name.localeCompare(b.name)));
      setNewFolderName("");
      setFolderDialogOpen(false);
      toast.success(`Folder "${res.data.name}" created.`);
    });
  }

  function handleDeleteFolderConfirm() {
    if (!deleteFolderTarget) return;
    const target = deleteFolderTarget;
    startTransition(async () => {
      const res = await deleteFolderAction(target.id);
      if (!res.success) {
        toast.error(res.error ?? "Unable to delete folder.");
        return;
      }
      setFolders((prev) => prev.filter((f) => f.id !== target.id));
      setFiles((prev) =>
        prev.map((file) => (file.folder_id === target.id ? { ...file, folder_id: null } : file))
      );
      if (selectedFolderId === target.id) setSelectedFolderId("all");
      setDeleteFolderTarget(null);
      toast.success("Folder deleted. Files were kept unfiled.");
    });
  }

  function handleToggleStar(file: VaultFile) {
    const next = !file.is_starred;
    setFiles((prev) => prev.map((item) => (item.id === file.id ? { ...item, is_starred: next } : item)));
    startTransition(async () => {
      const res = await toggleFileStarAction(file.id, next);
      if (!res.success) {
        setFiles((prev) =>
          prev.map((item) => (item.id === file.id ? { ...item, is_starred: file.is_starred } : item))
        );
        toast.error(res.error ?? "Unable to update star status.");
      }
    });
  }

  function openRenameDialog(file: VaultFile) {
    setRenameTarget(file);
    setRenameValue(file.name);
    setRenameDescription(file.description);
    setRenameFolderId(file.folder_id ?? "none");
  }

  function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renameTarget) return;
    startTransition(async () => {
      const res = await updateFileAction({
        id: renameTarget.id,
        name: renameValue.trim(),
        description: renameDescription.trim(),
        folderId: renameFolderId === "none" ? null : renameFolderId,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to update file.");
        return;
      }
      setFiles((prev) => prev.map((f) => (f.id === res.data!.id ? res.data! : f)));
      setRenameTarget(null);
      toast.success("File details updated.");
    });
  }

  async function handleDownload(file: VaultFile) {
    try {
      const res = await fetch(`/api/files/${file.id}/signed-url?download=1`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Could not generate download URL.");
        return;
      }
      const a = document.createElement("a");
      a.href = data.url;
      a.download = file.name;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success(`Downloading ${file.name}`);
    } catch {
      toast.error("Download failed.");
    }
  }

  async function handlePreview(file: VaultFile) {
    setPreviewTarget(file);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/files/${file.id}/signed-url`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Could not open preview.");
        setPreviewLoading(false);
        return;
      }
      setPreviewUrl(data.url);
      if (PREVIEWABLE_TEXT_EXTENSIONS.has(file.extension)) {
        const textRes = await fetch(data.url);
        const text = await textRes.text();
        setPreviewText(text.slice(0, 50_000));
      }
    } catch {
      toast.error("Unable to load file preview.");
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteFileAction(target.id);
      if (!res.success) {
        toast.error(res.error ?? "Unable to delete file.");
        return;
      }
      setFiles((prev) => prev.filter((f) => f.id !== target.id));
      setDeleteTarget(null);
      toast.success("File permanently removed.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Vault
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your private files and folders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setFolderDialogOpen(true)} className="hover:border-primary/50 transition-all hover:scale-[1.03]">
            <FolderPlus className="h-3.5 w-3.5" />
            New Folder
          </Button>
          <Button size="sm" onClick={() => setUploadOpen(true)} className="tv-btn-shine">
            <Upload className="h-3.5 w-3.5" />
            Upload
          </Button>
        </div>
      </div>

      {/* Folder pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: `All Files (${files.length})` },
          { id: "starred", label: `Starred (${files.filter((f) => f.is_starred).length})` },
          { id: "unfiled", label: `Unfiled (${files.filter((f) => !f.folder_id).length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedFolderId(item.id);
              setPage(1);
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              selectedFolderId === item.id
                ? "border-primary/40 bg-primary/14 text-primary"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}

        {folders.map((folder) => {
          const count = files.filter((f) => f.folder_id === folder.id).length;
          return (
            <div key={folder.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => {
                  setSelectedFolderId(folder.id);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  selectedFolderId === folder.id
                    ? "border-primary/40 bg-primary/14 text-primary"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                <FolderIcon className="h-3 w-3" style={{ color: folder.color }} />
                <span>{folder.name}</span>
                <span className="opacity-70">({count})</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteFolderTarget(folder)}
                className="ml-0.5 rounded-full p-1 text-muted-foreground hover:text-danger transition-colors cursor-pointer"
                aria-label={`Delete folder ${folder.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by name, extension, or note..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9 h-9"
            aria-label="Filter files"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={categoryFilter}
            onValueChange={(v) => {
              setCategoryFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="document">Documents</SelectItem>
              <SelectItem value="presentation">Presentations</SelectItem>
              <SelectItem value="image">Images</SelectItem>
              <SelectItem value="spreadsheet">Spreadsheets</SelectItem>
              <SelectItem value="archive">Archives</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
            <SelectTrigger className="h-9 w-[135px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="name">Name (A–Z)</SelectItem>
              <SelectItem value="size">Largest first</SelectItem>
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-[10px] border border-border bg-secondary-bg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-[8px] p-1.5 transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-surface-elevated text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-[8px] p-1.5 transition-colors cursor-pointer",
                viewMode === "list"
                  ? "bg-surface-elevated text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {pagedFiles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-border bg-surface/50 py-16 px-4 text-center">
          <Upload className="h-10 w-10 text-muted-foreground" />
          <h2 className="mt-4 text-base font-semibold text-foreground">No matching files</h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {files.length === 0
              ? "Upload documents, presentations, spreadsheets, or images to store them securely."
              : "Try adjusting your search query, category filter, or selected folder."}
          </p>
          <Button size="sm" className="mt-5" onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pagedFiles.map((file) => {
            const folder = file.folder_id ? folderMap.get(file.folder_id) : null;
            return (
              <div
                key={file.id}
                className="group tv-card flex flex-col rounded-[16px] border border-border bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border bg-surface-elevated">
                    <FileIcon category={file.category} />
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleStar(file)}
                      className="rounded-[8px] p-1.5 text-muted-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
                      aria-label={file.is_starred ? "Unstar file" : "Star file"}
                    >
                      <Star
                        className={cn(
                          "h-4 w-4",
                          file.is_starred && "fill-warning text-warning"
                        )}
                      />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="rounded-[8px] p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
                          aria-label={`Actions for ${file.name}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handlePreview(file)}>
                          <Eye className="h-4 w-4" />
                          Preview
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDownload(file)}>
                          <Download className="h-4 w-4" />
                          Download
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openRenameDialog(file)}>
                          <Pencil className="h-4 w-4" />
                          Edit / Move
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeleteTarget(file)}
                          className="text-danger focus:text-danger focus:bg-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <div className="mt-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handlePreview(file)}
                    className="block w-full truncate text-left text-sm font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
                    title={file.name}
                  >
                    {file.name}
                  </button>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatBytes(file.size_bytes)} · {file.extension.toUpperCase()} ·{" "}
                    {formatShortDate(file.created_at)}
                  </p>
                  {folder && (
                    <div className="mt-2">
                      <Badge variant="muted" className="text-[11px]">
                        <FolderIcon className="h-2.5 w-2.5" style={{ color: folder.color }} />
                        {folder.name}
                      </Badge>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-1 h-8 text-xs"
                    onClick={() => handlePreview(file)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    className="flex-1 h-8 text-xs"
                    onClick={() => handleDownload(file)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[16px] border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary-bg text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Folder</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Size</th>
                <th className="px-4 py-3 font-medium hidden lg:table-cell">Uploaded</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {pagedFiles.map((file) => {
                const folder = file.folder_id ? folderMap.get(file.folder_id) : null;
                return (
                  <tr key={file.id} className="hover:bg-surface-elevated/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileIcon category={file.category} className="h-4 w-4 shrink-0" />
                        <button
                          type="button"
                          onClick={() => handlePreview(file)}
                          className="truncate max-w-[240px] sm:max-w-sm font-medium text-foreground hover:text-primary cursor-pointer"
                        >
                          {file.name}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-muted-foreground">
                      {folder ? folder.name : "Unfiled"}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-xs text-muted-foreground">
                      {formatBytes(file.size_bytes)}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-muted-foreground">
                      {formatShortDate(file.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleToggleStar(file)}
                          aria-label={file.is_starred ? "Unstar" : "Star"}
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              file.is_starred && "fill-warning text-warning"
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handlePreview(file)}
                          aria-label="Preview"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleDownload(file)}
                          aria-label="Download"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openRenameDialog(file)}
                          aria-label="Edit file"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-danger hover:text-danger hover:bg-danger/10"
                          onClick={() => setDeleteTarget(file)}
                          aria-label="Delete file"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            Showing {(page - 1) * DEFAULT_PAGE_SIZE + 1}–
            {Math.min(page * DEFAULT_PAGE_SIZE, filteredFiles.length)} of {filteredFiles.length}{" "}
            files
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <span className="font-mono">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload to Vault</DialogTitle>
            <DialogDescription>
              Max {DEFAULT_MAX_UPLOAD_MB} MB per file.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setSelectedUploadFile(dropped);
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-[14px] border-2 border-dashed p-6 text-center transition-colors",
                dragActive
                  ? "border-primary bg-primary/10"
                  : "border-border bg-secondary-bg/60 hover:border-primary/40"
              )}
            >
              <Upload className="h-7 w-7 text-primary" />
              {selectedUploadFile ? (
                <div className="mt-2">
                  <p className="text-sm font-medium text-foreground truncate max-w-xs">
                    {selectedUploadFile.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(selectedUploadFile.size)}
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm font-medium text-foreground">
                    Drag &amp; drop a file here, or click to browse
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    PDF, PPT/PPTX, DOC/DOCX, XLS/XLSX, CSV, MD, TXT, PNG, JPG, WebP, GIF, ZIP
                  </p>
                </>
              )}
              <Input
                type="file"
                accept={ACCEPT_FILES_ATTR}
                onChange={(e) => setSelectedUploadFile(e.target.files?.[0] ?? null)}
                className="mt-3 max-w-xs cursor-pointer"
                aria-label="Choose file to upload"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload-folder">Folder (optional)</Label>
              <Select value={uploadFolderId} onValueChange={setUploadFolderId}>
                <SelectTrigger id="upload-folder">
                  <SelectValue placeholder="Unfiled" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unfiled (root)</SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload-desc">Note / description (optional)</Label>
              <Textarea
                id="upload-desc"
                placeholder="Add helpful context for searching later..."
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                maxLength={500}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
                disabled={uploading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={uploading || !selectedUploadFile}>
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                {uploading ? "Verifying & Uploading..." : "Upload Securely"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Folder</DialogTitle>
            <DialogDescription>Group related files and decks cleanly.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFolder} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="folder-name">Folder name</Label>
              <Input
                id="folder-name"
                placeholder="e.g. Client Pitch Decks"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                maxLength={80}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Accent color</Label>
              <div className="flex items-center gap-2">
                {FOLDER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewFolderColor(hex)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                      newFolderColor === hex ? "scale-110 border-foreground" : "border-transparent"
                    )}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFolderDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || !newFolderName.trim()}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Folder
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename / Move File Dialog */}
      <Dialog open={!!renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit File Details</DialogTitle>
            <DialogDescription>Rename, move between folders, or update description.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rename-file-name">Display name</Label>
              <Input
                id="rename-file-name"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={200}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rename-file-folder">Folder</Label>
              <Select value={renameFolderId} onValueChange={setRenameFolderId}>
                <SelectTrigger id="rename-file-folder">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unfiled</SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rename-file-desc">Description</Label>
              <Textarea
                id="rename-file-desc"
                value={renameDescription}
                onChange={(e) => setRenameDescription(e.target.value)}
                maxLength={500}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || !renameValue.trim()}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewTarget} onOpenChange={(open) => !open && setPreviewTarget(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate">{previewTarget?.name}</DialogTitle>
            <DialogDescription>
              {previewTarget
                ? `${formatBytes(previewTarget.size_bytes)} · ${previewTarget.extension.toUpperCase()} · Private 5-minute signed link`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-[300px] max-h-[65vh] overflow-auto rounded-[14px] border border-border bg-secondary-bg flex items-center justify-center p-2">
            {previewLoading ? (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs">Generating signed access link...</span>
              </div>
            ) : previewTarget && previewUrl ? (
              PREVIEWABLE_IMAGE_EXTENSIONS.has(previewTarget.extension) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={previewTarget.name}
                  className="max-h-[60vh] w-auto rounded-[10px] object-contain"
                />
              ) : previewTarget.extension === "pdf" ? (
                <iframe
                  src={previewUrl}
                  title={previewTarget.name}
                  className="h-[60vh] w-full rounded-[10px] border-0 bg-white"
                />
              ) : PREVIEWABLE_TEXT_EXTENSIONS.has(previewTarget.extension) ? (
                <pre className="w-full h-[55vh] overflow-auto rounded-[10px] p-4 font-mono text-xs text-foreground whitespace-pre-wrap break-words">
                  {previewText ?? "Empty text file."}
                </pre>
              ) : (
                <div className="p-8 text-center space-y-3">
                  <FileIcon category={previewTarget.category} className="h-10 w-10 mx-auto" />
                  <p className="text-sm font-medium text-foreground">
                    Inline preview isn&apos;t supported for .{previewTarget.extension} files.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Download the file securely to open it in your desktop application.
                  </p>
                  <Button size="sm" onClick={() => handleDownload(previewTarget)}>
                    <Download className="h-3.5 w-3.5" />
                    Download File
                  </Button>
                </div>
              )
            ) : (
              <p className="text-xs text-muted-foreground">Unable to load preview.</p>
            )}
          </div>
          <DialogFooter>
            {previewTarget && (
              <Button variant="soft" onClick={() => handleDownload(previewTarget)}>
                <Download className="h-4 w-4" />
                Download
              </Button>
            )}
            <Button variant="outline" onClick={() => setPreviewTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete File Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete file permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{deleteTarget?.name}&rdquo; will be removed from private storage and cannot
              be recovered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={pending}>
              {pending ? "Deleting..." : "Delete File"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Folder Confirmation */}
      <AlertDialog
        open={!!deleteFolderTarget}
        onOpenChange={(open) => !open && setDeleteFolderTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete folder &ldquo;{deleteFolderTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Files inside this folder will NOT be deleted — they will simply move to Unfiled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFolderConfirm} disabled={pending}>
              Delete Folder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
