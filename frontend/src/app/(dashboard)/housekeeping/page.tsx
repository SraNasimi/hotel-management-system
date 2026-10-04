"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface HousekeepingTask {
  id: number;
  room: number;
  room_number: string;
  assigned_to: number | null;
  status: string;
  notes: string;
  created_at: string;
  completed_at: string | null;
}

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTasks() {
    try {
      setLoading(true);
      setError("");

      const data = await apiFetch("/housekeeping/");

      setTasks(data.results ?? data);
    } catch (error) {
      console.error(error);
      setError("Failed to load housekeeping tasks.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteTask(id: number) {
  try {
    await apiFetch(`/housekeeping/${id}/complete/`, {
      method: "POST",
    });

    await loadTasks();
  } catch (error) {
    console.error(error);
    setError("Failed to complete housekeeping task.");
  }
}

    async function handleStartTask(id: number) {
  try {
    await apiFetch(`/housekeeping/${id}/start/`, {
      method: "POST",
    });

    await loadTasks();
  } catch (error) {
    console.error(error);
    setError("Failed to start housekeeping task.");
  }
}

  useEffect(() => {
    loadTasks();
  }, []);

  return (
    <main className="p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Housekeeping
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage room cleaning tasks.
        </p>
      </div>

      {loading && (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      )}

      {error && (
        <p className="mt-6 text-sm text-red-600">
          {error}
        </p>
      )}

      {!loading && !error && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left">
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
                  className="border-b border-slate-100 last:border-b-0"
                >
                  <td className="px-4 py-4 text-sm text-slate-900">
                    Room {task.room_number}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.status}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.assigned_to ?? "Not assigned"}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {task.notes || "-"}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2">
                        {task.status === "PENDING" && (
                        <button
                            type="button"
                            onClick={() => handleStartTask(task.id)}
                            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                            Start
                        </button>
                        )}

                        {task.status === "IN_PROGRESS" && (
                        <button
                            type="button"
                            onClick={() => handleCompleteTask(task.id)}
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