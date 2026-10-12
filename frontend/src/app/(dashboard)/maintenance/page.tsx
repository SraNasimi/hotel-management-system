"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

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

interface GeneralTask {
  id: number;
  title: string;
  description: string;
  room_number: string | null;
  asset: number | null;
  asset_name: string | null;
  skill: number | null;
  skill_name: string | null;
  assigned_to: number | null;
  assigned_to_name: string | null;
  priority: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}

type DisplayTask =
  | {
    kind: "MAINTENANCE";
    task: MaintenanceTicket;
  }
  | {
    kind: "GENERAL";
    task: GeneralTask;
  };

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

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  return error instanceof Error && error.message
    ? error.message
    : fallback;
}

export default function MaintenancePage() {
  const { showGlobalError } = useGlobalError();

  const [currentRole, setCurrentRole] =
    useState<UserRole | null>(null);

  const [tickets, setTickets] =
    useState<MaintenanceTicket[]>([]);
  const [generalTasks, setGeneralTasks] =
    useState<GeneralTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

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
    } catch (error) {
      console.error("Failed to read the access token:", error);
      setCurrentRole("UNKNOWN");
      setLoading(false);
    }

  }, []);

  async function loadData() {
    if (!hasPageAccess) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const ticketRequest = apiFetch("/maintenance/");
      const roomRequest = apiFetch("/rooms/");
      const skillRequest = apiFetch(
        "/users/maintenance-skills/"
      ); const taskRequest = isMaintenance
        ? apiFetch("/tasks/")
        : Promise.resolve([]);

      const [
        ticketsData,
        roomsData,
        skillsData,
        tasksData,
      ] = await Promise.all([
        ticketRequest,
        roomRequest,
        skillRequest,
        taskRequest,
      ]);

      setTickets(getList<MaintenanceTicket>(ticketsData));
      setRooms(getList<Room>(roomsData));
      setSkills(getList<Skill>(skillsData));

      if (isMaintenance) {
        setGeneralTasks(getList<GeneralTask>(tasksData));
      } else {
        setGeneralTasks([]);
      }

      if (isManager) {
        const [assetsData, employeesData] =
          await Promise.all([
            apiFetch("/assets/"),
            apiFetch("/users/"),
          ]);

        setAssets(getList<Asset>(assetsData));

        const employeeList =
          getList<Employee>(employeesData);

        setEmployees(
          employeeList.filter(
            (user) =>
              user.role === "MAINTENANCE" &&
              user.is_active
          )
        );
      } else {
        setAssets([]);
        setEmployees([]);
      }
    } catch (error) {
      console.error("Maintenance page load failed:", error);

      showGlobalError(
        getErrorMessage(
          error,
          "Failed to load maintenance data. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }

  }

  useEffect(() => {
    if (currentRole === null) {
      return;
    }

    if (
      currentRole === "MANAGER" ||
      currentRole === "MAINTENANCE"
    ) {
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

  async function handleCreate(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!isManager) {
      showGlobalError(
        "You do not have permission to create maintenance tickets."
      );
      return;
    }

    try {
      setCreating(true);
      setSuccess("");

      await apiFetch("/maintenance/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          asset: asset ? Number(asset) : null,
          skill: skill ? Number(skill) : null,
          assigned_to: assignedTo
            ? Number(assignedTo)
            : null,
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

      setSuccess(
        "Maintenance ticket created successfully."
      );

      await loadData();
    } catch (error) {
      console.error("Failed to create maintenance ticket:", error);

      showGlobalError(
        getErrorMessage(
          error,
          "Failed to create maintenance ticket."
        )
      );
    } finally {
      setCreating(false);
    }

  }

  async function handleStart(id: number) {
    if (!hasPageAccess) {
      return;
    }

    try {
      setSuccess("");

      await apiFetch(`/maintenance/${id}/start/`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket started.");

      await loadData();
    } catch (error) {
      console.error("Failed to start maintenance ticket:", error);

      showGlobalError(
        getErrorMessage(
          error,
          "Failed to start maintenance ticket."
        )
      );
    }

  }

  async function handleResolve(id: number) {
    if (!hasPageAccess) {
      return;
    }

    try {
      setSuccess("");

      await apiFetch(`/maintenance/${id} / resolve /`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket resolved.");

      await loadData();
    } catch (error) {
      console.error("Failed to resolve maintenance ticket:", error);

      showGlobalError(
        getErrorMessage(
          error,
          "Failed to resolve maintenance ticket."
        )
      );
    }

  }

  async function handleClose(id: number) {
    if (!isManager) {
      showGlobalError(
        "Only the manager can close maintenance tickets."
      );
      return;
    }

    try {
      setSuccess("");

      await apiFetch(`/maintenance/${id} / close /`, {
        method: "POST",
      });

      setSuccess("Maintenance ticket closed.");

      await loadData();
    } catch (error) {
      console.error("Failed to close maintenance ticket:", error);

      showGlobalError(
        getErrorMessage(
          error,
          "Failed to close maintenance ticket."
        )
      );
    }

  }// Start a general task created through Reviews.
  async function handleStartGeneralTask(id: number) {
    if (!isMaintenance) {
      return;
    }

    try {
      setSuccess("");

      await apiFetch(`/tasks/${id} /`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "IN_PROGRESS",
        }),
      });

      setSuccess("Task started successfully.");

      await loadData();
    } catch (error) {
      console.error("Failed to start task:", error);

      showGlobalError(
        getErrorMessage(error, "Failed to start task.")
      );
    }

  }

  // Complete the same general Task record.
  async function handleCompleteGeneralTask(id: number) {
    if (!isMaintenance) {
      return;
    }

    try {
      setSuccess("");

      await apiFetch(`/tasks/${id} / complete /`, {
        method: "POST",
      });

      setSuccess("Task completed successfully.");

      await loadData();
    } catch (error) {
      console.error("Failed to complete task:", error);

      showGlobalError(
        getErrorMessage(error, "Failed to complete task.")
      );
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

  const activeGeneralTasks = generalTasks.filter(
    (task) =>
      task.status === "PENDING" ||
      task.status === "IN_PROGRESS"
  );

  const historyGeneralTasks = generalTasks.filter(
    (task) =>
      task.status === "COMPLETED" ||
      task.status === "CANCELLED"
  );

  const activeItems: DisplayTask[] = [
    ...activeTickets.map((task) => ({
      kind: "MAINTENANCE" as const,
      task,
    })),
    ...activeGeneralTasks.map((task) => ({
      kind: "GENERAL" as const,
      task,
    })),
  ];

  const historyItems: DisplayTask[] = [
    ...historyTickets.map((task) => ({
      kind: "MAINTENANCE" as const,
      task,
    })),
    ...historyGeneralTasks.map((task) => ({
      kind: "GENERAL" as const,
      task,
    })),
  ];

  const displayedItems = useMemo(() => {
    const source =
      activeTab === "ACTIVE"
        ? activeItems
        : historyItems;

    return source.filter((item) => {
      const matchesRoom =
        !roomFilter ||
        (
          item.kind === "MAINTENANCE" &&
          String(item.task.room) === roomFilter
        );

      const matchesAsset =
        !assetFilter ||
        (
          item.kind === "MAINTENANCE" &&
          String(item.task.asset) === assetFilter
        );

      const matchesDate = !dateFilter
        ? true
        : item.kind === "MAINTENANCE"
          ? activeTab === "ACTIVE"
            ? item.task.created_at.startsWith(dateFilter)
            : Boolean(
              item.task.resolved_at?.startsWith(dateFilter)
            )
          : activeTab === "ACTIVE"
            ? item.task.created_at.startsWith(dateFilter)
            : Boolean(
              item.task.completed_at?.startsWith(dateFilter)
            );

      return matchesRoom && matchesAsset && matchesDate;
    });

  }, [
    activeTab,
    tickets,
    generalTasks,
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

  function getTaskTitle(item: DisplayTask) {
    return item.task.title;
  }

  function getAssignedName(item: DisplayTask) {
    return item.task.assigned_to_name || "Not assigned";
  }

  function getDescription(item: DisplayTask) {
    return item.task.description;
  }

  function getPriority(item: DisplayTask) {
    return item.task.priority;
  }

  function getStatus(item: DisplayTask) {
    return item.task.status;
  }

  function getCreatedAt(item: DisplayTask) {
    return item.task.created_at;
  }

  function getHistoryDate(item: DisplayTask) {
    return item.kind === "GENERAL"
      ? item.task.completed_at
      : item.task.resolved_at;
  } if (loading || currentRole === null) {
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
              : "View and work on your assigned maintenance tickets and tasks."}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((current) => !current);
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

      {success && (
        <div
          role="status"
          className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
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
                onChange={(event) => {
                  setRoom(event.target.value);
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
                onChange={(event) => setAsset(event.target.value)}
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
                onChange={(event) => setSkill(event.target.value)}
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
                onChange={(event) => setAssignedTo(event.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select employee</option>{employees.map((employee) => (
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
                onChange={(event) => setTitle(event.target.value)}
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
                onChange={(event) => setPriority(event.target.value)}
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
              </label>

              <textarea
                value={description}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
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
          className={`border - b - 2 px-4 py-3 text-sm font-medium transition ${activeTab === "ACTIVE"
            ? "border-slate-900 text-slate-900"
            : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
        >
          Active
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {activeTickets.length + activeGeneralTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("HISTORY")}
          className={`border - b - 2 px-4 py-3 text-sm font-medium transition ${activeTab === "HISTORY"
            ? "border-slate-900 text-slate-900"
            : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
        >
          History
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
            {historyTickets.length + historyGeneralTasks.length}
          </span>
        </button>
      </div >

      {/* Search & Filter */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white" >
        <button
          type="button"
          onClick={() => setShowFilters((current) => !current)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              🔍 Search & Filter
            </span>{hasFilters && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                Active
              </span>
            )}
          </div>

          <span className="text-sm text-slate-400">
            {showFilters ? "⌃" : "⌄"}
          </span>
        </button>

        {
          showFilters && (
            <div className="border-t border-slate-100 px-5 py-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Room
                  </label>

                  <select
                    value={roomFilter}
                    onChange={(event) =>
                      setRoomFilter(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">All Rooms</option>

                    {rooms.map((item) => (
                      <option key={item.id} value={item.id}>
                        Room {item.number}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Asset
                  </label>

                  <select
                    value={assetFilter}
                    onChange={(event) =>
                      setAssetFilter(event.target.value)
                    }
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
                    onChange={(event) =>
                      setDateFilter(event.target.value)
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
          )
        }
      </div >

      {/* Shared table for maintenance tickets and general tasks */}
      {
        loading ? (
          <p className="mt-6 text-sm text-slate-500">
            Loading...
          </p>
        ) : (
          <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              {displayedItems.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  {hasFilters
                    ? "No tasks match the selected filters."
                    : activeTab === "ACTIVE"
                      ? "No active maintenance tickets or tasks found."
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
                        Title</th>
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
                  </thead>

                  <tbody>
                    {displayedItems.map((item) => {
                      const isGeneral = item.kind === "GENERAL";

                      const rowKey = isGeneral
                        ? `general-${item.task.id}`
                        : `maintenance-${item.task.id}`;

                      const roomNumber =
                        item.kind === "GENERAL"
                          ? item.task.room_number
                            ? `Room ${item.task.room_number}`
                            : "-"
                          : `Room ${item.task.room_number}`;

                      const assetName = item.task.asset_name || "-";
                      const skillName = item.task.skill_name || "-";

                      return (
                        <tr
                          key={rowKey}
                          className="border-b border-slate-100 last:border-b-0"
                        >
                          <td className="px-4 py-4 text-sm text-slate-900">
                            {roomNumber}
                          </td>

                          <td className="px-4 py-4 text-sm text-slate-900">
                            <div className="font-medium">
                              {getTaskTitle(item)}
                            </div>

                            {isGeneral && (
                              <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                                Review Task
                              </span>
                            )}

                            {isGeneral && item.task.description && (
                              <p className="mt-1 max-w-xs text-xs text-slate-500">
                                {getDescription(item)}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-4 text-sm text-slate-600">
                            {assetName}
                          </td>

                          <td className="px-4 py-4 text-sm text-slate-600">
                            {skillName}
                          </td>

                          <td className="px-4 py-4 text-sm">
                            <span
                              className={`rounded - full px-2.5 py-1 text-xs font-medium ${getPriority(item) === "URGENT"
                                  ? "bg-red-100 text-red-700"
                                  : getPriority(item) === "HIGH"
                                    ? "bg-orange-100 text-orange-700"
                                    : getPriority(item) === "MEDIUM"
                                      ? "bg-yellow-100 text-yellow-700"
                                      : "bg-green-100 text-green-700"
                                }`}
                            >
                              {getPriority(item)}
                            </span>
                          </td>

                          <td className="px-4 py-4 text-sm text-slate-600">
                            {getStatus(item)}
                          </td>

                          <td className="px-4 py-4 text-sm text-slate-600">
                            {getAssignedName(item)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                            {formatDateTime(getCreatedAt(item))}
                          </td>

                          <td className="px-4 py-4">
                            {activeTab === "ACTIVE" ? (
                              <div className="flex flex-wrap gap-2">
                                {isGeneral ? (
                                  <>
                                    {item.task.status === "PENDING" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleStartGeneralTask(item.task.id)
                                        }
                                        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                                      >
                                        Start
                                      </button>
                                    )}

                                    {item.task.status === "IN_PROGRESS" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleCompleteGeneralTask(item.task.id)
                                        }
                                        className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                                      >
                                        Complete
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    {item.task.status === "OPEN" && (
                                      <button
                                        type="button"
                                        onClick={() => handleStart(item.task.id)}
                                        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                                      >
                                        Start
                                      </button>
                                    )}

                                    {item.task.status === "IN_PROGRESS" && (
                                      <button
                                        type="button"
                                        onClick={() => handleResolve(item.task.id)}
                                        className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                                      >
                                        Resolve
                                      </button>
                                    )}{isManager &&
                                      item.task.status === "RESOLVED" && (
                                        <button
                                          type="button"
                                          onClick={() => handleClose(item.task.id)}
                                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                        >
                                          Close
                                        </button>
                                      )}

                                    {isMaintenance &&
                                      item.task.status === "RESOLVED" && (
                                        <span className="whitespace-nowrap text-xs text-slate-500">
                                          Awaiting manager closure
                                        </span>
                                      )}
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="whitespace-nowrap text-sm text-slate-600">
                                {formatDateTime(getHistoryDate(item))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );

                    })}

                  </tbody>
                </table>
              )}
            </div>
          </section >
        )
      }
    </main >

  );
}