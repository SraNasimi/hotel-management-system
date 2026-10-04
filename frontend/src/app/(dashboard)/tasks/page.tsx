"use client";

import { useEffect, useState } from "react";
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
  const [completingTaskId, setCompletingTaskId] = useState<number | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    const loadTasks = async () => {
      try {
        const data = await apiFetch("/tasks/");
        setTasks(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load tasks."
        );
      } finally {
        setLoading(false);
      }
    };

    const loadUsers = async () => {
      try {
        const data = await apiFetch("/users/");
        setUsers(data);
      } catch (err) {
        console.error("Failed to load users:", err);
      }
    };

    loadTasks();

    const token = localStorage.getItem("access_token");

    if (token) {
      try {
        const payload = JSON.parse(atob(token.split(".")[1]));

        setCurrentUserRole(payload.role ?? null);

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
    try {
      setCreating(true);
      setError("");

      const newTask = await apiFetch("/tasks/", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          priority,
          assigned_to: assignedTo ? Number(assignedTo) : null,
          due_date: dueDate || null,
        }),
      });

      setTasks((prev) => [newTask, ...prev]);

      setShowAddModal(false);
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create task."
      );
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

      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? updatedTask : task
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

  const handleDeleteTask = async (taskId: number) => {
    try {
      setError("");

      await apiFetch(`/tasks/${taskId}/`, {
        method: "DELETE",
      });

      setTasks((prev) =>
        prev.filter((task) => task.id !== taskId)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete task."
      );
    }
  };

  const handleEditTask = async (taskId: number) => {
    if (!editTitle.trim()) return;try {
      setError("");

      const updatedTask = await apiFetch(`/tasks/${taskId}/`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim(),
        }),
      });

      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId ? updatedTask : item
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

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Tasks
          </h1>

          <p className="text-sm text-slate-500 mt-1">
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
            className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm hover:bg-slate-700 transition"
          >
            + Add Task
          </button>
        )}
      </div>

      {/* Tasks List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading && (
          <div className="p-6 text-center text-slate-500">
            Loading tasks...
          </div>
        )}

        {!loading && error && (
          <div className="p-6 text-center text-red-500">
            {error}
          </div>
        )}

        {!loading && !error && tasks.length === 0 && (
          <div className="p-6 text-center text-slate-500">
            No tasks found.
          </div>
        )}

        {!loading && !error && tasks.length > 0 && (
          <div className="divide-y divide-slate-200">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="p-5 hover:bg-slate-50 transition"
              >
                <div className="flex items-start justify-between gap-6">
                  {/* Task Information */}
                  <div className="min-w-0">
                    <h2 className="font-semibold text-slate-800">
                      {task.title}
                    </h2>

                    {task.description && (
                      <p className="text-sm text-slate-500 mt-1">
                        {task.description}
                      </p>
                    )}

                    {task.assigned_to_name && (
                      <p className="text-sm text-slate-500 mt-2">
                        Assigned to:{" "}
                        <span className="font-medium text-slate-700">
                          {task.assigned_to_name}
                        </span>
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 mt-4">
                      {/* Priority */}
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          task.priority === "HIGH"
                            ? "bg-red-100 text-red-700"
                            : task.priority === "URGENT"
                            ? "bg-red-200 text-red-800"
                            : task.priority === "MEDIUM"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        Priority: {task.priority}
                      </span>

                      {/* Status */}
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${task.status === "COMPLETED"
                            ? "bg-green-100 text-green-700"
                            : task.status === "IN_PROGRESS"
                            ? "bg-blue-100 text-blue-700"
                            : task.status === "CANCELLED"
                            ? "bg-red-100 text-red-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {task.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>

                  {/* Due Date + Actions */}
                  <div className="text-right shrink-0">
                    {task.due_date ? (
                      <>
                        <div className="text-xs text-slate-400">
                          Due date
                        </div>

                        <div className="text-sm font-medium text-slate-700 mt-1">
                          {new Date(
                            task.due_date
                          ).toLocaleDateString()}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-400">
                        No due date
                      </div>
                    )}

                    <div className="mt-3 flex gap-2 justify-end">
                      {/* Complete */}
                      {task.status !== "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCompleteTask(task.id)
                          }
                          disabled={
                            completingTaskId === task.id
                          }
                          className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {completingTaskId === task.id
                            ? "Completing..."
                            : "Complete"}
                        </button>
                      )}

                      {/* Manager Actions */}
                      {currentUserRole === "MANAGER" &&
                        task.status !== "COMPLETED" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDeletingTask(task)
                              }
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50 transition"
                            >
                              Delete
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setEditTitle(task.title);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs hover:bg-slate-50 transition"
                            >
                              Edit
                            </button>
                          </>
                        )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 mx-4">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-slate-800">
                Edit Task
              </h2><button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setEditTitle("");
                }}
                className="text-slate-400 hover:text-slate-700 text-xl"
              >
                ×
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Title
              </label>

              <input
                type="text"
                value={editTitle}
                onChange={(e) =>
                  setEditTitle(e.target.value)
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>

            <div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setEditTitle("");
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50 transition"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() =>
                  handleEditTask(editingTask.id)
                }
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm hover:bg-slate-700 transition"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTask && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 mx-4">
            <h2 className="text-lg font-semibold text-slate-800">
              Delete Task
            </h2>

            <p className="text-sm text-slate-500 mt-2">
              Are you sure you want to delete "
              {deletingTask.title}"? This action cannot be
              undone.
            </p>

            <div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() =>
                  setDeletingTask(null)
                }
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50 transition disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  try {
                    setDeleting(true);
                    setError("");

                    await apiFetch(`/tasks/${deletingTask.id}/`,{
                        method: "DELETE",
                      }
                    );

                    setTasks((prev) =>
                      prev.filter(
                        (task) =>
                          task.id !== deletingTask.id
                      )
                    );

                    setDeletingTask(null);
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Failed to delete task."
                    );
                  } finally {
                    setDeleting(false);
                  }
                }}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700 transition disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}{/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 mx-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-slate-800">
                Add Task
              </h2>

              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="text-slate-400 hover:text-slate-700 text-xl"
              >
                ×
              </button>
            </div>

            {/* Form */}
            <div className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Title
                </label>

                <input
                  type="text"
                  placeholder="Enter task title"
                  value={title}
                  onChange={(e) =>
                    setTitle(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description
                </label>

                <textarea
                  placeholder="Enter task description"
                  rows={3}
                  value={description}
                  onChange={(e) =>
                    setDescription(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300 resize-none"
                />
              </div>

              {/* Priority */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              {/* Assign To */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Assign To
                </label>

                <select
                  value={assignedTo}
                  onChange={(e) =>
                    setAssignedTo(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                >
                  <option value="" disabled>
                    Select employee
                  </option>

                  {users.map((user) => (
                    <option
                      key={user.id}
                      value={user.id}
                    >
                      {user.first_name || user.last_name
                        ? `${user.first_name ?? ""} ${
                            user.last_name ?? ""
                          }`.trim()
                        : user.username}
                    </option>
                  ))}
                </select>
              </div>{/* Due Date */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Due Date
                </label>

                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) =>
                    setDueDate(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300"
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
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm hover:bg-slate-50 transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleCreateTask}
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm hover:bg-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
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