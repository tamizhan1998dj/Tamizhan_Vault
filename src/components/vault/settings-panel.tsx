"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Activity,
  Download,
  KeyRound,
  Loader2,
  Monitor,
  Moon,
  Palette,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import {
  changePasswordAction,
  deleteAccountAction,
  updatePreferencesAction,
  updateProfileAction,
} from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";
import type { ActivityLog, FileViewMode, ThemePreference } from "@/types/database";

export function SettingsPanel({
  profile,
  preferences,
  activityLogs,
  storageUsedBytes,
}: {
  profile: {
    id: string;
    email: string;
    fullName: string;
    storageQuotaBytes: number;
    createdAt: string;
  };
  preferences: {
    theme: ThemePreference;
    defaultFileView: FileViewMode;
    presenterTimerMinutes: number;
    showStorageWidget: boolean;
  };
  activityLogs: ActivityLog[];
  storageUsedBytes: number;
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [fullName, setFullName] = React.useState(profile.fullName);
  const [selectedTheme, setSelectedTheme] = React.useState<ThemePreference>(preferences.theme);
  const [defaultFileView, setDefaultFileView] = React.useState<FileViewMode>(
    preferences.defaultFileView
  );
  const [presenterTimer, setPresenterTimer] = React.useState(
    String(preferences.presenterTimerMinutes)
  );
  const [showStorageWidget, setShowStorageWidget] = React.useState(preferences.showStorageWidget);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [deleteConfirm, setDeleteConfirm] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateProfileAction({ fullName });
      if (!res.success) {
        toast.error(res.error ?? "Unable to save profile.");
        return;
      }
      toast.success("Profile updated.");
      router.refresh();
    });
  }

  function handleSavePreferences(overrides?: { theme?: ThemePreference }) {
    const themeToSave = overrides?.theme ?? selectedTheme;
    startTransition(async () => {
      const res = await updatePreferencesAction({
        theme: themeToSave,
        defaultFileView,
        presenterTimerMinutes: Number(presenterTimer) || 15,
        showStorageWidget,
      });
      if (!res.success) {
        toast.error(res.error ?? "Unable to save preferences.");
        return;
      }
      setTheme(themeToSave);
      toast.success("Preferences saved.");
      router.refresh();
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await changePasswordAction({ password: newPassword, confirmPassword });
      if (!res.success) {
        toast.error(res.error ?? "Unable to change password.");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated.");
    });
  }

  function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await deleteAccountAction({ confirmation: deleteConfirm });
      if (!res.success) {
        toast.error(res.error ?? "Confirmation failed.");
        return;
      }
      toast.success(
        res.data?.deletedAuthUser
          ? "Your account and vault data have been permanently deleted."
          : "Your vault data has been wiped and you have been signed out."
      );
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your account and theme.
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="w-full sm:w-auto flex-wrap h-auto">
          <TabsTrigger value="profile">
            <User className="h-3.5 w-3.5" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette className="h-3.5 w-3.5" />
            Preferences
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck className="h-3.5 w-3.5" />
            Security
          </TabsTrigger>
          <TabsTrigger value="danger">
            <ShieldAlert className="h-3.5 w-3.5" />
            Account
          </TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>
                Your display name shown inside the workspace header and activity log.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-name">Full name</Label>
                  <Input
                    id="settings-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-email">Email address</Label>
                  <Input id="settings-email" value={profile.email} disabled />
                  <p className="text-[11px] text-muted-foreground">
                    Verified through Supabase Auth.
                  </p>
                </div>
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Vault Quota &amp; Export</CardTitle>
              <CardDescription>
                Currently using {formatBytes(storageUsedBytes)} of{" "}
                {formatBytes(profile.storageQuotaBytes)}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <a href="/api/export">
                  <Download className="h-3.5 w-3.5" />
                  Export Metadata (JSON)
                </a>
              </Button>
              <Badge variant="muted">Account ID: {profile.id.slice(0, 8)}…</Badge>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences */}
        <TabsContent value="appearance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Theme &amp; Workspace Preferences</CardTitle>
              <CardDescription>
                Choose your preferred theme and default workspace behavior.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 max-w-lg">
              <div className="space-y-2">
                <Label>Color theme</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: "dark", label: "Dark", icon: Moon },
                      { value: "light", label: "Light", icon: Sun },
                      { value: "system", label: "System", icon: Monitor },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setSelectedTheme(opt.value);
                          setTheme(opt.value);
                        }}
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-[12px] border p-3 text-xs font-medium transition-colors cursor-pointer",
                          selectedTheme === opt.value
                            ? "border-primary bg-primary/14 text-primary"
                            : "border-border bg-secondary-bg text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pref-view">Default file view</Label>
                <Select
                  value={defaultFileView}
                  onValueChange={(v) => setDefaultFileView(v as FileViewMode)}
                >
                  <SelectTrigger id="pref-view">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="grid">Card grid</SelectItem>
                    <SelectItem value="list">Compact table list</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pref-timer">Default presenter timer (minutes)</Label>
                <Input
                  id="pref-timer"
                  type="number"
                  min={1}
                  max={240}
                  value={presenterTimer}
                  onChange={(e) => setPresenterTimer(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between rounded-[12px] border border-border bg-secondary-bg/60 p-3.5">
                <div>
                  <p className="text-sm font-medium text-foreground">Sidebar storage meter</p>
                  <p className="text-xs text-muted-foreground">
                    Display quota usage inside the navigation sidebar.
                  </p>
                </div>
                <Switch
                  checked={showStorageWidget}
                  onCheckedChange={setShowStorageWidget}
                  aria-label="Toggle sidebar storage meter"
                />
              </div>

              <Button onClick={() => handleSavePreferences()} disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                Change Password
              </CardTitle>
              <CardDescription>
                Use a unique password with 8+ characters, uppercase, lowercase, and a number.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label htmlFor="pw-new">New password</Label>
                  <Input
                    id="pw-new"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pw-confirm">Confirm new password</Label>
                  <Input
                    id="pw-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={pending}>
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Security &amp; Activity Log
              </CardTitle>
              <CardDescription>
                Recent events tied strictly to your account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activityLogs.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4">No activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {activityLogs.map((log) => (
                    <li key={log.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium capitalize text-foreground">
                          {log.action.replaceAll("_", " ")}
                        </span>
                        {log.resource_name && (
                          <span className="text-muted-foreground"> · {log.resource_name}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="muted" className="hidden sm:inline-flex text-[10px]">
                          {log.resource_type}
                        </Badge>
                        <span className="text-muted-foreground">
                          {formatRelativeTime(log.created_at)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone */}
        <TabsContent value="danger">
          <Card className="border-danger/40">
            <CardHeader>
              <CardTitle className="text-danger">Delete Vault &amp; Account</CardTitle>
              <CardDescription>
                Permanently removes all stored files, folders, presentations, tasks, preferences,
                and logs. This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDeleteAccount} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label htmlFor="delete-confirm">
                    Type <code className="font-mono text-danger">DELETE MY VAULT</code> to confirm
                  </Label>
                  <Input
                    id="delete-confirm"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="DELETE MY VAULT"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="danger"
                  disabled={pending || deleteConfirm !== "DELETE MY VAULT"}
                >
                  <Trash2 className="h-4 w-4" />
                  {pending ? "Deleting..." : "Permanently Delete Account"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
