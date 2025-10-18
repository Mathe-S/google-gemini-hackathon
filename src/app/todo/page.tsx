"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragOverEvent,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";

type TodoStatus = "todo" | "inprogress" | "done";

interface Todo {
  id: number;
  title: string;
  status: string;
  assignee: string | null;
  order: number;
  createdAt: Date;
  updatedAt: Date | null;
  tags: string[];
}

function extractTags(title: string): string[] {
  const tags = new Set<string>();
  const bracket = title.match(/\[[^\]]+\]/g) ?? [];
  bracket.forEach((b) => b.replace(/\[|\]/g, "").split(/[,\s]+/).forEach((t) => t && tags.add(t.trim())));
  const hash = title.match(/#([A-Za-z0-9_-]+)/g) ?? [];
  hash.forEach((h) => tags.add(h.replace(/^#/, "")));
  return Array.from(tags);
}

// TodoCard Component
function TodoCard({ todo, isDragging }: { todo: Todo; isDragging?: boolean }) {
  const utils = api.useUtils();
  const deleteTodo = api.todo.delete.useMutation({
    onSuccess: () => {
      void utils.todo.getAll.invalidate();
      toast.success("Todo deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete todo");
    },
  });

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: todo.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSortableDragging ? 0.5 : 1,
  };

  // Status-based styling
  const getStatusStyles = () => {
    switch (todo.status) {
      case "inprogress":
        return "border-blue-500 bg-blue-50";
      case "done":
        return "border-green-500 bg-green-50";
      default:
        return "bg-card";
    }
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`group mb-2 cursor-grab border p-4 shadow-sm transition-all hover:shadow-md active:cursor-grabbing ${getStatusStyles()} ${
        isDragging ? "opacity-50" : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p
            className={`text-sm ${
              todo.status === "done" ? "text-muted-foreground line-through" : ""
            }`}
          >
            {todo.title}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {(todo.tags ?? []).map((tag) => (
              <span
                key={tag}
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                  tag.toLowerCase() === "mrf"
                    ? "bg-red-100 text-red-700"
                    : tag.toLowerCase() === "risk"
                    ? "bg-orange-100 text-orange-700"
                    : tag.toLowerCase() === "blocked"
                    ? "bg-gray-200 text-gray-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
          {todo.assignee && (
            <div className="mt-1 flex items-center gap-1">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="text-muted-foreground h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              <span className="text-muted-foreground text-xs">
                {todo.assignee}
              </span>
            </div>
          )}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            deleteTodo.mutate({ id: todo.id });
          }}
          className="hover:text-destructive ml-2 opacity-0 transition-opacity group-hover:opacity-100"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </Card>
  );
}

// Droppable Column Component
function DroppableColumn({
  id,
  title,
  status,
  todos,
  activeTodo,
  isOver,
  selectedTags,
}: {
  id: string;
  title: string;
  status: TodoStatus;
  todos: Todo[];
  activeTodo: Todo | null;
  isOver: boolean;
  selectedTags: string[];
}) {
  const { setNodeRef } = useDroppable({ id });
  const columnTodos = todos
    .filter((todo) => todo.status === status)
    .filter((todo) => {
      if (!selectedTags.length) return true;
      const tags = (todo.tags ?? []).map((t) => t.toLowerCase());
      return selectedTags.every((t) => tags.includes(t.toLowerCase()));
    });
  const todoIds = columnTodos.map((todo) => todo.id);

  const getColumnColor = () => {
    switch (status) {
      case "todo":
        return "border-blue-200 bg-blue-50/50";
      case "inprogress":
        return "border-yellow-200 bg-yellow-50/50";
      case "done":
        return "border-green-200 bg-green-50/50";
      default:
        return "border-gray-200 bg-gray-50";
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <Card className={`mb-4 border-2 p-4 ${getColumnColor()}`}>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-muted-foreground text-sm">
          {columnTodos.length} items
        </p>
      </Card>
      <div
        ref={setNodeRef}
        className={`min-h-[400px] flex-1 rounded-lg border-2 border-dashed p-4 transition-colors ${
          isOver ? "border-primary bg-primary/5" : "border-muted bg-muted/20"
        }`}
      >
        <SortableContext items={todoIds} strategy={verticalListSortingStrategy}>
          {columnTodos.map((todo) => (
            <TodoCard
              key={todo.id}
              todo={todo}
              isDragging={activeTodo?.id === todo.id}
            />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}

// Main TodoBoard Component
export default function TodoBoard() {
  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [newTodoAssignee, setNewTodoAssignee] = useState("");
  const [activeTodo, setActiveTodo] = useState<Todo | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTodoTags, setNewTodoTags] = useState("");

  const utils = api.useUtils();
  const { data: todos = [], isLoading } = api.todo.getAll.useQuery();

  const createTodo = api.todo.create.useMutation({
    onMutate: async (newTodo) => {
      // Cancel outgoing refetches
      await utils.todo.getAll.cancel();

      // Snapshot the previous value
      const previousTodos = utils.todo.getAll.getData();

      // Generate a temporary negative ID to avoid conflicts with real IDs
      const tempId = -Date.now();

      // Optimistically update
      const parsedTags = (newTodoTags || "")
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      utils.todo.getAll.setData(undefined, (old = []) => [
        ...old,
        {
          id: tempId,
          title: newTodo.title,
          assignee: newTodo.assignee ?? null,
          status: "todo",
          order: old.length,
          createdAt: new Date(),
          updatedAt: null,
          tags: parsedTags,
        } as Todo,
      ]);

      return { previousTodos };
    },
    onSuccess: () => {
      void utils.todo.getAll.invalidate();
      setNewTodoTitle("");
      setNewTodoAssignee("");
      setNewTodoTags("");
      toast.success("Todo created successfully");
    },
    onError: (err, newTodo, context) => {
      // Rollback on error
      utils.todo.getAll.setData(undefined, context?.previousTodos);
      toast.error("Failed to create todo");
    },
  });

  const updateTodoStatus = api.todo.updateStatus.useMutation({
    onMutate: async (updatedTodo) => {
      // Cancel outgoing refetches
      await utils.todo.getAll.cancel();

      // Snapshot the previous value
      const previousTodos = utils.todo.getAll.getData();

      // Optimistically update
      utils.todo.getAll.setData(undefined, (old = []) =>
        old.map((todo) =>
          todo.id === updatedTodo.id
            ? { ...todo, status: updatedTodo.status, order: updatedTodo.order }
            : todo,
        ),
      );

      return { previousTodos };
    },
    onSuccess: () => {
      void utils.todo.getAll.invalidate();
      toast.success("Todo moved successfully");
    },
    onError: (err, updatedTodo, context) => {
      // Rollback on error
      utils.todo.getAll.setData(undefined, context?.previousTodos);
      toast.error("Failed to move todo");
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const todo = todos.find((t) => t.id === event.active.id);
    if (todo) {
      setActiveTodo(todo);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    if (over) {
      // Check if we're over a column
      const columnId = over.id.toString();
      if (["todo", "inprogress", "done"].includes(columnId)) {
        setOverColumn(columnId);
      } else {
        // We're over a todo card, find which column it belongs to
        const overTodo = todos.find((t) => t.id === over.id);
        if (overTodo) {
          setOverColumn(overTodo.status);
        }
      }
    } else {
      setOverColumn(null);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTodo(null);
    setOverColumn(null);

    if (!over) return;

    const activeTodo = todos.find((t) => t.id === active.id);
    if (!activeTodo) return;

    // Don't allow dragging todos that are still being created (negative IDs)
    if (activeTodo.id < 0) {
      toast.error("Please wait for the todo to be created");
      return;
    }

    // Determine the new status
    let newStatus: TodoStatus = activeTodo.status as TodoStatus;
    const overId = over.id.toString();

    // Check if dropped directly on a column
    if (["todo", "inprogress", "done"].includes(overId)) {
      newStatus = overId as TodoStatus;
    } else {
      // Dropped on a todo card, get its status
      const overTodo = todos.find((t) => t.id === over.id);
      if (overTodo) {
        newStatus = overTodo.status as TodoStatus;
      }
    }

    // Calculate new order
    const targetColumnTodos = todos.filter((t) => t.status === newStatus);
    const overIndex = targetColumnTodos.findIndex((t) => t.id === over.id);

    let newOrder = 0;
    if (overIndex >= 0) {
      newOrder = targetColumnTodos[overIndex]?.order ?? 0;
    } else {
      // Dropped on empty column
      newOrder = targetColumnTodos.length;
    }

    // Only update if status or order changed
    if (
      activeTodo.status !== newStatus ||
      (activeTodo.status === newStatus && active.id !== over.id)
    ) {
      updateTodoStatus.mutate({
        id: activeTodo.id,
        status: newStatus,
        order: newOrder,
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTodoTitle.trim()) {
      const parsedTags = (newTodoTags || "")
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      createTodo.mutate({
        title: newTodoTitle,
        assignee: newTodoAssignee.trim() || undefined,
        tags: parsedTags,
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="from-background to-muted/20 min-h-screen bg-gradient-to-br p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <h1 className="mb-2 text-4xl font-bold">Todo Board</h1>
          <p className="text-muted-foreground">
            Create and manage your todos with drag and drop
          </p>
        </div>

        {/* Dynamic Tag Filter Menu */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {Array.from(
            new Set(
              todos.flatMap((t) => (t.tags ?? []).map((tg) => tg.trim()).filter(Boolean)),
            ),
          )
            .sort((a, b) => a.localeCompare(b))
            .map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() =>
                    setSelectedTags((prev) =>
                      prev.includes(tag)
                        ? prev.filter((t) => t !== tag)
                        : [...prev, tag],
                    )
                  }
                  className={`rounded-full border px-3 py-1 text-xs ${
                    active
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-gray-300 bg-white text-gray-700"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          {selectedTags.length > 0 && (
            <button
              onClick={() => setSelectedTags([])}
              className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700"
            >
              Clear
            </button>
          )}
        </div>

        {/* Create Todo Form */}
        <form onSubmit={handleSubmit} className="mb-8">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="text"
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              placeholder="Enter a new todo..."
              className="flex-1"
            />
            <Input
              type="text"
              value={newTodoAssignee}
              onChange={(e) => setNewTodoAssignee(e.target.value)}
              placeholder="Assignee (optional)"
              className="sm:w-48"
            />
            <Input
              type="text"
              value={newTodoTags}
              onChange={(e) => setNewTodoTags(e.target.value)}
              placeholder="tags (comma-separated, e.g. MRF, RTC)"
              className="sm:w-64"
            />
            <Button
              type="submit"
              disabled={!newTodoTitle.trim() || createTodo.isPending}
              className="sm:w-auto"
            >
              {createTodo.isPending ? "Adding..." : "Add Todo"}
            </Button>
          </div>
        </form>

        {/* Todo Columns */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <DroppableColumn
              id="todo"
              title="To Do"
              status="todo"
              todos={todos}
              activeTodo={activeTodo}
              isOver={overColumn === "todo"}
              selectedTags={selectedTags}
            />
            <DroppableColumn
              id="inprogress"
              title="In Progress"
              status="inprogress"
              todos={todos}
              activeTodo={activeTodo}
              isOver={overColumn === "inprogress"}
              selectedTags={selectedTags}
            />
            <DroppableColumn
              id="done"
              title="Done"
              status="done"
              todos={todos}
              activeTodo={activeTodo}
              isOver={overColumn === "done"}
              selectedTags={selectedTags}
            />
          </div>
          <DragOverlay>
            {activeTodo ? (
              <Card className="bg-card cursor-grabbing border p-4 shadow-lg">
                <p className="text-sm">{activeTodo.title}</p>
              </Card>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
}
