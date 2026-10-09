"use client";

import { useEffect, useMemo, useState } from "react";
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

type RequestTab = "ACTIVE" | "HISTORY";

export default function GuestRequestsPage() {
  const [requests, setRequests] = useState<GuestRequest[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [actionLoading, setActionLoading] =
    useState<number | null>(null);

  const [activeTab, setActiveTab] =
    useState<RequestTab>("ACTIVE");

  // Search & Filter
  const [showFilters, setShowFilters] =
    useState(false);
  const [guestFilter, setGuestFilter] =
    useState("");
  const [roomFilter, setRoomFilter] =
    useState("");
  const [priorityFilter, setPriorityFilter] =
    useState("");
  const [dateFilter, setDateFilter] =
    useState("");

async function loadData() {
try {
setLoading(true);
setError("");

// Load guest requests first.
const requestsData = await apiFetch("/guest-requests/");

setRequests(
  requestsData.results ?? requestsData
);

// Load rooms independently.
const roomsData = await apiFetch("/rooms/");

setRooms(
  roomsData.results ?? roomsData
);

// Guest list access is restricted for some roles.
// A forbidden guest list should not break the entire page.
try {
  const guestsData = await apiFetch("/guests/");

  setGuests(
    guestsData.results ?? guestsData
  );
} catch (guestError) {
  console.warn(
    "Guest list is unavailable for this role:",
    guestError
  );

  setGuests([]);
}

} catch (error) {
console.error(
"Guest Requests page load failed:",
error
);

setError(
  error instanceof Error
    ? error.message
    : "Failed to load guest requests."
);

} finally {
setLoading(false);
}
}
  useEffect(() => {
    loadData();
  }, []);

  async function handleAction(
    id: number,
    action: "start" | "complete"
  ) {
    try {
      setActionLoading(id);
      setError("");

      await apiFetch(
        `/guest-requests/${id}/${action}/`,
        {
          method: "POST",
        }
      );

      await loadData();
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to update request."
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function cancelRequest(id: number) {
    try {
      setActionLoading(id);
      setError("");

      await apiFetch(
        `/guest-requests/${id}/cancel/`,
        {
          method: "POST",
        }
      );

      await loadData();
    } catch (error) {
      console.error(error);

      setError(
        error instanceof Error
          ? error.message
          : "Failed to cancel request."
      );
    } finally {
      setActionLoading(null);
    }
  }

  function getGuestName(id: number) {
    const guest = guests.find(
      (item) => item.id === id
    );

    if (!guest) {
      return `Guest #${id}`;
    }

    return `${guest.first_name} ${guest.last_name}`.trim();
  }

  function getRoomNumber(id: number) {
    const room = rooms.find(
      (item) => item.id === id
    );

    return room
      ? room.number
      : `Room #${id}`;
  }

  function formatRequestType(type: string) {
    return type.replace(/_/g, " ");
  }

  function formatStatus(status: string) {
    return status.replace(/_/g, " ");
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
  }function priorityClass(priority: string) {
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

  function formatDateTime(
    value: string | null
  ) {
    if (!value) return "-";

    return new Date(value).toLocaleString(
      "en-US",
      {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    );
  }

  const activeRequests = requests.filter(
    (request) =>
      request.status === "PENDING" ||
      request.status === "IN_PROGRESS"
  );

  const historyRequests = requests.filter(
    (request) =>
      request.status === "COMPLETED" ||
      request.status === "CANCELLED"
  );

  const displayedRequests = useMemo(() => {
    const source =
      activeTab === "ACTIVE"
        ? activeRequests
        : historyRequests;

    return source.filter((request) => {
      const matchesGuest =
        !guestFilter ||
        String(request.guest) === guestFilter;

      const matchesRoom =
        !roomFilter ||
        String(request.room) === roomFilter;

      const matchesPriority =
        !priorityFilter ||
        request.priority === priorityFilter;

      const matchesDate =
        !dateFilter ||
        (
          activeTab === "ACTIVE"
            ? request.created_at.startsWith(
                dateFilter
              )
            : request.completed_at?.startsWith(
                dateFilter
              )
        );

      return (
        matchesGuest &&
        matchesRoom &&
        matchesPriority &&
        matchesDate
      );
    });
  }, [
    activeTab,
    activeRequests,
    historyRequests,
    guestFilter,
    roomFilter,
    priorityFilter,
    dateFilter,
  ]);

  const hasFilters =
    Boolean(guestFilter) ||
    Boolean(roomFilter) ||
    Boolean(priorityFilter) ||
    Boolean(dateFilter);

  function clearFilters() {
    setGuestFilter("");
    setRoomFilter("");
    setPriorityFilter("");
    setDateFilter("");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Guest Requests
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage requests from hotel guests.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabs */}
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
            {activeRequests.length}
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
            {historyRequests.length}
          </span>
        </button>
      </div>{/* Search & Filter */}
      <div className="rounded-xl border border-slate-200 bg-white">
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
            <div className="grid gap-4 md:grid-cols-4">
              {/* Guest */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Guest
                </label>

                <select
                  value={guestFilter}
                  onChange={(e) =>
                    setGuestFilter(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">
                    All Guests
                  </option>

                  {guests.map((guest) => (
                    <option
                      key={guest.id}
                      value={guest.id}
                    >
                      {`${guest.first_name} ${guest.last_name}`.trim()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Room */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Room
                </label>

                <select
                  value={roomFilter}
                  onChange={(e) =>
                    setRoomFilter(
                      e.target.value
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">
                    All Rooms
                  </option>

                  {rooms.map((room) => (
                    <option
                      key={room.id}
                      value={room.id}
                    >
                      Room {room.number}
                    </option>
                  ))}
                </select>
              </div>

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
              </div>{/* Date */}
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

      {/* Requests */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">
            Loading guest requests...
          </div>
        ) : displayedRequests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {hasFilters
              ? "No guest requests match the selected filters."
              : activeTab === "ACTIVE"
              ? "No active guest requests found."
              : "No guest request history found."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px]">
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
                    Created
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    {activeTab === "ACTIVE"
                      ? "Actions"
                      : "Completed"}
                  </th>
                </tr>
              </thead>

              <tbody>
                {displayedRequests.map(
                  (request) => (
                    <tr
                      key={request.id}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="px-4 py-4 text-sm font-medium text-slate-900">
                        {getGuestName(
                          request.guest
                        )}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {getRoomNumber(
                          request.room
                        )}
                      </td><td className="px-4 py-4 text-sm text-slate-700">
                        {formatRequestType(
                          request.request_type
                        )}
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
                          {formatStatus(
                            request.status
                          )}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatDateTime(
                          request.created_at
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {activeTab ===
                        "ACTIVE" ? (
                          <div className="flex flex-wrap gap-2">
                            {request.status ===
                              "PENDING" && (
                              <button
                                type="button"
                                disabled={
                                  actionLoading ===
                                  request.id
                                }
                                onClick={() =>
                                  handleAction(
                                    request.id,
                                    "start"
                                  )
                                }
                                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                              >
                                Start
                              </button>
                            )}

                            {request.status ===
                              "IN_PROGRESS" && (
                              <button
                                type="button"
                                disabled={
                                  actionLoading ===
                                  request.id
                                }
                                onClick={() =>
                                  handleAction(
                                    request.id,
                                    "complete"
                                  )
                                }
                                className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                              >
                                Complete
                              </button>
                            )}

                            {(request.status ===
                              "PENDING" ||
                              request.status ===
                                "IN_PROGRESS") && (
                              <button
                                type="button"
                                disabled={
                                  actionLoading ===request.id
                                }
                                onClick={() =>
                                  cancelRequest(
                                    request.id
                                  )
                                }
                                className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="whitespace-nowrap text-sm text-slate-600">
                            {formatDateTime(
                              request.completed_at
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}