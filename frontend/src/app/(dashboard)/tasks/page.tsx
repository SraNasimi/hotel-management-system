"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Task {
  id: number;
  title: string;
  description: string;
  priority: string;
  status: string;
  due_date: string | null;
  completed_at: string | null;
  assigned_to: number | null;
  assigned_to_name?: string;
  created_by: number | null;
}

interface User {
  id: number;
  username: string;
  first_name?: string;
  last_name?: string;
  role?: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

type TaskTab = "ACTIVE" | "HISTORY";

function getList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) return data;

  if (
    data &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results;
  }

  return [];
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function formatDateTime(value: string | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getUserName(user: User) {
  const name = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
  return name || user.username;
}

function getPriorityStyle(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-red-100 text-red-800 ring-1 ring-inset ring-red-200";
    case "HIGH":
      return "bg-orange-100 text-orange-800 ring-1 ring-inset ring-orange-200";
    case "MEDIUM":
      return "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-200";
    case "LOW":
      return "bg-green-100 text-green-800 ring-1 ring-inset ring-green-200";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200";
  }
}

function getStatusStyle(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-green-100 text-green-700";
    case "IN_PROGRESS":
      return "bg-blue-100 text-blue-700";
    case "CANCELLED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-amber-100 text-amber-800";
  }
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

