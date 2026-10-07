"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

type Task = {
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
};

type TaskTab = "ACTIVE" | "HISTORY";

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [users, setUsers] = useState<any[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assignedTo, setAssignedTo] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [creating, setCreating] = useState(false);
  const [completingTaskId, setCompletingTaskId] =
    useState<number | null>(null);

  const [editingTask, setEditingTask] =
    useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const [deletingTask, setDeletingTask] =
    useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [currentUserRole, setCurrentUserRole] =
    useState<string | null>(null);

  const [activeTab, setActiveTab] =
    useState<TaskTab>("ACTIVE");

  // Search & Filter
  const [showFilters, setShowFilters] =
    useState(false);
  const [priorityFilter, setPriorityFilter] =
    useState("");
  const [assignedToFilter, setAssignedToFilter] =
    useState("");
  const [dateFilter, setDateFilter] =
    useState("");

  useEffect(() => {
    const loadTasks = async () => {
      try {
        const data = await apiFetch("/tasks/");
        setTasks(data.results ?? data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load tasks."
        );
      } finally {
        setLoading(false);
      }
    };

    const loadUsers = async () => {
      try {
        const data = await apiFetch("/users/");
        setUsers(data.results ?? data);
      } catch (err) {
        console.error(
          "Failed to load users:",
          err
        );
      }
    };

    loadTasks();

    const token =
      localStorage.getItem("access_token");

    if (token) {
      try {
        const payload = JSON.parse(
          atob(token.split(".")[1])
        );

        setCurrentUserRole(
          payload.role ?? null
        );

        if (payload.role === "MANAGER") {
          loadUsers();
        }
      } catch {
        // Ignore invalid token
      }
    }
  }, []);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setAssignedTo("");
    setDueDate("");
  };

  const handleCreateTask = async () => {
    if (!title.trim()) return;

    try {
      setCreating(true);
      setError("");

      const newTask = await apiFetch(
        "/tasks/",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            description,
            priority,
            assigned_to: assignedTo
              ? Number(assignedTo)
              : null,
            due_date: dueDate || null,
          }),
        }
      );

      setTasks((prev) => [
        newTask,
        ...prev,
      ]);

      setShowAddModal(false);
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create task."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCompleteTask = async (
    taskId: number
  ) => {
    try {
      setCompletingTaskId(taskId);
      setError("");

      const updatedTask = await apiFetch(
        `/tasks/${taskId}/complete/`,
        {
          method: "POST",
        }
      );setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? updatedTask
            : task
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to complete task."
      );
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleDeleteTask = async (
    taskId: number
  ) => {
    try {
      setError("");

      await apiFetch(
        `/tasks/${taskId}/`,
        {
          method: "DELETE",
        }
      );

      setTasks((prev) =>
        prev.filter(
          (task) => task.id !== taskId
        )
      );

      setDeletingTask(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete task."
      );
    }
  };

  const handleEditTask = async (
    taskId: number
  ) => {
    if (!editTitle.trim()) return;

    try {
      setError("");

      const updatedTask =
        await apiFetch(
          `/tasks/${taskId}/`,
          {
            method: "PATCH",
            body: JSON.stringify({
              title: editTitle.trim(),
            }),
          }
        );

      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? updatedTask
            : item
        )
      );

      setEditingTask(null);
      setEditTitle("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to edit task."
      );
    }
  };

  const activeTasks = tasks.filter(
    (task) => task.status !== "COMPLETED"
  );

  const historyTasks = tasks.filter(
    (task) => task.status === "COMPLETED"
  );

  const displayedTasks = useMemo(() => {
    const source =
      activeTab === "ACTIVE"
        ? activeTasks
        : historyTasks;

    return source.filter((task) => {
      const matchesPriority =
        !priorityFilter ||
        task.priority === priorityFilter;

      const matchesAssignedTo =
        !assignedToFilter ||
        String(task.assigned_to) ===
          assignedToFilter;

      const matchesDate =
        !dateFilter ||
        (
          activeTab === "ACTIVE"
            ? task.due_date?.startsWith(
                dateFilter
              )
            : task.completed_at?.startsWith(
                dateFilter
              )
        );

      return (
        matchesPriority &&
        matchesAssignedTo &&
        matchesDate
      );
    });
  }, [
    activeTab,
    activeTasks,
    historyTasks,
    priorityFilter,
    assignedToFilter,
    dateFilter,
  ]);

  const hasFilters =
    Boolean(priorityFilter) ||
    Boolean(assignedToFilter) ||
    Boolean(dateFilter);

  const clearFilters = () => {
    setPriorityFilter("");
    setAssignedToFilter("");
    setDateFilter("");
  };

  const formatDateTime = (
    value: string | null
  ) => {
    if (!value) return "-";

    return new Date(
      value
    ).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Tasks
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage and track hotel tasks
          </p>
        </div>

        {currentUserRole === "MANAGER" && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white transition hover:bg-slate-700"
          >
            + Add Task
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}{/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() =>
            setActiveTab("ACTIVE")
          }
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "ACTIVE"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Active

          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {activeTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveTab("HISTORY")
          }
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "HISTORY"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          History

          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {historyTasks.length}
          </span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() =>
            setShowFilters(
              (current) => !current
            )
          }
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              🔍 Search & Filter
            </span>

            {hasFilters && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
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
            <div className="grid gap-4 md:grid-cols-3">
              {/* Priority */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Priority
                </label>

                <select
                  value={priorityFilter}
                  onChange={(e) =>
                    setPriorityFilter(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">
                    All Priorities
                  </option>

                  <option value="LOW">
                    Low
                  </option>

                  <option value="MEDIUM">
                    Medium
                  </option>

                  <option value="HIGH">
                    High
                  </option>

                  <option value="URGENT">
                    Urgent
                  </option>
                </select>
              </div>

              {/* Assigned To */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Assigned To
                </label>

                <select
                  value={assignedToFilter}
                  onChange={(e) =>
                    setAssignedToFilter(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">
                    All Employees
                  </option>
                  {users.map((user) => (
                    <option
                      key={user.id}
                      value={user.id}
                    >
                      {user.first_name ||
                      user.last_name
                        ?   `${user.first_name ?? ""} ${
                            user.last_name ?? ""
                          }`.trim()
                        : user.username}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Date
                </label>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) =>
                    setDateFilter(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                />
              </div>
            </div>

            {hasFilters && (
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tasks */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-center text-slate-500">
            Loading tasks...
          </div>
        ) : displayedTasks.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {hasFilters
              ? "No tasks match the selected filters."
              : activeTab === "ACTIVE"
              ? "No active tasks found."
              : "No task history found."}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {displayedTasks.map((task) => (
              <div
                key={task.id}
                className="p-5 transition hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-6">
                  {/* Task Information */}
                  <div className="min-w-0">
                    <h2 className="font-semibold text-slate-800">
                      {task.title}
                    </h2>

                    {task.description && (
                      <p className="mt-1 text-sm text-slate-500">
                        {task.description}
                      </p>
                    )}

                    {task.assigned_to_name && (
                      <p className="mt-2 text-sm text-slate-500">
                        Assigned to:{" "}
                        <span className="font-medium text-slate-700">
                          {task.assigned_to_name}
                        </span>
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      {/* Priority */}
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          task.priority ===
                          "HIGH"
                            ? "bg-red-100 text-red-700"
                            : task.priority ===
                              "URGENT"
                            ? "bg-red-200 text-red-800"
                            : task.priority ==="MEDIUM"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-green-100 text-green-700"
                        }}
                      >
                        Priority:{" "}
                        {task.priority}
                      </span>

                      {/* Status */}
                      <span
                        className={rounded-full px-2.5 py-1 text-xs font-medium ${
                          task.status ===
                          "COMPLETED"
                            ? "bg-green-100 text-green-700"
                            : task.status ===
                              "IN_PROGRESS"
                            ? "bg-blue-100 text-blue-700"
                            : task.status ===
                              "CANCELLED"
                            ? "bg-red-100 text-red-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {task.status.replace(
                          "_",
                          " "
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Date + Actions */}
                  <div className="shrink-0 text-right">
                    {activeTab ===
                    "ACTIVE" ? (
                      <>
                        {task.due_date ? (
                          <>
                            <div className="text-xs text-slate-400">
                              Due date
                            </div>

                            <div className="mt-1 text-sm font-medium text-slate-700">
                              {formatDateTime(
                                task.due_date
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-400">
                            No due date
                          </div>
                        )}

                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleCompleteTask(
                                task.id
                              )
                            }
                            disabled={
                              completingTaskId ===
                              task.id
                            }
                            className="rounded-lg bg-green-600 px-3 py-1.5 text-xs text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {completingTaskId ===
                            task.id
                              ? "Completing..."
                              : "Complete"}
                          </button>

                          {currentUserRole ===
                            "MANAGER" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeletingTask(
                                    task
                                  )
                                }
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 transition hover:bg-red-50"
                              >
                                Delete
                              </button>

                              <button
                                type="button"
                                onClick={() => {setEditingTask(
                                    task
                                  );
                                  setEditTitle(
                                    task.title
                                  );
                                }}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 transition hover:bg-slate-50"
                              >
                                Edit
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-xs text-slate-400">
                          Completed
                        </div>

                        <div className="mt-1 whitespace-nowrap text-sm font-medium text-slate-700">
                          {formatDateTime(
                            task.completed_at
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">
                Edit Task
              </h2>

              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setEditTitle("");
                }}
                className="text-xl text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
            </div>

            <label className="mb-1 block text-sm font-medium text-slate-700">
              Title
            </label>

            <input
              type="text"
              value={editTitle}
              onChange={(e) =>
                setEditTitle(e.target.value)
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
            />

            <div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setEditTitle("");
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() =>
                  handleEditTask(
                    editingTask.id
                  )
                }
                className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white transition hover:bg-slate-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-800">
              Delete Task
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to delete "
              {deletingTask.title}"? This action
              cannot be undone.
            </p><div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() =>
                  setDeletingTask(null)
                }
                disabled={deleting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    setDeleting(true);
                    await handleDeleteTask(
                      deletingTask.id
                    );
                  } finally {
                    setDeleting(false);
                  }
                }}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deleting
                  ? "Deleting..."
                  : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">
                Add Task
              </h2>

              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="text-xl text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              {/* Title */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Title
                </label>

                <input
                  type="text"
                  placeholder="Enter task title"
                  value={title}
                  onChange={(e) =>
                    setTitle(e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>

                <textarea
                  placeholder="Enter task description"
                  rows={3}
                  value={description}
                  onChange={(e) =>
                    setDescription(
                      e.target.value
                    )
                  }
                  className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {/* Priority */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="LOW">Low
                  </option>
                  <option value="MEDIUM">
                    Medium
                  </option>
                  <option value="HIGH">
                    High
                  </option>
                  <option value="URGENT">
                    Urgent
                  </option>
                </select>
              </div>

              {/* Assign To */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Assign To
                </label>

                <select
                  value={assignedTo}
                  onChange={(e) =>
                    setAssignedTo(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="">
                    Not assigned
                  </option>

                  {users.map((user) => (
                    <option
                      key={user.id}
                      value={user.id}
                    >
                      {user.first_name ||
                      user.last_name
                        ? `${user.first_name ?? ""} ${
                            user.last_name ?? ""
                          }`.trim()
                        : user.username}
                    </option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Due Date
                </label>

                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) =>
                    setDueDate(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleCreateTask}
                  disabled={creating}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating
                    ? "Creating..."
                    : "Create Task"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}