"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface GuestRequest {
  id: number;
  guest: number;
  room: number;
  request_type: string;
  description: string;
  priority: string;
  status: string;
  assigned_to: number | null;
  created_at: string;
  completed_at: string | null;
}

interface Guest {
  id: number;
  first_name: string;
  last_name: string;
}

interface Room {
  id: number;
  number: string;
}

export default function GuestRequestsPage() {
  const [requests, setRequests] = useState<GuestRequest[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);

  const [guestId, setGuestId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [requestType, setRequestType] = useState("TOWEL");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [deleteRequestId, setDeleteRequestId] = useState<number | null>(null);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [requestsData, guestsData, roomsData] = await Promise.all([
        apiFetch("/guest-requests/"),
        apiFetch("/guests/"),
        apiFetch("/rooms/"),
      ]);

      setRequests(requestsData.results ?? requestsData);
      setGuests(guestsData.results ?? guestsData);
      setRooms(roomsData.results ?? roomsData);
    } catch (error) {
      console.error(error);
      setError("Failed to load guest requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function createRequest() {
    try {
      setError("");

      if (!guestId) {
        setError("Please select a guest.");
        return;
      }

      if (!roomId) {
        setError("Please select a room.");
        return;
      }

      if (!description.trim()) {
        setError("Please enter a description.");
        return;
      }

      await apiFetch("/guest-requests/", {
        method: "POST",
        body: JSON.stringify({
          guest: Number(guestId),
          room: Number(roomId),
          request_type: requestType,
          description: description.trim(),
          priority,
          status: "PENDING",
        }),
      });

      setGuestId("");
      setRoomId("");
      setRequestType("TOWEL");
      setDescription("");
      setPriority("MEDIUM");
      setShowForm(false);

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to create guest request.");
      }
    }
  }

  async function handleAction(
    id: number,
    action: "start" | "complete"
  ) {
    try {
      setActionLoading(id);
      setError("");

      await apiFetch(`/guest-requests/${id}/${action}/`, {
        method: "POST",
      });

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to update request.");
      }
    } finally {
      setActionLoading(null);
    }
  }

  async function cancelRequest(id: number) {
    try {
      setActionLoading(id);
      setError("");

      await apiFetch(`/guest-requests/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "CANCELLED",
        }),
      });

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to cancel request.");
      }
    } finally {
      setActionLoading(null);
    }
  }

  async function deleteRequest(id: number) {
    try {
      setActionLoading(id);
      setError("");
     await apiFetch(`/guest-requests/${id}/`, {
        method: "DELETE",
      });

      setDeleteRequestId(null);

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to delete request.");
      }
    } finally {
      setActionLoading(null);
    }
  }

  function getGuestName(id: number) {
    const guest = guests.find((item) => item.id === id);

    if (!guest) {
      return `Guest #${id}`;
    }

    return `${guest.first_name} ${guest.last_name}`;
  }

  function getRoomNumber(id: number) {
    const room = rooms.find((item) => item.id === id);

    return room ? room.number : `Room #${id}`;
  }

  function formatRequestType(type: string) {
    return type.replace("_", " ");
  }

  function formatStatus(status: string) {
    return status.replace("_", " ");
  }

  function statusClass(status: string) {
    switch (status) {
      case "PENDING":
        return "bg-yellow-100 text-yellow-700";

      case "IN_PROGRESS":
        return "bg-blue-100 text-blue-700";

      case "COMPLETED":
        return "bg-green-100 text-green-700";

      case "CANCELLED":
        return "bg-red-100 text-red-700";

      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  function priorityClass(priority: string) {
    switch (priority) {
      case "LOW":
        return "bg-slate-100 text-slate-700";

      case "MEDIUM":
        return "bg-blue-100 text-blue-700";

      case "HIGH":
        return "bg-orange-100 text-orange-700";

      case "URGENT":
        return "bg-red-100 text-red-700";

      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Guest Requests
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage requests from hotel guests.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError("");
            setShowForm(true);
          }}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          + New Request
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            New Guest Request
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Guest
              </label>

              <select
                value={guestId}
                onChange={(e) => setGuestId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select guest</option>

                {guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.first_name} {guest.last_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Room
              </label>

              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select room</option>
                 {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    Room {room.number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Request Type
              </label>

              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="TOWEL">Towel</option>
                <option value="CLEANING">Cleaning</option>
                <option value="FOOD">Food</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Priority
              </label>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Description
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Describe the guest request..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={createRequest}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Create Request
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">
            Loading guest requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No guest requests found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px]">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Guest
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Room
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Request
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Description
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Priority
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Status
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {requests.map((request) => (
                  <tr
                    key={request.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-4 text-sm font-medium text-slate-900">
                      {getGuestName(request.guest)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {getRoomNumber(request.room)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-700">
                      {formatRequestType(request.request_type)}
                    </td>

                    <td className="max-w-xs px-4 py-4 text-sm text-slate-600">
                      {request.description}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityClass(
                          request.priority
                        )}`}
                      >
                        {request.priority}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(
                          request.status
                        )}`}
                      >
                        {formatStatus(request.status)}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {request.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={actionLoading === request.id}
                            onClick={() =>
                              handleAction(request.id, "start")
                            }
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            Start
                          </button>
                        )}

                        {request.status === "IN_PROGRESS" && (
                          <button
                            type="button"
                            disabled={actionLoading === request.id}
                            onClick={() =>
                              handleAction(request.id, "complete")
                            }
                            className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}

                        {(request.status === "PENDING" ||
                          request.status === "IN_PROGRESS") && (
                          <button
                            type="button"
                            disabled={actionLoading === request.id}
                            onClick={() => cancelRequest(request.id)}
                            className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        )}
                          {(request.status === "COMPLETED" ||
                            request.status === "CANCELLED") && (
                            <button
                              type="button"
                              disabled={actionLoading === request.id}
                              onClick={() => setDeleteRequestId(request.id)}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteRequestId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Delete Guest Request
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete this guest request?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteRequestId(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading === deleteRequestId}
                onClick={() => deleteRequest(deleteRequestId)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}