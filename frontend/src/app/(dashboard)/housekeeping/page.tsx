"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Room {
  id: number;
  number: string;
  is_active: boolean;
}

interface Employee {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

interface CurrentUser {
  id: number;
  username: string;
  role: string;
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

interface GeneralTask {
  id: number;
  title: string;
  description: string;
  assigned_to: number | null;
  assigned_to_name: string | null;
  priority: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}

interface ListResponse<T> {
  results?: T[];
}

type DisplayTask =
  | {
      kind: "HOUSEKEEPING";
      task: HousekeepingTask;
    }
  | {
      kind: "GENERAL";
      task: GeneralTask;
    };

type HousekeepingTab = "ACTIVE" | "HISTORY";

function getList<T>(data: T[] | ListResponse<T>): T[] {
  if (Array.isArray(data)) {
    return data;
  }

  return Array.isArray(data?.results) ? data.results : [];
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function getStatusClass(status: string) {
  switch (status) {
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";

    case "IN_PROGRESS":
      return "bg-blue-50 text-blue-700 ring-1 ring-blue-200";

    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";

    case "CANCELLED":
      return "bg-slate-100 text-slate-600 ring-1 ring-slate-200";

    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  }
}

function getPriorityClass(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-red-50 text-red-700";

    case "HIGH":
      return "bg-orange-50 text-orange-700";

    case "MEDIUM":
      return "bg-amber-50 text-amber-700";

    case "LOW":
      return "bg-slate-100 text-slate-600";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

function getEmployeeName(employee: Employee) {
  const fullName = `${employee.first_name} ${employee.last_name}`.trim();

  return fullName || employee.username;
}

export default function HousekeepingPage() {
  const { showGlobalError } = useGlobalError();

  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [generalTasks, setGeneralTasks] = useState<GeneralTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomError, setRoomError] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [userRole, setUserRole] = useState("");
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [room, setRoom] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [notes, setNotes] = useState("");

  const [checklistTitle, setChecklistTitle] = useState("");
  const [selectedTask, setSelectedTask] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<HousekeepingTab>("ACTIVE");

  const [showFilters, setShowFilters] = useState(false);
  const [roomFilter, setRoomFilter] = useState("");
  const [assignedToFilter, setAssignedToFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // اعمال فیلتر وضعیت وظایف هنگام ورود از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedStatus = params.get("status");

    if (requestedStatus === "PENDING") {
      setStatusFilter("PENDING");
      setActiveTab("ACTIVE");
      setShowFilters(true);
    }
  }, []);

  const isManager = userRole === "MANAGER";
  const isHousekeeping = userRole === "HOUSEKEEPING";

  const hasFilters = Boolean(
    roomFilter || assignedToFilter || dateFilter || statusFilter,
  );

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [tasksData, roomsData, currentUserData] = await Promise.all([
        apiFetch("/housekeeping/"),
        apiFetch("/rooms/"),
        apiFetch("/users/me/"),
      ]);

      const currentUser = currentUserData as CurrentUser;

      setUserRole(currentUser.role);
      setCurrentUserId(currentUser.id);
      setTasks(getList<HousekeepingTask>(tasksData));
      setRooms(getList<Room>(roomsData));

      if (currentUser.role === "HOUSEKEEPING") {
        const generalTasksData = await apiFetch("/tasks/");

        setGeneralTasks(getList<GeneralTask>(generalTasksData));
      } else {
        setGeneralTasks([]);
      }

      if (currentUser.role === "MANAGER") {
        try {
          const usersData = await apiFetch("/users/");
          const users = getList<Employee>(usersData);

          setEmployees(
            users.filter(
              (employee) =>
                employee.role === "HOUSEKEEPING" && employee.is_active,
            ),
          );
        } catch (usersError) {
          console.error("Failed to load employee directory:", usersError);

          setEmployees([]);

          showGlobalError(
            getErrorMessage(
              usersError,
              "Failed to load housekeeping employees.",
            ),
          );
        }
      } else {
        setEmployees([]);
      }
    } catch (loadError) {
      console.error("Housekeeping page load failed:", loadError);

      showGlobalError(
        getErrorMessage(loadError, "Failed to load housekeeping data."),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room) {
      setRoomError("Please select a room.");
      return;
    }

    setRoomError("");

    if (!isManager) {
      setError("Only managers can create housekeeping tasks.");
      return;
    }

    try {
      setError("");
      setSuccess("");
      setActionLoading("CREATE");

      await apiFetch("/housekeeping/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          assigned_to: assignedTo ? Number(assignedTo) : null,
          notes: notes.trim(),
        }),
      });

