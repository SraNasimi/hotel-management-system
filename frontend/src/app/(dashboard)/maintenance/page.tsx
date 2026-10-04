"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface MaintenanceTicket {
  id: number;
  room: number;
  room_number: string;
  reported_by: number | null;
  assigned_to: number | null;
  title: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export default function MaintenancePage() {
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTickets() {
    try {
      setLoading(true);
      setError("");

      const data = await apiFetch("/maintenance/");

      setTickets(data.results ?? data);
    } catch (error) {
      console.error(error);
      setError("Failed to load maintenance tickets.");
    } finally {
      setLoading(false);
    }
  }

  async function handleStart(id: number) {
    try {
      await apiFetch(`/maintenance/${id}/start/`, {
        method: "POST",
      });

      await loadTickets();
    } catch (error) {
      console.error(error);
      setError("Failed to start maintenance ticket.");
    }
  }

  async function handleResolve(id: number) {
    try {
      await apiFetch(`/maintenance/${id}/resolve/`, {
        method: "POST",
      });

      await loadTickets();
    } catch (error) {
      console.error(error);
      setError("Failed to resolve maintenance ticket.");
    }
  }

  async function handleClose(id: number) {
    try {
      await apiFetch(`/maintenance/${id}/close/`, {
        method: "POST",
      });

      await loadTickets();
    } catch (error) {
      console.error(error);
      setError("Failed to close maintenance ticket.");
    }
  }

  useEffect(() => {
    loadTickets();
  }, []);

  return (
    <main className="p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Maintenance
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage hotel maintenance tickets.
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
                  Title
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Priority
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Status
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Assigned To
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {tickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="border-b border-slate-100 last:border-b-0"
                >
                  <td className="px-4 py-4 text-sm text-slate-900">
                    Room {ticket.room_number}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-900">
                    {ticket.title}
                  </td><td className="px-4 py-4 text-sm">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        ticket.priority === "HIGH"
                          ? "bg-red-100 text-red-700"
                          : ticket.priority === "MEDIUM"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {ticket.priority}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {ticket.status}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {ticket.assigned_to ?? "Not assigned"}
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex gap-2">
                      {ticket.status === "OPEN" && (
                        <button
                          type="button"
                          onClick={() => handleStart(ticket.id)}
                          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Start
                        </button>
                      )}

                      {ticket.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          onClick={() => handleResolve(ticket.id)}
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Resolve
                        </button>
                      )}

                      {ticket.status === "RESOLVED" && (
                        <button
                          type="button"
                          onClick={() => handleClose(ticket.id)}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Close
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {tickets.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No maintenance tickets found.
            </div>
          )}
        </div>
      )}
    </main>
  );
}