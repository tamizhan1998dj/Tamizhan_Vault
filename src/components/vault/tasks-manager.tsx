"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  clearCompletedTasksAction,
  createTaskAction,
  deleteTaskAction,
  toggleTaskAction,
} from "@/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatShortDate } from "@/lib/utils";
import type { TaskPriority, VaultTask } from "@/types/database";

const DEFAULT_LISTS = ["Today", "Presentations", "Work", "Personal"];

export function TasksManager({ initialTasks }: { initialTasks: VaultTask[] }) {
  const [tasks, setTasks] = React.useState<VaultTask[]>(initialTasks);
  const [activeList, setActiveList] = React.useState<string>("All");
  const [customLists, setCustomLists] = React.useState<string[]>([]);
  const [newListName, setNewListName] = React.useState("");

  const [title, setTitle] = React.useState("");
  const [listName, setListName] = React.useState("Today");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = React.useState("");

  const [pending, startTransition] = React.useTransition();

  const allLists = React.useMemo(() => {
    const set = new Set<string>([...DEFAULT_LISTS, ...customLists]);
    tasks.forEach((t) => set.add(t.list_name));
    return Array.from(set);
  }, [tasks, customLists]);

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((t) => activeList === "All" || t.list_name === activeList);
  }, [tasks, activeList]);

  const completedCount = tasks.filter((t) => t.is_completed).length;

  function handleAddList(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newListName.trim().slice(0, 40);
    if (!cleaned) return;
    if (!allLists.includes(cleaned)) {
      setCustomLists((prev) => [...prev, cleaned]);
    }
    setListName(cleaned);
    setActiveList(cleaned);
    setNewListName("");
  }

  function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const dueAtIso = dueDate ? new Date(`${dueDate}T23:59:00`).toISOString() : null;
    startTransition(async () => {
      const res = await createTaskAction({
        title: trimmed,
        listName,
        priority,
        dueAt: dueAtIso,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to create task.");
        return;
      }
      setTasks((prev) => [res.data!, ...prev]);
      setTitle("");
      setDueDate("");
      toast.success("Task added.");
    });
  }

  function handleToggle(task: VaultTask) {
    const next = !task.is_completed;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, is_completed: next } : item))
    );
    startTransition(async () => {
      const res = await toggleTaskAction(task.id, next);
      if (!res.success) {
        setTasks((prev) =>
          prev.map((item) =>
            item.id === task.id ? { ...item, is_completed: task.is_completed } : item
          )
        );
        toast.error(res.error ?? "Unable to update task.");
      }
    });
  }

  function handleDelete(taskId: string) {
    startTransition(async () => {
      const res = await deleteTaskAction(taskId);
      if (!res.success) {
        toast.error(res.error ?? "Unable to delete task.");
        return;
      }
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    });
  }

  function handleClearCompleted() {
    startTransition(async () => {
      const res = await clearCompletedTasksAction();
      if (!res.success) {
        toast.error(res.error ?? "Unable to clear completed tasks.");
        return;
      }
      setTasks((prev) => prev.filter((t) => !t.is_completed));
      toast.success("Completed tasks cleared.");
    });
  }

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            To-Do Lists
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep tasks and reminders simple.
          </p>
        </div>
        {completedCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleClearCompleted} disabled={pending} className="hover:border-danger/50 hover:text-danger transition-all">
            <Trash2 className="h-3.5 w-3.5" />
            Clear Done ({completedCount})
          </Button>
        )}
      </div>

      {/* Create task bar */}
      <form
        onSubmit={handleCreateTask}
        className="grid gap-3 rounded-[16px] border border-border glass-panel p-4 md:grid-cols-12 md:items-end"
      >
        <div className="md:col-span-5 space-y-1.5">
          <Label htmlFor="task-title">New task or reminder</Label>
          <Input
            id="task-title"
            placeholder="e.g. Rehearse Q1 roadmap keynote slides"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
          />
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="task-list">List</Label>
          <Select value={listName} onValueChange={setListName}>
            <SelectTrigger id="task-list">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allLists.map((list) => (
                <SelectItem key={list} value={list}>
                  {list}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="task-priority">Priority</Label>
          <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
            <SelectTrigger id="task-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="task-due">Due date</Label>
          <Input
            id="task-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        <div className="md:col-span-1">
          <Button type="submit" className="w-full" disabled={pending || !title.trim()}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span className="md:hidden">Add Task</span>
          </Button>
        </div>
      </form>

      {/* List tabs + create custom list */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveList("All")}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeList === "All"
                ? "border-primary/40 bg-primary/14 text-primary"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            )}
          >
            All ({tasks.filter((t) => !t.is_completed).length})
          </button>
          {allLists.map((list) => {
            const count = tasks.filter((t) => t.list_name === list && !t.is_completed).length;
            return (
              <button
                key={list}
                type="button"
                onClick={() => setActiveList(list)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  activeList === list
                    ? "border-primary/40 bg-primary/14 text-primary"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                {list} ({count})
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddList} className="flex gap-2">
          <Input
            placeholder="New list..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            maxLength={40}
            className="h-8 w-36 text-xs"
          />
          <Button type="submit" variant="outline" size="sm" disabled={!newListName.trim()}>
            Add list
          </Button>
        </form>
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-border bg-surface/50 py-14 text-center px-4">
          <CheckCircle2 className="h-9 w-9 mx-auto text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">No tasks in this view</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add a task above to keep your preparation organized.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className={cn(
                "flex items-center gap-3 rounded-[14px] border border-border bg-surface px-4 py-3 transition-all duration-200 hover:border-primary/45 hover:translate-x-1",
                task.is_completed && "opacity-65"
              )}
            >
              <button
                type="button"
                onClick={() => handleToggle(task)}
                className="shrink-0 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                aria-label={task.is_completed ? "Mark task incomplete" : "Mark task complete"}
              >
                {task.is_completed ? (
                  <CheckCircle2 className="h-5 w-5 text-success" />
                ) : (
                  <Circle className="h-5 w-5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-sm font-medium text-foreground break-words",
                    task.is_completed && "line-through text-muted-foreground"
                  )}
                >
                  {task.title}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge variant="muted" className="text-[11px]">
                    {task.list_name}
                  </Badge>
                  <Badge
                    variant={
                      task.priority === "high"
                        ? "danger"
                        : task.priority === "medium"
                          ? "warning"
                          : "info"
                    }
                    className="text-[11px] capitalize"
                  >
                    {task.priority}
                  </Badge>
                  {task.due_at && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <CalendarClock className="h-3 w-3" />
                      {formatShortDate(task.due_at)}
                    </span>
                  )}
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-danger hover:bg-danger/10"
                onClick={() => handleDelete(task.id)}
                aria-label={`Delete task ${task.title}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