      setRoom("");
      setAssignedTo("");
      setNotes("");
      setShowForm(false);

      setSuccess("Housekeeping task created successfully.");

      await loadData();
    } catch (createError) {
      console.error("Failed to create housekeeping task:", createError);

      showGlobalError(
        getErrorMessage(createError, "Failed to create housekeeping task."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleStartTask(id: number) {
    try {
      setError("");
      setSuccess("");
      setActionLoading(`HOUSEKEEPING-${id}`);

      await apiFetch(`/housekeeping/${id}/start/`, {
        method: "POST",
      });

      setSuccess("Housekeeping task started.");

      await loadData();
    } catch (startError) {
      console.error("Failed to start housekeeping task:", startError);

      showGlobalError(
        getErrorMessage(startError, "Failed to start housekeeping task."),
      );
    } finally {
      setActionLoading(null);
    }
  }
  async function handleCompleteTask(id: number) {
    try {
      setError("");
      setSuccess("");
      setActionLoading(`HOUSEKEEPING-${id}`);

      await apiFetch(`/housekeeping/${id}/complete/`, {
        method: "POST",
      });

      setSuccess("Housekeeping task completed.");

      await loadData();
    } catch (completeError) {
      console.error("Failed to complete housekeeping task:", completeError);

      showGlobalError(
        getErrorMessage(completeError, "Failed to complete housekeeping task."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleStartGeneralTask(id: number) {
    try {
      setError("");
      setSuccess("");
      setActionLoading(`GENERAL-${id}`);

      await apiFetch(`/tasks/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "IN_PROGRESS",
        }),
      });

      setSuccess("Assigned task started.");

      await loadData();
    } catch (startError) {
      console.error("Failed to start assigned task:", startError);

      showGlobalError(
        getErrorMessage(startError, "Failed to start assigned task."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCompleteGeneralTask(id: number) {
    try {
      setError("");
      setSuccess("");
      setActionLoading(`GENERAL-${id}`);

      await apiFetch(`/tasks/${id}/complete/`, {
        method: "POST",
      });

      setSuccess("Assigned task completed.");

      await loadData();
    } catch (completeError) {
      console.error("Failed to complete assigned task:", completeError);

      showGlobalError(
        getErrorMessage(completeError, "Failed to complete assigned task."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleAddChecklist(taskId: number) {
    if (!isManager) {
      setError("Only managers can add checklist items.");
      return;
    }

    if (!checklistTitle.trim()) {
      setError("Please enter a checklist item title.");
      return;
    }

    try {
      setError("");
      setSuccess("");
      setActionLoading(`CHECKLIST-${taskId}`);

      await apiFetch(`/housekeeping/${taskId}/checklist/`, {
        method: "POST",
        body: JSON.stringify({
          title: checklistTitle.trim(),
        }),
      });

      setChecklistTitle("");
      setSelectedTask(null);

      setSuccess("Checklist item added successfully.");

      await loadData();
    } catch (checklistError) {
      console.error("Failed to add checklist item:", checklistError);

      showGlobalError(
        getErrorMessage(checklistError, "Failed to add checklist item."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleToggleChecklist(
    taskId: number,
    itemId: number,
    isCompleted: boolean,
  ) {
    try {
      setError("");
      setSuccess("");
      setActionLoading(`CHECKLIST-ITEM-${itemId}`);

      const action = isCompleted ? "uncomplete" : "complete";

      await apiFetch(`/housekeeping/${taskId}/checklist/${itemId}/${action}/`, {
        method: "POST",
      });

      setSuccess(
        isCompleted
          ? "Checklist item marked as incomplete."
          : "Checklist item completed.",
      );

      await loadData();
    } catch (checklistError) {
      console.error("Failed to update checklist item:", checklistError);

      showGlobalError(
        getErrorMessage(checklistError, "Failed to update checklist item."),
      );
    } finally {
      setActionLoading(null);
    }
  }

  const allDisplayTasks = useMemo<DisplayTask[]>(() => {
    const housekeepingRows: DisplayTask[] = tasks.map((task) => ({
      kind: "HOUSEKEEPING",
      task,
    }));

    const generalRows: DisplayTask[] = generalTasks.map((task) => ({
      kind: "GENERAL",
      task,
    }));

    return [...housekeepingRows, ...generalRows];
  }, [tasks, generalTasks]);
  const activeTasks = useMemo(
    () =>
      allDisplayTasks.filter(
        ({ task }) =>
          task.status === "PENDING" || task.status === "IN_PROGRESS",
      ),
    [allDisplayTasks],
  );

  const historyTasks = useMemo(() => {
    return allDisplayTasks
      .filter(({ task }) => {
        const isHistory =
          task.status === "COMPLETED" || task.status === "CANCELLED";

        if (!isHistory) return false;

        // محدود کردن تاریخچه کارمند خانه‌داری به وظایف قبلاً اختصاص‌یافته به خودش
        if (userRole === "HOUSEKEEPING") {
          return task.assigned_to === currentUserId;
        }

        return true;
      })
      .sort((a, b) => {
        const dateA = new Date(
          a.task.completed_at || a.task.created_at,
        ).getTime();

        const dateB = new Date(
          b.task.completed_at || b.task.created_at,
        ).getTime();

        // جدیدترین رویداد ابتدا نمایش داده شود
        return dateB - dateA || b.task.id - a.task.id;
      });
  }, [allDisplayTasks, userRole, currentUserId]);

  const displayedTasks = useMemo(() => {
    const source = activeTab === "ACTIVE" ? activeTasks : historyTasks;

    return source.filter((item) => {
      const task = item.task;

      const matchesRoom =
        !roomFilter ||
        (item.kind === "HOUSEKEEPING" && String(item.task.room) === roomFilter);

      const matchesAssignedTo =
        !assignedToFilter ||
        (item.kind === "HOUSEKEEPING" &&
          String(task.assigned_to) === assignedToFilter);

      const dateToCheck =
        activeTab === "ACTIVE"
          ? task.created_at
          : task.completed_at || task.created_at;

      const matchesDate = !dateFilter || dateToCheck.startsWith(dateFilter);

      // فیلتر وضعیت روی هر دو نوع وظیفه اعمال می‌شود
      const matchesStatus = !statusFilter || task.status === statusFilter;

      return matchesRoom && matchesAssignedTo && matchesDate && matchesStatus;
    });
  }, [
    activeTab,
    activeTasks,
    historyTasks,
    roomFilter,
    assignedToFilter,
    dateFilter,
    statusFilter,
  ]);
  const totalPages = Math.max(1, Math.ceil(displayedTasks.length / pageSize));

  const paginatedTasks = displayedTasks.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const startItem =
    displayedTasks.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endItem = Math.min(currentPage * pageSize, displayedTasks.length);
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, roomFilter, assignedToFilter, dateFilter, statusFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const completedTodayCount = useMemo(() => {
    const today = new Date().toLocaleDateString("en-CA");

    // شمارش وظایف تکمیل‌شده امروز از هر دو نوع وظیفه
    return allDisplayTasks.filter(
      ({ task }) =>
        task.status === "COMPLETED" &&
        task.completed_at &&
        new Date(task.completed_at).toLocaleDateString("en-CA") === today,
    ).length;
  }, [allDisplayTasks]);

  function clearFilters() {
    setRoomFilter("");
    setAssignedToFilter("");
    setDateFilter("");
    setStatusFilter("");

    // حذف فیلترهای ارسالی از داشبورد از آدرس صفحه
    window.history.replaceState({}, "", window.location.pathname);
  }

  function getTaskPriority(item: DisplayTask) {
    return item.kind === "GENERAL" ? item.task.priority : null;
  }

  function getTaskDescription(item: DisplayTask) {
    return item.kind === "GENERAL" ? item.task.description : item.task.notes;
  }

  function getTaskTitle(item: DisplayTask) {
    return item.kind === "GENERAL"
      ? item.task.title
      : `Room ${item.task.room_number}`;
  }

  function getAssignedName(item: DisplayTask) {
    return item.task.assigned_to_name || "Not assigned";
  }

  return (
    <main className="min-h-full bg-slate-50/50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">Hotel Operations</p>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Housekeeping
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {isHousekeeping
                ? "View and manage your assigned tasks."
                : "Manage room cleaning tasks and checklists."}
            </p>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={() => {
                setShowForm((current) => !current);
                setError("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
            >
              <span className="text-lg leading-none">
                {showForm ? "−" : "+"}
              </span>
              {showForm ? "Cancel" : "Add Task"}
            </button>
          )}
        </div>

        {/* Summary Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Pending Tasks
                </p>

                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {
                    activeTasks.filter(({ task }) => task.status === "PENDING")
                      .length
                  }
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-xl">
                ◷
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  In Progress
                </p>

                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {
                    activeTasks.filter(
                      ({ task }) => task.status === "IN_PROGRESS",
                    ).length
                  }
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-xl">
                ↻
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Completed Today
                </p>

                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {completedTodayCount}
                </p>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-xl">
                ✓
              </div>
            </div>
          </div>
        </div>

        {/* Create Form */}
        {/* Create Task Modal */}
        {isManager && showForm && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowForm(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="housekeeping-modal-title"
              className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2
                    id="housekeeping-modal-title"
                    className="text-lg font-semibold text-slate-900"
                  >
                    New Housekeeping Task
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Assign a room and optionally select an employee.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setRoomError("");
                  }}
                  aria-label="Close modal"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleCreateTask}>
                <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                  <div>
                    <label
                      htmlFor="housekeeping-room"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Room <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="housekeeping-room"
                      value={room}
                      onChange={(event) => {
                        setRoom(event.target.value);
                        setRoomError("");
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">Select room</option>

                      {rooms
                        .filter((item) => item.is_active)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            Room {item.number}
                          </option>
                        ))}
                    </select>
                    {roomError && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">
                        {roomError}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="housekeeping-assignee"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Assign To
                    </label>

                    <select
                      id="housekeeping-assignee"
                      value={assignedTo}
                      onChange={(event) => setAssignedTo(event.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">Not assigned</option>

                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {getEmployeeName(employee)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="housekeeping-notes"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Notes
                    </label>

                    <textarea
                      id="housekeeping-notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Cleaning notes..."
                      rows={3}
                      className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    />
                  </div>
                </div>
                {/* Modal Footer */}
                <div className="flex flex-col-reverse gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setRoom("");
                      setAssignedTo("");
                      setNotes("");
                      setError("");
                      setRoomError("");
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={actionLoading === "CREATE"}
                    className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {actionLoading === "CREATE" ? "Creating..." : "Create Task"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Local Messages */}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 flex items-center gap-2 border-b border-slate-200">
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
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {activeTasks.length}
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
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {historyTasks.length}
            </span>
          </button>
        </div>

        {/* Search & Filter */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white">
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
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {/* Room Filter */}
                <div>
                  <label
                    htmlFor="filter-room"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Room
                  </label>

                  <select
                    id="filter-room"
                    value={roomFilter}
                    onChange={(event) => setRoomFilter(event.target.value)}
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

                {/* Employee Filter */}
                {isManager && (
                  <div>
                    <label
                      htmlFor="filter-assignee"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      Assigned To
                    </label>

                    <select
                      id="filter-assignee"
                      value={assignedToFilter}
                      onChange={(event) =>
                        setAssignedToFilter(event.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                    >
                      <option value="">All Employees</option>

                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {getEmployeeName(employee)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Status Filter */}
                <div>
                  <label
                    htmlFor="filter-status"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Status
                  </label>

                  <select
                    id="filter-status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div>
                  <label
                    htmlFor="filter-date"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    Date
                  </label>
                  <input
                    id="filter-date"
                    type="date"
                    value={dateFilter}
                    onChange={(event) => setDateFilter(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  Showing {displayedTasks.length} of{" "}
                  {activeTab === "ACTIVE"
                    ? activeTasks.length
                    : historyTasks.length}{" "}
                  tasks
                </p>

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
          )}
        </div>

        {/* Unified Tasks Table */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />

            <p className="text-sm text-slate-500">
              Loading housekeeping tasks...
            </p>
          </div>
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">
                {activeTab === "ACTIVE" ? "Active Tasks" : "Task History"}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {activeTab === "ACTIVE"
                  ? "Tasks that are waiting to be started or completed."
                  : "Completed and cancelled tasks."}
              </p>
            </div>

            {displayedTasks.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-2xl">
                  {hasFilters ? "🔍" : "🧹"}
                </div>

                <h3 className="font-medium text-slate-800">
                  {hasFilters
                    ? "No tasks match your filters"
                    : activeTab === "ACTIVE"
                      ? "No active tasks"
                      : "No task history"}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {hasFilters
                    ? "Try changing or clearing the selected filters."
                    : activeTab === "ACTIVE"
                      ? "There are no active tasks to display."
                      : "Completed tasks will appear here."}
                </p>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Task / Room
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Assigned To
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Checklist
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Notes / Description
                      </th>

                      <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Created
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {activeTab === "ACTIVE" ? "Actions" : "Completed"}
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {paginatedTasks.map((item) => {
                      const task = item.task;
                      const isGeneral = item.kind === "GENERAL";
                      const priority = getTaskPriority(item);
                      const rowKey = `${item.kind}-${task.id}`;
                      const isRowLoading = actionLoading === rowKey;

                      return (
                        <tr
                          key={rowKey}
                          className="align-top transition hover:bg-slate-50/70"
                        >
                          {/* Task / Room */}
                          <td className="px-4 py-4 text-sm">
                            <div className="font-medium text-slate-900">
                              {getTaskTitle(item)}
                            </div>

                            {isGeneral && priority && (
                              <span
                                className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityClass(
                                  priority,
                                )}`}
                              >
                                {formatStatus(priority)}
                              </span>
                            )}

                            {isGeneral && (
                              <p className="mt-1.5 text-xs text-slate-400">
                                Assigned task
                              </p>
                            )}
                          </td>

                          {/* Status */}
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(
                                task.status,
                              )}`}
                            >
                              {formatStatus(task.status)}
                            </span>
                          </td>

                          {/* Assigned To */}
                          <td className="px-4 py-4 text-sm text-slate-600">
                            {getAssignedName(item)}
                          </td>
                          {/* Checklist */}
                          <td className="px-4 py-4">
                            {item.kind === "HOUSEKEEPING" ? (
                              <div className="min-w-[180px] space-y-2">
                                {item.task.checklist_items.length > 0 ? (
                                  <ul className="space-y-2">
                                    {item.task.checklist_items.map(
                                      (checklistItem) => (
                                        <li key={checklistItem.id}>
                                          <label className="flex items-start gap-2 text-sm">
                                            <input
                                              type="checkbox"
                                              checked={
                                                checklistItem.is_completed
                                              }
                                              disabled={
                                                task.status === "COMPLETED" ||
                                                Boolean(actionLoading)
                                              }
                                              onChange={() =>
                                                void handleToggleChecklist(
                                                  item.task.id,
                                                  checklistItem.id,
                                                  checklistItem.is_completed,
                                                )
                                              }
                                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                            />

                                            <span
                                              className={
                                                checklistItem.is_completed
                                                  ? "text-slate-400 line-through"
                                                  : "text-slate-700"
                                              }
                                            >
                                              {checklistItem.title}
                                            </span>
                                          </label>
                                        </li>
                                      ),
                                    )}
                                  </ul>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    No checklist items
                                  </span>
                                )}

                                {isManager && activeTab === "ACTIVE" && (
                                  <div className="pt-1">
                                    {selectedTask === item.task.id ? (
                                      <form
                                        onSubmit={(event) => {
                                          event.preventDefault();
                                          void handleAddChecklist(item.task.id);
                                        }}
                                        className="flex min-w-[220px] items-center gap-2"
                                      >
                                        <input
                                          value={checklistTitle}
                                          onChange={(event) =>
                                            setChecklistTitle(
                                              event.target.value,
                                            )
                                          }
                                          placeholder="Checklist item"
                                          aria-label="Checklist item title"
                                          className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-slate-400"
                                        />

                                        <button
                                          type="submit"
                                          disabled={
                                            actionLoading ===
                                            `CHECKLIST-${item.task.id}`
                                          }
                                          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                                        >
                                          {actionLoading ===
                                          `CHECKLIST-${item.task.id}`
                                            ? "..."
                                            : "Add"}
                                        </button>
                                      </form>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedTask(item.task.id);
                                          setChecklistTitle("");
                                          setError("");
                                        }}
                                        className="text-xs font-medium text-slate-600 transition hover:text-slate-900"
                                      >
                                        + Add checklist
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-sm text-slate-400">—</span>
                            )}
                          </td>

                          {/* Notes / Description */}
                          <td className="max-w-xs px-4 py-4 text-sm text-slate-600">
                            <p className="whitespace-pre-wrap break-words">
                              {getTaskDescription(item) || "—"}
                            </p>
                          </td>

                          {/* Created */}
                          <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-500">
                            {formatDateTime(task.created_at)}
                          </td>

                          {/* Actions / Completed */}
                          <td className="px-4 py-4">
                            {activeTab === "ACTIVE" ? (
                              <div className="flex min-w-[110px] flex-col items-start gap-2">
                                {task.status === "PENDING" && (
                                  <button
                                    type="button"
                                    disabled={Boolean(actionLoading)}
                                    onClick={() =>
                                      void (isGeneral
                                        ? handleStartGeneralTask(task.id)
                                        : handleStartTask(task.id))
                                    }
                                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isRowLoading ? "Starting..." : "Start"}
                                  </button>
                                )}

                                {task.status === "IN_PROGRESS" && (
                                  <button
                                    type="button"
                                    disabled={Boolean(actionLoading)}
                                    onClick={() =>
                                      void (isGeneral
                                        ? handleCompleteGeneralTask(task.id)
                                        : handleCompleteTask(task.id))
                                    }
                                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isRowLoading
                                      ? "Completing..."
                                      : "Complete"}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="whitespace-nowrap text-sm text-slate-500">
                                {formatDateTime(
                                  task.completed_at || task.created_at,
                                )}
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
            {displayedTasks.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  Showing {startItem}–{endItem} of {displayedTasks.length} tasks
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  <span className="text-sm text-slate-600">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
