"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Circle, Loader2, Plus } from "lucide-react";
import { createTaskAction, toggleTaskAction } from "@/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { VaultTask } from "@/types/database";

export function QuickTasksWidget({ initialTasks }: { initialTasks: VaultTask[] }) {
  const [tasks, setTasks] = React.useState<VaultTask[]>(initialTasks);
  const [title, setTitle] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const openCount = tasks.filter((t) => !t.is_completed).length;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    startTransition(async () => {
      const res = await createTaskAction({ title: trimmed, listName: "Today", priority: "medium" });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to add task.");
        return;
      }
      setTasks((prev) => [res.data!, ...prev].slice(0, 6));
      setTitle("");
    });
  }

  function handleToggle(task: VaultTask) {
    const nextState = !task.is_completed;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, is_completed: nextState } : item))
    );
    startTransition(async () => {
      const res = await toggleTaskAction(task.id, nextState);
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

  return (
    <Card className="h-full flex flex-col tv-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <CardTitle>To-Do Lists</CardTitle>
          <Badge variant="default">{openCount}</Badge>
        </div>
        <Link
          href="/tasks"
          className="group inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          All
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
        </Link>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            placeholder="Add a task..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            className="h-9 text-sm"
            disabled={pending}
            aria-label="New task title"
          />
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9 shrink-0 tv-btn-shine"
            disabled={pending || !title.trim()}
            aria-label="Add task"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </form>

        {tasks.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Nothing left to do.
          </p>
        ) : (
          <ul className="space-y-2 flex-1">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-2.5 rounded-[10px] border border-border/70 bg-secondary-bg/70 px-3 py-2.5 text-sm transition-all duration-200 hover:border-primary/40 hover:translate-x-1"
              >
                <button
                  type="button"
                  onClick={() => handleToggle(task)}
                  className="shrink-0 text-muted-foreground hover:text-primary transition-transform hover:scale-110 cursor-pointer"
                  aria-label={task.is_completed ? "Mark incomplete" : "Mark complete"}
                >
                  {task.is_completed ? (
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>
                <span
                  className={
                    task.is_completed
                      ? "flex-1 truncate text-xs text-muted-foreground line-through"
                      : "flex-1 truncate text-xs text-foreground"
                  }
                >
                  {task.title}
                </span>
                <span
                  className={
                    task.priority === "high"
                      ? "h-2 w-2 rounded-full bg-danger shrink-0"
                      : task.priority === "medium"
                        ? "h-2 w-2 rounded-full bg-warning shrink-0"
                        : "h-2 w-2 rounded-full bg-info shrink-0"
                  }
                  title={`${task.priority} priority`}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
