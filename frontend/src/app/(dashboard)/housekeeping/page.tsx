"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Room {
  id: number;
  number: string;
}

interface Employee {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

interface ChecklistItem {
  id: number;
  title: string;
  is_completed: boolean;
}

interface HousekeepingTask {
  id: number;
  room: number;
  room_number: string;
  assigned_to: number | null;
  assigned_to_name: string;
  status: string;
  notes: string;
  created_at: string;
  completed_at: string | null;
  checklist_items: ChecklistItem[];
}

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [room, setRoom] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [notes, setNotes] = useState("");

  const [checklistTitle, setChecklistTitle] = useState("");
  const [selectedTask, setSelectedTask] = useState<number | null>(null);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [tasksData, roomsData, usersData] = await Promise.all([
        apiFetch("/housekeeping/"),
        apiFetch("/rooms/"),
        apiFetch("/users/"),
      ]);

      setTasks(tasksData.results ?? tasksData);
      setRooms(roomsData.results ?? roomsData);

      const users = usersData.results ?? usersData;

      setEmployees(
        users.filter(
          (user: Employee) =>
            user.role === "HOUSEKEEPING" && user.is_active
        )
      );
    } catch (error) {
      console.error(error);
      setError("Failed to load housekeeping data.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTask(event: React.FormEvent) {
    event.preventDefault();

    try {
      setError("");
      setSuccess("");

      await apiFetch("/housekeeping/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          assigned_to: assignedTo ? Number(assignedTo) : null,
          notes,
        }),
      });

      setRoom("");
      setAssignedTo("");
      setNotes("");
      setShowForm(false);

      setSuccess("Housekeeping task created successfully.");

      await loadData();
    } catch (error) {
      console.error(error);
      setError("Failed to create housekeeping task.");
    }
  }

  async function handleStartTask(id: number) {
    try {
      setError("");
      setSuccess("");

      await apiFetch(`/housekeeping/${id}/start/`, {
        method: "POST",
      });

      setSuccess("Housekeeping task started.");
      await loadData();
    } catch (error) {
      console.error(error);
      setError("Failed to start housekeeping task.");
    }
  }

  async function handleCompleteTask(id: number) {
    try {
      setError("");
      setSuccess("");

      await apiFetch(`/housekeeping/${id}/complete/`, {
        method: "POST",
      });

      setSuccess("Housekeeping task completed.");
      await loadData();
    } catch (error) {
      console.error(error);
      setError("Complete all checklist items first.");
    }
  }

  async function handleAddChecklist(taskId: number) {
    if (!checklistTitle.trim()) return;

    try {
      setError("");

      await apiFetch(`/housekeeping/${taskId}/checklist/`, {
        method: "POST",
        body: JSON.stringify({
          title: checklistTitle,
        }),
      });

      setChecklistTitle("");
      setSelectedTask(null);

      await loadData();
    } catch (error) {
      console.error(error);
      setError("Failed to add checklist item.");
    }
  }

  async function handleCompleteChecklist(
    taskId: number,
    itemId: number
  ) {
    try {
      setError("");await apiFetch(
        `/housekeeping/${taskId}/checklist/${itemId}/complete/`,
        {
          method: "POST",
        }
      );

      await loadData();
    } catch (error) {
      console.error(error);
      setError("Failed to complete checklist item.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  return (
    <main className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Housekeeping
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage room cleaning tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          {showForm ? "Cancel" : "+ Add Task"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateTask}
          className="mt-6 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            New Housekeeping Task
          </h2>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-slate-700">
                Room
              </label>

              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select room</option>

                {rooms.map((item) => (
                  <option key={item.id} value={item.id}>
                    Room {item.number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Assign To
              </label>

              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Not assigned</option>

                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name || employee.last_name
                      ?`${employee.first_name} ${employee.last_name}`.trim()
                      : employee.username}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Notes
              </label>

              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Cleaning notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Create Task
          </button>
        </form>
      )}

      {error && (
        <p className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {success && (
        <p className="mt-4 text-sm text-emerald-600">
          {success}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Room
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Status
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Assigned To
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Checklist
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Notes
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {tasks.map((task) => (
                <tr
                  key={task.id}
                  className="border-b border-slate-100 align-top last:border-b-0"
                >
                  <td className="px-4 py-4 text-sm text-slate-900">
                    Room {task.room_number}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.status}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.assigned_to_name || "Not assigned"}
                  </td>

                  <td className="px-4 py-4">
                    <div className="space-y-2">
                      {task.checklist_items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={item.is_completed}
                            disabled={item.is_completed}
                            onChange={() =>
                              handleCompleteChecklist(
                                task.id,
                                item.id
                              )
                            }
                          />

                          <span
                            className={
                              item.is_completed
                                ? "text-slate-400 line-through"
                                : "text-slate-700"
                            }
                          >
                            {item.title}
                          </span>
                        </div>
                      ))}

                      {selectedTask === task.id && (
                        <div className="flex gap-2">
                          <input
                            value={checklistTitle}
                            onChange={(e) =>
                              setChecklistTitle(e.target.value)
                            }
                            placeholder="Checklist item"
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              handleAddChecklist(task.id)
                            }
                            className="rounded-lg bg-slate-900 px-3 py-1 text-xs text-white"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <button
                        type="button"onClick={() => {
                          setSelectedTask(
                            selectedTask === task.id
                              ? null
                              : task.id
                          );
                          setChecklistTitle("");
                        }}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        + Checklist
                      </button>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.notes || "-"}
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex gap-2">
                      {task.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStartTask(task.id)
                          }
                          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Start
                        </button>
                      )}

                      {task.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCompleteTask(task.id)
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {tasks.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No housekeeping tasks found.
            </div>
          )}
        </div>
      )}
    </main>
  );
}