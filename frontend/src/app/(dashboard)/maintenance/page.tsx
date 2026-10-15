"use client";

import {
  useCallback,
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
type UserRole = string;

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
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function isToday(value: string | null): boolean {
  if (!value) return false;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  const today = new Date();

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function formatDateTime(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatLabel(value: string) {
  return value.replace(/_/g, " ");
}

function priorityClass(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200";
    case "HIGH":
      return "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200";
    case "MEDIUM":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
    case "LOW":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function statusClass(status: string) {
  switch (status) {
    case "OPEN":
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
    case "IN_PROGRESS":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200";
    case "RESOLVED":
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200";
    case "CLOSED":
    case "CANCELLED":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default function MaintenancePage() {
  const { showGlobalError } = useGlobalError();

  const [currentRole, setCurrentRole] =
    useState<UserRole | null>(null);const [tickets, setTickets] =
    useState<MaintenanceTicket[]>([]);
  const [generalTasks, setGeneralTasks] =
    useState<GeneralTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [actionLoading, setActionLoading] =
    useState<string | null>(null);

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
    } catch {
      setCurrentRole("UNKNOWN");
      setLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (
      currentRole !== "MANAGER" &&
      currentRole !== "MAINTENANCE"
    ) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const requests = [
        apiFetch("/maintenance/"),
        apiFetch("/rooms/"),
        apiFetch("/users/maintenance-skills/"),
        isMaintenance ? apiFetch("/tasks/") : Promise.resolve([]),
      ] as const;

      const [
        ticketsData,
        roomsData,
        skillsData,
        tasksData,
      ] = await Promise.all(requests);

      setTickets(getList<MaintenanceTicket>(ticketsData));
      setRooms(getList<Room>(roomsData));
      setSkills(getList<Skill>(skillsData));

      setGeneralTasks(
        isMaintenance
          ? getList<GeneralTask>(tasksData)
          : []
      );

      if (isManager) {
        const [assetsData, employeesData] =
          await Promise.all([
            apiFetch("/assets/"),
            apiFetch("/users/"),
          ]);

        setAssets(getList<Asset>(assetsData));

        setEmployees(
          getList<Employee>(employeesData).filter(
            (employee) =>
              employee.role === "MAINTENANCE" &&
              employee.is_active
          )
        );
      } else {
        setAssets([]);
        setEmployees([]);
      }
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          "Failed to load maintenance data. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [currentRole, isManager, isMaintenance, showGlobalError]);

  useEffect(() => {
    if (currentRole === null) return;

    void loadData();
  }, [currentRole, loadData]);

  const selectedRoomId = room ? Number(room) : null;

  const availableAssets = useMemo(
    () =>
      assets.filter(
        (item) =>
          item.room === null ||
          item.room === selectedRoomId
      ),
    [assets, selectedRoomId]
  );

  const filterAssets = useMemo(() => {
    const uniqueAssets = new Map<number, string>();

    tickets.forEach((ticket) => {
      if (ticket.asset !== null) {
        uniqueAssets.set(ticket.asset, ticket.asset_name);
      }
    });return Array.from(uniqueAssets.entries()).map(
      ([id, name]) => ({ id, name })
    );
  }, [tickets]);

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
          title: title.trim(),
          description: description.trim(),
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
    } catch (error) {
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

  async function handleTicketAction(
    id: number,
    action: "start" | "resolve" | "close"
  ) {
    if (
      !hasPageAccess ||
      (action === "close" && !isManager)
    ) {
      return;
    }

    const actionKey = `maintenance-${id}`;

    try {
      setActionLoading(actionKey);
      setSuccess("");

      await apiFetch(`/maintenance/${id}/${action}/`, {
        method: "POST",
      });

      const messages = {
        start: "Maintenance ticket started.",
        resolve: "Maintenance ticket resolved.",
        close: "Maintenance ticket closed.",
      };

      setSuccess(messages[action]);

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          `Failed to ${action} maintenance ticket.`
        )
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleGeneralTaskAction(
    id: number,
    action: "start" | "complete"
  ) {
    if (!isMaintenance) return;

    const actionKey = `task-${id}`;

    try {
      setActionLoading(actionKey);
      setSuccess("");

      if (action === "start") {
        await apiFetch(`/tasks/${id}/`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "IN_PROGRESS",
          }),
        });
      } else {
        await apiFetch(`/tasks/${id}/complete/`, {
          method: "POST",
        });
      }

      setSuccess(
        action === "start"
          ? "Task started successfully."
          : "Task completed successfully."
      );

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          `Failed to ${action} task.`
        )
      );
    } finally {
      setActionLoading(null);
    }
  }

  const activeTickets = useMemo(
    () =>
      tickets.filter(
        (ticket) =>
          ticket.status === "OPEN" ||
          ticket.status === "IN_PROGRESS" ||
          ticket.status === "RESOLVED"
      ),
    [tickets]
  );

  const historyTickets = useMemo(
    () => tickets.filter((ticket) => ticket.status === "CLOSED"),
    [tickets]
  );

  const activeGeneralTasks = useMemo(
    () =>
      generalTasks.filter(
        (task) =>
          task.status === "PENDING" ||
          task.status === "IN_PROGRESS"
      ),
    [generalTasks]
  );

  const historyGeneralTasks = useMemo(
    () =>
      generalTasks.filter(
        (task) =>
          task.status === "COMPLETED" ||
          task.status === "CANCELLED"
      ),
    [generalTasks]
  );const activeItems = useMemo<DisplayTask[]>(
    () => [
      ...activeTickets.map((task) => ({
        kind: "MAINTENANCE" as const,
        task,
      })),
      ...activeGeneralTasks.map((task) => ({
        kind: "GENERAL" as const,
        task,
      })),
    ],
    [activeTickets, activeGeneralTasks]
  );

  const historyItems = useMemo<DisplayTask[]>(
    () => [
      ...historyTickets.map((task) => ({
        kind: "MAINTENANCE" as const,
        task,
      })),
      ...historyGeneralTasks.map((task) => ({
        kind: "GENERAL" as const,
        task,
      })),
    ],
    [historyTickets, historyGeneralTasks]
  );

  const displayedItems = useMemo(() => {
    const source =
      activeTab === "ACTIVE" ? activeItems : historyItems;

    return source.filter((item) => {
      const matchesRoom =
        !roomFilter ||
        (item.kind === "MAINTENANCE"
          ? String(item.task.room) === roomFilter
          : item.task.room_number ===
            rooms.find((r) => String(r.id) === roomFilter)?.number);

      const matchesAsset =
        !assetFilter ||
        String(item.task.asset ?? "") === assetFilter;

      const dateValue =
        activeTab === "ACTIVE"
          ? item.task.created_at
          : item.kind === "MAINTENANCE"
            ? item.task.resolved_at || item.task.created_at
            : item.task.completed_at || item.task.created_at;

      const matchesDate =
        !dateFilter || dateValue?.startsWith(dateFilter);

      return matchesRoom && matchesAsset && matchesDate;
    });
  }, [
    activeTab,
    activeItems,
    historyItems,
    roomFilter,
    assetFilter,
    dateFilter,
    rooms,
  ]);

  const pendingCount = useMemo(
    () =>
      tickets.filter((ticket) => ticket.status === "OPEN").length +
      activeGeneralTasks.filter((task) => task.status === "PENDING")
        .length,
    [tickets, activeGeneralTasks]
  );

  const inProgressCount = useMemo(
    () =>
      tickets.filter(
        (ticket) => ticket.status === "IN_PROGRESS"
      ).length +
      activeGeneralTasks.filter(
        (task) => task.status === "IN_PROGRESS"
      ).length,
    [tickets, activeGeneralTasks]
  );

  const resolvedCount = useMemo(
    () =>
      tickets.filter((ticket) => ticket.status === "RESOLVED")
        .length,
    [tickets]
  );

  const hasFilters = Boolean(
    roomFilter || assetFilter || dateFilter
  );

  function clearFilters() {
    setRoomFilter("");
    setAssetFilter("");
    setDateFilter("");
  }

  function resetCreateForm() {
    setRoom("");
    setAsset("");
    setSkill("");
    setAssignedTo("");
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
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
      ? item.task.completed_at || item.task.created_at
      : item.task.resolved_at || item.task.created_at;
  }

  if (loading || currentRole === null) {
    return (
      <main className="p-6">
        <div className="flex min-h-48 flex-col items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
          <p className="mt-3 text-sm text-slate-500">
            Loading maintenance data...
          </p>
        </div>
      </main>
    );
  }

  if (!hasPageAccess) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          Maintenance
        </h1><div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          You do not have permission to access this page.
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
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
              setShowCreateForm(true);
              setSuccess("");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <span className="text-lg leading-none">+</span>
            New Maintenance Ticket
          </button>
        )}
      </div>

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold">
            ✓
          </span>

          <p className="flex-1 pt-0.5">{success}</p>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success message"
            className="text-emerald-700 hover:text-emerald-900"
          >
            ×
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Open / Pending
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {pendingCount}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Waiting to be started
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
              ◷
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                In Progress
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {inProgressCount}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Currently being handled
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
              ↻
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Resolved / Awaiting Closure
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {resolvedCount}
              </p><p className="mt-1 text-xs text-slate-500">
                Awaiting manager closure
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
              ✓
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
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

          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "ACTIVE"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {activeItems.length}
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

          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "HISTORY"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {historyItems.length}
          </span>
        </button>
      </div>

      {/* Search & Filter — matching Rooms */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowFilters((previous) => !previous)}
          aria-expanded={showFilters}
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
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label
                  htmlFor="maintenance-room-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Room
                </label>

                <select
                  id="maintenance-room-filter"
                  value={roomFilter}
                  onChange={(event) =>
                    setRoomFilter(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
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
                <label
                  htmlFor="maintenance-asset-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Asset
                </label><select
                  id="maintenance-asset-filter"
                  value={assetFilter}
                  onChange={(event) =>
                    setAssetFilter(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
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
                <label
                  htmlFor="maintenance-date-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Date
                </label>

                <input
                  id="maintenance-date-filter"
                  type="date"
                  value={dateFilter}
                  onChange={(event) =>
                    setDateFilter(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {displayedItems.length}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-700">
                  {activeTab === "ACTIVE"
                    ? activeItems.length
                    : historyItems.length}
                </span>{" "}
                items
              </p>

              <div className="flex items-center gap-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tasks Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {displayedItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl text-slate-400">
              {activeTab === "ACTIVE" ? "✓" : "◷"}
            </div>

            <h2 className="mt-4 text-sm font-semibold text-slate-800">
              {hasFilters
                ? "No matching items"
                : activeTab === "ACTIVE"
                  ? "No active maintenance tickets or tasks"
                  : "No maintenance history"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {hasFilters
                ? "Try adjusting or clearing your filters."
                : activeTab === "ACTIVE"
                  ? "New tickets and assigned tasks will appear here."
                  : "Closed and completed items will appear here."}
            </p>{hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px]">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {[
                    "Room",
                    "Title",
                    "Asset",
                    "Skill",
                    "Priority",
                    "Status",
                    "Assigned To",
                    "Created",
                    activeTab === "ACTIVE" ? "Actions" : "Completed",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="whitespace-nowrap px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {displayedItems.map((item) => {
                  const isGeneral = item.kind === "GENERAL";

                  const rowKey = isGeneral
                    ? `general-${item.task.id}`
                    : `maintenance-${item.task.id}`;

                  const roomNumber =
                    item.kind === "GENERAL"
                      ? item.task.room_number
                        ? `Room ${item.task.room_number}`
                        : "—"
                      : `Room ${item.task.room_number}`;

                  const assetName = item.task.asset_name || "—";
                  const skillName = item.task.skill_name || "—";

                  const actionKey = isGeneral
                    ? `task-${item.task.id}`
                    : `maintenance-${item.task.id}`;

                  const rowActionLoading =
                    actionLoading === actionKey;

                  return (
                    <tr
                      key={rowKey}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-slate-700">
                        {roomNumber}
                      </td>

                      <td className="max-w-xs px-5 py-4">
                        <p
                          className="font-medium text-slate-900"
                          title={getTaskTitle(item)}
                        >
                          {getTaskTitle(item)}
                        </p>

                        {isGeneral && (
                          <span className="mt-1.5 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                            Review Task
                          </span>
                        )}

                        {getDescription(item) && (
                          <p
                            className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500"
                            title={getDescription(item)}
                          >
                            {getDescription(item)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {assetName}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {skillName}
                      </td><td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${priorityClass(
                            getPriority(item)
                          )}`}
                        >
                          {formatLabel(getPriority(item))}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(
                            getStatus(item)
                          )}`}
                        >
                          {formatLabel(getStatus(item))}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {getAssignedName(item)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                        {formatDateTime(getCreatedAt(item))}
                      </td>

                      <td className="px-5 py-4">
                        {activeTab === "ACTIVE" ? (
                          <div className="flex flex-wrap gap-2">
                            {isGeneral ? (
                              <>
                                {item.task.status === "PENDING" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleGeneralTaskAction(
                                        item.task.id,
                                        "start"
                                      )
                                    }
                                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {rowActionLoading
                                      ? "Processing..."
                                      : "Start"}
                                  </button>
                                )}

                                {item.task.status === "IN_PROGRESS" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleGeneralTaskAction(
                                        item.task.id,
                                        "complete"
                                      )
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {rowActionLoading
                                      ? "Processing..."
                                      : "Complete"}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                {item.task.status === "OPEN" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>void handleTicketAction(
                                        item.task.id,
                                        "start"
                                      )
                                    }
                                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {rowActionLoading
                                      ? "Processing..."
                                      : "Start"}
                                  </button>
                                )}

                                {item.task.status === "IN_PROGRESS" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleTicketAction(
                                        item.task.id,
                                        "resolve"
                                      )
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {rowActionLoading
                                      ? "Processing..."
                                      : "Resolve"}
                                  </button>
                                )}

                                {isManager &&
                                  item.task.status === "RESOLVED" && (
                                    <button
                                      type="button"
                                      disabled={rowActionLoading}
                                      onClick={() =>
                                        void handleTicketAction(
                                          item.task.id,
                                          "close"
                                        )
                                      }
                                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {rowActionLoading
                                        ? "Processing..."
                                        : "Close"}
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
          </div>
        )}

        {!loading && displayedItems.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-medium text-slate-700">
                {displayedItems.length}
              </span>{" "}
              items
            </p><p className="text-xs text-slate-400">
              {activeTab === "ACTIVE"
                ? "Active tickets and tasks"
                : "Maintenance and task history"}
            </p>
          </div>
        )}
      </section>

      {/* Create Maintenance Ticket Modal */}
      {isManager && showCreateForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !creating
            ) {
              setShowCreateForm(false);
              resetCreateForm();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="maintenance-modal-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h2
                  id="maintenance-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  New Maintenance Ticket
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter the maintenance details and assign an employee.
                </p>
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={() => {
                  setShowCreateForm(false);
                  resetCreateForm();
                }}
                aria-label="Close modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="max-h-[calc(100dvh-220px)] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="maintenance-room"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Room <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="maintenance-room"
                      value={room}
                      onChange={(event) => {
                        setRoom(event.target.value);
                        setAsset("");
                      }}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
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
                    <label
                      htmlFor="maintenance-asset"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Asset
                    </label>

                    <select
                      id="maintenance-asset"
                      value={asset}
                      onChange={(event) =>setAsset(event.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">No specific asset</option>

                      {availableAssets.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.code} — {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-skill"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Maintenance Skill
                    </label>

                    <select
                      id="maintenance-skill"
                      value={skill}
                      onChange={(event) =>
                        setSkill(event.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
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
                    <label
                      htmlFor="maintenance-assignee"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Assign To{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="maintenance-assignee"
                      value={assignedTo}
                      onChange={(event) =>
                        setAssignedTo(event.target.value)
                      }
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">Select employee</option>

                      {employees.map((employee) => (
                        <option
                          key={employee.id}
                          value={employee.id}
                        >
                          {`${employee.first_name} ${employee.last_name}`.trim()}{" "}
                          ({employee.username})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-title"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Title <span className="text-red-500">*</span>
                    </label>

                    <input
                      id="maintenance-title"
                      type="text"
                      value={title}
                      onChange={(event) =>
                        setTitle(event.target.value)
                      }
                      required
                      maxLength={200}
                      placeholder="e.g. AC not working"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    />
                  </div><div>
                    <label
                      htmlFor="maintenance-priority"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Priority
                    </label>

                    <select
                      id="maintenance-priority"
                      value={priority}
                      onChange={(event) =>
                        setPriority(event.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="maintenance-description"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Description{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <textarea
                    id="maintenance-description"
                    value={description}
                    onChange={(event) =>
                      setDescription(event.target.value)
                    }
                    required
                    rows={4}
                    placeholder="Describe the maintenance problem..."
                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setShowCreateForm(false);
                    resetCreateForm();
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Ticket"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}