export default function TasksPage() {
  const { showGlobalError } = useGlobalError();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assignedTo, setAssignedTo] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [completingTaskId, setCompletingTaskId] = useState<number | null>(
    null
  );

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [activeTab, setActiveTab] = useState<TaskTab>("ACTIVE");

  // Search & Filter
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assignedToFilter, setAssignedToFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);const data = await apiFetch("/tasks/");
      setTasks(getList<Task>(data as Task[] | PaginatedResponse<Task>));
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to load tasks."));
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiFetch("/users/");
      setUsers(getList<User>(data as User[] | PaginatedResponse<User>));
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to load users."));
    }
  }, [showGlobalError]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setError("Please log in to access tasks.");
      setLoading(false);
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const role = payload.role ?? null;

      setCurrentUserRole(role);

      if (!["MANAGER", "RECEPTION"].includes(role ?? "")) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      void loadTasks();

      if (role === "MANAGER") {
        void loadUsers();
      }
    } catch {
      setError("Unable to verify your permissions. Please log in again.");
      setLoading(false);
    }
  }, [loadTasks, loadUsers]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setAssignedTo("");
    setDueDate("");
  };

  const closeAddModal = () => {
    if (creating) return;

    setShowAddModal(false);
    setError("");
    resetForm();
  };

  const handleCreateTask = async () => {
    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    try {
      setCreating(true);
      setError("");

      const newTask = await apiFetch("/tasks/", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description,
          priority,
          assigned_to: assignedTo ? Number(assignedTo) : null,
          due_date: dueDate || null,
        }),
      });

      setTasks((previous) => [newTask, ...previous]);
      setShowAddModal(false);
      resetForm();
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to create task."));
    } finally {
      setCreating(false);
    }
  };

  const handleCompleteTask = async (taskId: number) => {
    try {
      setCompletingTaskId(taskId);
      setError("");

      const updatedTask = await apiFetch(`/tasks/${taskId}/complete/`, {
        method: "POST",
      });

      setTasks((previous) =>
        previous.map((task) => (task.id === taskId ? updatedTask : task))
      );
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to complete task."));
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    try {
      setDeleting(true);

      await apiFetch(`/tasks/${taskId}/`, {
        method: "DELETE",
      });

      setTasks((previous) =>
        previous.filter((task) => task.id !== taskId)
      );

      setDeletingTask(null);
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to delete task."));
    } finally {
      setDeleting(false);
    }
  };

  const handleEditTask = async () => {
    if (!editingTask) return;

    if (!editTitle.trim()) {
      setError("Please enter a task title.");
      return;
    }

    try {
      setSavingEdit(true);
      setError("");

      const updatedTask = await apiFetch(`/tasks/${editingTask.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim(),
        }),
      });

      setTasks((previous) =>
        previous.map((task) =>
          task.id === editingTask.id ? updatedTask : task
        )
      );

      setEditingTask(null);
      setEditTitle("");
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to edit task."));
    } finally {
      setSavingEdit(false);
    }
  };const activeTasks = useMemo(
    () => tasks.filter((task) => task.status !== "COMPLETED"),
    [tasks]
  );

  const historyTasks = useMemo(
    () => tasks.filter((task) => task.status === "COMPLETED"),
    [tasks]
  );

  const displayedTasks = useMemo(() => {
    const source = activeTab === "ACTIVE" ? activeTasks : historyTasks;
    const normalizedSearch = search.trim().toLowerCase();

    return source.filter((task) => {
      const matchesSearch =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        (task.description ?? "").toLowerCase().includes(normalizedSearch) ||
        (task.assigned_to_name ?? "").toLowerCase().includes(normalizedSearch);

      const matchesPriority =
        !priorityFilter || task.priority === priorityFilter;

      const matchesAssignedTo =
        !assignedToFilter ||
        String(task.assigned_to) === assignedToFilter;

      const dateValue =
        activeTab === "ACTIVE" ? task.due_date : task.completed_at;

      const matchesDate =
        !dateFilter || Boolean(dateValue?.startsWith(dateFilter));

      return (
        matchesSearch &&
        matchesPriority &&
        matchesAssignedTo &&
        matchesDate
      );
    });
  }, [
    activeTab,
    activeTasks,
    historyTasks,
    search,
    priorityFilter,
    assignedToFilter,
    dateFilter,
  ]);

  const hasFilters = Boolean(
    search.trim() || priorityFilter || assignedToFilter || dateFilter
  );

  const clearFilters = () => {
    setSearch("");
    setPriorityFilter("");
    setAssignedToFilter("");
    setDateFilter("");
  };

  const closeEditModal = () => {
    if (savingEdit) return;

    setEditingTask(null);
    setEditTitle("");
    setError("");
  };

  if (accessDenied) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-red-600">
            !
          </div>

          <h1 className="mt-4 text-xl font-bold text-slate-800">
            Access Denied
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            You don&apos;t have permission to access the Tasks page.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              Hotel Operations
            </p>

            <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
              Tasks
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage and track hotel tasks.
            </p>
          </div>

          {currentUserRole === "MANAGER" && (
            <button
              type="button"
              onClick={() => {
                setError("");
                resetForm();
                setShowAddModal(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 sm:w-auto"
            >
              <span className="text-lg leading-none">+</span>
              Add Task
            </button>
          )}
        </div>

        {/* Local Error */}
        {error && !showAddModal && !editingTask && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="font-bold">!</span>
            <p>{error}</p>
          </div>
        )}{/* Tabs */}
        <div className="mb-6 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("ACTIVE")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "ACTIVE"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Active
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "ACTIVE"
                  ? "bg-slate-200 text-slate-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {activeTasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "HISTORY"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            History
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "HISTORY"
                  ? "bg-slate-200 text-slate-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {historyTasks.length}
            </span>
          </button>
        </div>

        {/* Search & Filter */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 Search &amp; Filter
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  Active
                </span>
              )}
            </div>

            <span className="text-sm text-slate-400">
              {showFilters ? "⌃" : "⌄"}
            </span>
          </button>

          {showFilters && (
            <div className="border-t border-slate-100 px-5 py-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Search Tasks
                  </label>

                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Title, description..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Priority
                  </label>

                  <select
                    value={priorityFilter}
                    onChange={(event) => setPriorityFilter(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100">
                    <option value="">All Priorities</option>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Assigned To
                  </label>

                  <select
                    value={assignedToFilter}
                    onChange={(event) =>
                      setAssignedToFilter(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  >
                    <option value="">All Employees</option>

                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {activeTab === "ACTIVE" ? "Due Date" : "Completion Date"}
                  </label>

                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(event) => setDateFilter(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Task List */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold text-slate-800">
              {activeTab === "ACTIVE" ? "Active Tasks" : "Task History"}
            </h2>

            {!loading && (
              <p className="text-sm text-slate-500">
                Showing {displayedTasks.length} of{" "}
                {activeTab === "ACTIVE"
                  ? activeTasks.length
                  : historyTasks.length}{" "}
                tasks
              </p>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
              <p className="text-sm text-slate-500">Loading tasks...</p>
            </div>
          ) : displayedTasks.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl">
                {hasFilters ? "🔍" : activeTab === "ACTIVE" ? "📋" : "✓"}
              </div>

              <h3 className="mt-4 font-semibold text-slate-800">
                {hasFilters
                  ? "No tasks match your filters"
                  : activeTab === "ACTIVE"
                    ? "No active tasks"
                    : "No task history"}
              </h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? "Try changing your search or clearing the selected filters."
                  : activeTab === "ACTIVE"
                    ? "There are no active tasks to display right now."
                    : "Completed tasks will appear here."}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {displayedTasks.map((task) => (
                <article
                  key={task.id}
                  className="p-4 transition hover:bg-slate-50/70 sm:p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words font-semibold text-slate-800">
                          {task.title}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityStyle(
                            task.priority
                          )}`}
                        >
                          {formatLabel(task.priority)}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyle(
                            task.status
                          )}`}
                        >
                          {formatLabel(task.status)}
                        </span>
                      </div>

                      {task.description && (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                          {task.description}
                        </p>
                      )}

                      {task.assigned_to_name && (
                        <p className="mt-3 text-sm text-slate-500">
                          Assigned to:{" "}
                          <span className="font-medium text-slate-700">
                            {task.assigned_to_name}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 lg:min-w-[220px] lg:items-end lg:border-0 lg:pt-0">
                      {activeTab === "ACTIVE" ? (
                        <div className="lg:text-right">
                          <p className="text-xs text-slate-400">Due date</p>

                          <p className="mt-1 text-sm font-medium text-slate-700">
                            {formatDateTime(task.due_date)}
                          </p>
                        </div>
                      ) : (
                        <div className="lg:text-right">
                          <p className="text-xs text-slate-400">
                            Completed
                          </p>

                          <p className="mt-1 text-sm font-medium text-slate-700">
                            {formatDateTime(task.completed_at)}
                          </p>
                        </div>
                      )}

                      {activeTab === "ACTIVE" && (
                        <div className="flex flex-wrap gap-2 lg:justify-end"><button
                            type="button"
                            onClick={() => void handleCompleteTask(task.id)}
                            disabled={completingTaskId !== null}
                            className="rounded-xl bg-green-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {completingTaskId === task.id
                              ? "Completing..."
                              : "Complete"}
                          </button>

                          {currentUserRole === "MANAGER" && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setError("");
                                  setEditTitle(task.title);
                                  setEditingTask(task);
                                }}
                                disabled={completingTaskId !== null}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white disabled:opacity-50"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => setDeletingTask(task)}
                                disabled={completingTaskId !== null}
                                className="rounded-xl border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Task Modal */}
      {showAddModal && currentUserRole === "MANAGER" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-task-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="add-task-title"
                  className="text-xl font-bold text-slate-800"
                >
                  Add Task
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Create a task and assign it to an employee.
                </p>
              </div>

              <button
                type="button"
                onClick={closeAddModal}
                disabled={creating}
                aria-label="Close modal"
                className="rounded-lg p-1 text-2xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="task-title"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Title <span className="text-red-500">*</span>
                </label><input
                  id="task-title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter task title"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="task-description"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Description
                </label>

                <textarea
                  id="task-description"
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Enter task description"
                  className="w-full resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="task-priority"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Priority
                  </label>

                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-assignee"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Assign To
                  </label>

                  <select
                    id="task-assignee"
                    value={assignedTo}
                    onChange={(event) => setAssignedTo(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  >
                    <option value="">Not assigned</option>

                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="task-due-date"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Due Date
                </label>

                <input
                  id="task-due-date"
                  type="datetime-local"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>
            </div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeAddModal}
                disabled={creating}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleCreateTask()}
                disabled={creating}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Task"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-task-title"
            className="my-auto w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="edit-task-title"
                  className="text-xl font-bold text-slate-800"
                >
                  Edit Task
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the task title.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                aria-label="Close modal"
                className="rounded-lg p-1 text-2xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="edit-task-title-input"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Title
              </label>

              <input
                id="edit-task-title-input"
                type="text"
                value={editTitle}
                onChange={(event) => {
                  setEditTitle(event.target.value);
                  setError("");
                }}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
              />
            </div>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleEditTask()}
                disabled={savingEdit}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}{/* Delete Confirmation Modal */}
      {deletingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-lg font-bold text-red-600">
              !
            </div>

            <h2
              id="delete-task-title"
              className="mt-4 text-xl font-bold text-slate-800"
            >
              Delete Task
            </h2>

            <p className="mt-2 break-words text-sm leading-6 text-slate-500">
              Are you sure you want to delete{" "}
              <span className="font-medium text-slate-700">
                &quot;{deletingTask.title}&quot;
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingTask(null)}
                disabled={deleting}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteTask(deletingTask.id)}
                disabled={deleting}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}