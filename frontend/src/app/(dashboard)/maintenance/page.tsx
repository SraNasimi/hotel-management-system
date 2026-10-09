"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";

interface Room {
  id: number;
  number: string;
}

interface Asset {
  id: number;
  code: string;
  name: string;
  room: number | null;
  room_number: string | null;
}

interface Skill {
  id: number;
  name: string;
}

interface Employee {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

interface MaintenanceTicket {
  id: number;
  room: number;
  room_number: string;
  asset: number | null;
  asset_name: string;
  skill: number | null;
  skill_name: string;
  assigned_to: number | null;
  assigned_to_name: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

type MaintenanceTab = "ACTIVE" | "HISTORY";
type UserRole = "MANAGER" | "MAINTENANCE" | string;

interface DecodedToken {
  role?: string;
}

function getList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (
    data !== null &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results as T[];
  }

  return [];
}

export default function MaintenancePage() {
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);

  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] =
    useState<MaintenanceTab>("ACTIVE");

  const [showFilters, setShowFilters] = useState(false);
  const [roomFilter, setRoomFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [room, setRoom] = useState("");
  const [asset, setAsset] = useState("");
  const [skill, setSkill] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const isManager = currentRole === "MANAGER";
  const isMaintenance = currentRole === "MAINTENANCE";
  const hasPageAccess = isManager || isMaintenance;

  // Read the current user's role from the access token.
  useEffect(() => {
    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        setCurrentRole("UNAUTHENTICATED");
        setLoading(false);
        return;
      }

      const decoded = jwtDecode<DecodedToken>(token);

      setCurrentRole(decoded.role ?? "UNKNOWN");
    } catch {
      setCurrentRole("UNKNOWN");
      setLoading(false);
    }
  }, []);

  // Load only the data the current role is allowed to request.
  async function loadData() {
    if (!hasPageAccess) {
      return;
    }

    try {
      setLoading(true);
      setError("");

      const ticketRequest = apiFetch("/maintenance/");
      const roomRequest = apiFetch("/rooms/");
      const skillRequest = apiFetch("/users/maintenance-skills/");

      const [ticketsData, roomsData, skillsData] =
        await Promise.all([
          ticketRequest,
          roomRequest,
          skillRequest,
        ]);

      setTickets(getList<MaintenanceTicket>(ticketsData));
      setRooms(getList<Room>(roomsData));
      setSkills(getList<Skill>(skillsData));

      if (isManager) {
        const [assetsData, employeesData] = await Promise.all([
          apiFetch("/assets/"),
          apiFetch("/users/"),
        ]);

        setAssets(getList<Asset>(assetsData));const employeeList = getList<Employee>(employeesData);

        setEmployees(
          employeeList.filter(
            (user) =>
              user.role === "MAINTENANCE" &&
              user.is_active
          )
        );
      } else {
        // Maintenance employees do not need manager-only data.
        setAssets([]);
        setEmployees([]);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to load maintenance data. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (currentRole === null) {
      return;
    }

    if (currentRole === "MANAGER" || currentRole === "MAINTENANCE") {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [currentRole]);

  const selectedRoomId = room ? Number(room) : null;

  const filteredAssets = assets.filter(
    (item) =>
      item.room === null ||
      item.room === selectedRoomId
  );

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isManager) {
      setError("You do not have permission to create maintenance tickets.");
      return;
    }

    try {
      setCreating(true);
      setError("");
      setSuccess("");

      await apiFetch("/maintenance/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          asset: asset ? Number(asset) : null,
          skill: skill ? Number(skill) : null,
          assigned_to: assignedTo ? Number(assignedTo) : null,
          title,
          description,
          priority,
        }),
      });

      setRoom("");
      setAsset("");
      setSkill("");
      setAssignedTo("");
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setShowCreateForm(false);
      setSuccess("Maintenance ticket created successfully.");

      await loadData();
    } catch (err) {
      console.error(err);
      setError("Failed to create maintenance ticket.");
    } finally {
      setCreating(false);
    }
  }

  async function handleStart(id: number) {
    if (!hasPageAccess) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await apiFetch(`/maintenance/${id}/start/`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket started.");
      await loadData();
    } catch (err) {
      console.error(err);
      setError("Failed to start maintenance ticket.");
    }
  }

  async function handleResolve(id: number) {
    if (!hasPageAccess) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await apiFetch(`/maintenance/${id}/resolve/`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket resolved.");
      await loadData();
    } catch (err) {
      console.error(err);
      setError("Failed to resolve maintenance ticket.");
    }
  }

  async function handleClose(id: number) {
    if (!isManager) {
      setError("Only the manager can close maintenance tickets.");
      return;
    }

    try {
      setError("");
      setSuccess("");

      await apiFetch(`/maintenance/${id}/close/`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket closed.");
      await loadData();
    } catch (err) {
      console.error(err);
      setError("Failed to close maintenance ticket.");
    }
  }

  const activeTickets = tickets.filter(
    (ticket) =>
      ticket.status === "OPEN" ||
      ticket.status === "IN_PROGRESS" ||
      ticket.status === "RESOLVED"
  );

  const historyTickets = tickets.filter(
    (ticket) => ticket.status === "CLOSED"
  );

  const displayedTickets = useMemo(() => {
    const source =
      activeTab === "ACTIVE"
        ? activeTickets
        : historyTickets;

    return source.filter((ticket) => {
      const matchesRoom =
        !roomFilter ||
        String(ticket.room) === roomFilter;

      const matchesAsset =
        !assetFilter ||
        String(ticket.asset) === assetFilter;const matchesDate =
        !dateFilter ||
        (
          activeTab === "ACTIVE"
            ? ticket.created_at.startsWith(dateFilter)
            : ticket.resolved_at?.startsWith(dateFilter)
        );

      return matchesRoom && matchesAsset && matchesDate;
    });
  }, [
    activeTab,
    tickets,
    roomFilter,
    assetFilter,
    dateFilter,
  ]);

  const hasFilters =
    Boolean(roomFilter) ||
    Boolean(assetFilter) ||
    Boolean(dateFilter);

  function clearFilters() {
    setRoomFilter("");
    setAssetFilter("");
    setDateFilter("");
  }

  // The asset filter uses assets referenced by the loaded tickets.
  // This also works for Maintenance employees without calling /assets/.
  const filterAssets = useMemo(() => {
    return Array.from(
      new Map(
        tickets
          .filter((ticket) => ticket.asset !== null)
          .map((ticket) => [
            ticket.asset,
            {
              id: ticket.asset as number,
              name: ticket.asset_name,
            },
          ])
      ).values()
    );
  }, [tickets]);

  function formatDateTime(value: string | null) {
    if (!value) {
      return "-";
    }

    return new Date(value).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading || currentRole === null) {
    return (
      <main className="p-6">
        <p className="text-sm text-slate-500">
          Loading maintenance data...
        </p>
      </main>
    );
  }

  if (!hasPageAccess) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-semibold text-slate-900">
          Maintenance
        </h1>

        <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          You do not have permission to access this page.
        </div>
      </main>
    );
  }

  return (
    <main className="p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Maintenance
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {isManager
              ? "Manage hotel maintenance tickets."
              : "View and work on your assigned maintenance tickets."}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((current) => !current);
              setError("");
              setSuccess("");
            }}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            {showCreateForm
              ? "Close Form"
              : "+ New Maintenance Ticket"}
          </button>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Create Ticket: Manager only */}
      {isManager && showCreateForm && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Create Maintenance Ticket
          </h2>

          <form
            onSubmit={handleCreate}
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Room
              </label>

              <select
                value={room}
                onChange={(e) => {setRoom(e.target.value);
                  setAsset("");
                }}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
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
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Asset
              </label>

              <select
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">No specific asset</option>

                {filteredAssets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Maintenance Skill
              </label>

              <select
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select skill</option>

                {skills.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Assign To
              </label>

              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select employee</option>

                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name} {employee.last_name} (
                    {employee.username})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="e.g. AC not working"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Priority
              </label>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Description
              </label><textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                rows={4}
                placeholder="Describe the maintenance problem..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="flex gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Ticket"}
              </button>

              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("ACTIVE")}
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "ACTIVE"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Active
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {activeTickets.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("HISTORY")}
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "HISTORY"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          History
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {historyTickets.length}
          </span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowFilters((current) => !current)}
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
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Room
                </label>

                <select
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">All Rooms</option>

                  {rooms.map((item) => (
                    <option key={item.id} value={item.id}>
                      Room {item.number}
                    </option>
                  ))}
                </select>
              </div><div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Asset
                </label>

                <select
                  value={assetFilter}
                  onChange={(e) => setAssetFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">All Assets</option>

                  {filterAssets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Date
                </label>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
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

      {/* Tickets */}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      ) : (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            {displayedTickets.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                {hasFilters
                  ? "No maintenance tickets match the selected filters."
                  : activeTab === "ACTIVE"
                    ? "No active maintenance tickets found."
                    : "No maintenance history found."}
              </div>
            ) : (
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
                      Asset
                    </th>
                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Skill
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
                      Created
                    </th>
                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      {activeTab === "ACTIVE" ? "Actions" : "Completed"}
                    </th>
                  </tr>
                </thead><tbody>
                  {displayedTickets.map((ticket) => (
                    <tr
                      key={ticket.id}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="px-4 py-4 text-sm text-slate-900">
                        Room {ticket.room_number}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-900">
                        {ticket.title}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {ticket.asset_name || "-"}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {ticket.skill_name || "-"}
                      </td>

                      <td className="px-4 py-4 text-sm">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            ticket.priority === "URGENT"
                              ? "bg-red-100 text-red-700"
                              : ticket.priority === "HIGH"
                                ? "bg-orange-100 text-orange-700"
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
                        {ticket.assigned_to_name || "Not assigned"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatDateTime(ticket.created_at)}
                      </td>

                      <td className="px-4 py-4">
                        {activeTab === "ACTIVE" ? (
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

                            {isManager && ticket.status === "RESOLVED" && (
                              <button
                                type="button"
                                onClick={() => handleClose(ticket.id)}
                                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Close
                              </button>
                            )}

                            {isMaintenance && ticket.status === "RESOLVED" && (<span className="whitespace-nowrap text-xs text-slate-500">
                                Awaiting manager closure
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="whitespace-nowrap text-sm text-slate-600">
                            {formatDateTime(ticket.resolved_at)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
    </main>
  );
}