"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

interface Task {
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
}

interface User {
  id: number;
  username: string;
  first_name?: string;
  last_name?: string;
  role?: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

type TaskTab = "ACTIVE" | "HISTORY";

function getList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) return data;

  if (
    data &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results;
  }

  return [];
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function formatDateTime(value: string | null, language: "fa" | "en") {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat(language === "fa" ? "fa-IR" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getUserName(user: User) {
  const name = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
  return name || user.username;
}

function getPriorityStyle(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-red-100 text-red-800 ring-1 ring-inset ring-red-200";
    case "HIGH":
      return "bg-orange-100 text-orange-800 ring-1 ring-inset ring-orange-200";
    case "MEDIUM":
      return "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-200";
    case "LOW":
      return "bg-green-100 text-green-800 ring-1 ring-inset ring-green-200";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200";
  }
}

function getStatusStyle(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-green-100 text-green-700";
    case "IN_PROGRESS":
      return "bg-blue-100 text-blue-700";
    case "CANCELLED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-amber-100 text-amber-800";
  }
}

function getPriorityLabel(value: string, isFa: boolean) {
  const labels: Record<string, string> = isFa
    ? {
        LOW: "کم",
        MEDIUM: "متوسط",
        HIGH: "زیاد",
        URGENT: "فوری",
      }
    : {
        LOW: "Low",
        MEDIUM: "Medium",
        HIGH: "High",
        URGENT: "Urgent",
      };

  return labels[value] ?? value.replaceAll("_", " ");
}

function getStatusLabel(value: string, isFa: boolean) {
  const labels: Record<string, string> = isFa
    ? {
        PENDING: "در انتظار",
        IN_PROGRESS: "در حال انجام",
        COMPLETED: "تکمیل‌شده",
        CANCELLED: "لغوشده",
      }
    : {
        PENDING: "Pending",
        IN_PROGRESS: "In Progress",
        COMPLETED: "Completed",
        CANCELLED: "Cancelled",
      };

  return labels[value] ?? value.replaceAll("_", " ");
}

export default function TasksPage() {
  const { language, direction } = useLanguage();
  const isFa = language === "fa";

  const t = (en: string, fa: string) => (isFa ? fa : en);

  const number = (value: number) =>
    formatNumber(value, language, { maximumFractionDigits: 0 });

  const { showGlobalError } = useGlobalError();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assignedTo, setAssignedTo] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [completingTaskId, setCompletingTaskId] = useState<number | null>(null);

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [activeTab, setActiveTab] = useState<TaskTab>("ACTIVE");

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assignedToFilter, setAssignedToFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/tasks/");

      setTasks(getList<Task>(data as Task[] | PaginatedResponse<Task>));
    } catch (err) {
      showGlobalError(
        getErrorMessage(
          err,
          t("Failed to load tasks.", "بارگذاری وظایف ناموفق بود."),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, language]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiFetch("/users/task-assignees/");

      setUsers(getList<User>(data as User[] | PaginatedResponse<User>));
    } catch (err) {
      showGlobalError(
        getErrorMessage(
          err,
          t("Failed to load users.", "بارگذاری کاربران ناموفق بود."),
        ),
      );
    }
  }, [showGlobalError, language]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setError(
        t(
          "Please log in to access tasks.",
          "برای دسترسی به وظایف ابتدا وارد حساب کاربری شوید.",
        ),
      );
      setLoading(false);
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const role = payload.role ?? null;

      setCurrentUserRole(role);

      if (!["MANAGER", "RECEPTION"].includes(role ?? "")) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      void loadTasks();

      if (role === "MANAGER" || role === "RECEPTION") {
        void loadUsers();
      }
    } catch {
      setError(
        t(
          "Unable to verify your permissions. Please log in again.",
          "تأیید دسترسی ممکن نبود. لطفاً دوباره وارد شوید.",
        ),
      );
      setLoading(false);
    }
  }, [loadTasks, loadUsers, language]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setAssignedTo("");
    setDueDate("");
  };

  const handleCreateTask = async () => {
    if (!title.trim()) {
      setError(
        t("Please enter a task title.", "لطفاً عنوان وظیفه را وارد کنید."),
      );
      return;
    }

    try {
      setCreating(true);
      setError("");

      const newTask = await apiFetch("/tasks/", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description,
          priority,
          assigned_to: assignedTo ? Number(assignedTo) : null,
          due_date: dueDate || null,
        }),
      });

      setTasks((previous) => [newTask, ...previous]);
      setShowAddModal(false);
      resetForm();
    } catch (err) {
      showGlobalError(
        getErrorMessage(
          err,
          t("Failed to create task.", "ایجاد وظیفه ناموفق بود."),
        ),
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

      setTasks((previous) =>
        previous.map((task) => (task.id === taskId ? updatedTask : task)),
      );
    } catch (err) {
      showGlobalError(
        getErrorMessage(
          err,
          t("Failed to complete task.", "تکمیل وظیفه ناموفق بود."),
        ),
      );
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleEditTask = async () => {
    if (!editingTask) return;

    if (!editTitle.trim()) {
      setError(
        t("Please enter a task title.", "لطفاً عنوان وظیفه را وارد کنید."),
      );
      return;
    }

    try {
      setSavingEdit(true);
      setError("");

      const updatedTask = await apiFetch(`/tasks/${editingTask.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim(),
        }),
      });

      setTasks((previous) =>
        previous.map((task) =>
          task.id === editingTask.id ? updatedTask : task,
        ),
      );

      setEditingTask(null);
      setEditTitle("");
    } catch (err) {
      showGlobalError(
        getErrorMessage(
          err,
          t("Failed to edit task.", "ویرایش وظیفه ناموفق بود."),
        ),
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const activeTasks = useMemo(
    () => tasks.filter((task) => task.status !== "COMPLETED"),
    [tasks],
  );

  const historyTasks = useMemo(
    () => tasks.filter((task) => task.status === "COMPLETED"),
    [tasks],
  );

  const displayedTasks = useMemo(() => {
    const source = activeTab === "ACTIVE" ? activeTasks : historyTasks;
    const normalizedSearch = search.trim().toLowerCase();

    return source.filter((task) => {
      const matchesSearch =
        !normalizedSearch ||
        task.title.toLowerCase().includes(normalizedSearch) ||
        (task.description ?? "").toLowerCase().includes(normalizedSearch) ||
        (task.assigned_to_name ?? "").toLowerCase().includes(normalizedSearch);

      const matchesPriority =
        !priorityFilter || task.priority === priorityFilter;

      const matchesAssignedTo =
        !assignedToFilter || String(task.assigned_to) === assignedToFilter;

      const dateValue =
        activeTab === "ACTIVE" ? task.due_date : task.completed_at;

      const matchesDate =
        !dateFilter || Boolean(dateValue?.startsWith(dateFilter));

      return (
        matchesSearch && matchesPriority && matchesAssignedTo && matchesDate
      );
    });
  }, [
    activeTab,
    activeTasks,
    historyTasks,
    search,
    priorityFilter,
    assignedToFilter,
    dateFilter,
  ]);

  const hasFilters = Boolean(
    search.trim() || priorityFilter || assignedToFilter || dateFilter,
  );

  const clearFilters = () => {
    setSearch("");
    setPriorityFilter("");
    setAssignedToFilter("");
    setDateFilter("");
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

  const selectClass = `${inputClass} bg-white`;

  if (accessDenied) {
    return (
      <main
        dir={direction}
        className="flex min-h-[60vh] items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-red-600">
            !
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-800">
            {t("Access Denied", "عدم دسترسی")}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {t(
              "You don't have permission to access the Tasks page.",
              "شما مجوز دسترسی به صفحه وظایف را ندارید.",
            )}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main dir={direction} className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              {t("Hotel Operations", "عملیات هتل")}
            </p>
            <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
              {t("Tasks", "وظایف")}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Manage and track hotel tasks.",
                "وظایف هتل را مدیریت و پیگیری کنید.",
              )}
            </p>
          </div>

          {currentUserRole === "MANAGER" && (
            <button
              type="button"
              onClick={() => {
                setError("");
                resetForm();
                setShowAddModal(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 sm:w-auto"
            >
              <span className="text-lg leading-none">+</span>
              {t("Add Task", "افزودن وظیفه")}
            </button>
          )}
        </div>

        {/* Local Error */}
        {error && !showAddModal && !editingTask && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="font-bold">!</span>
            <p>{error}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("ACTIVE")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "ACTIVE"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t("Active", "فعال")}
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "ACTIVE"
                  ? "bg-slate-200 text-slate-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {number(activeTasks.length)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "HISTORY"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t("History", "تاریخچه")}
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "HISTORY"
                  ? "bg-slate-200 text-slate-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {number(historyTasks.length)}
            </span>
          </button>
        </div>

        {/* Search & Filter */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 {t("Search & Filter", "جست‌وجو و فیلتر")}
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {t("Active filters", "فیلترهای فعال")}
                </span>
              )}
            </div>

            <span className="text-sm text-slate-400">
              {showFilters ? "⌃" : "⌄"}
            </span>
          </button>

          {showFilters && (
            <div className="border-t border-slate-100 px-5 py-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Search Tasks", "جست‌وجوی وظایف")}
                  </label>
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t(
                      "Title, description...",
                      "عنوان، توضیحات...",
                    )}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Priority", "اولویت")}
                  </label>
                  <select
                    value={priorityFilter}
                    onChange={(event) => setPriorityFilter(event.target.value)}
                    className={selectClass}
                  >
                    <option value="">
                      {t("All Priorities", "همه اولویت‌ها")}
                    </option>
                    <option value="LOW">{t("Low", "کم")}</option>
                    <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                    <option value="HIGH">{t("High", "زیاد")}</option>
                    <option value="URGENT">{t("Urgent", "فوری")}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {t("Assigned To", "مسئول انجام")}
                  </label>
                  <select
                    value={assignedToFilter}
                    onChange={(event) =>
                      setAssignedToFilter(event.target.value)
                    }
                    className={selectClass}
                  >
                    <option value="">
                      {t("All Employees", "همه کارکنان")}
                    </option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {activeTab === "ACTIVE"
                      ? t("Due Date", "تاریخ سررسید")
                      : t("Completion Date", "تاریخ تکمیل")}
                  </label>
                  <LocalizedDatePicker
                    value={dateFilter}
                    onChange={setDateFilter}
                    placeholder={t("Select date", "انتخاب تاریخ")}
                    className="w-full"
                  />
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    {t("Clear Filters", "پاک کردن فیلترها")}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Task List */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold text-slate-800">
              {activeTab === "ACTIVE"
                ? t("Active Tasks", "وظایف فعال")
                : t("Task History", "تاریخچه وظایف")}
            </h2>

            {!loading && (
              <p className="text-sm text-slate-500">
                {t("Showing", "نمایش")} {number(displayedTasks.length)}{" "}
                {t("of", "از")}{" "}
                {number(
                  activeTab === "ACTIVE"
                    ? activeTasks.length
                    : historyTasks.length,
                )}{" "}
                {t("tasks", "وظیفه")}
              </p>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
              <p className="text-sm text-slate-500">
                {t("Loading tasks...", "در حال بارگذاری وظایف...")}
              </p>
            </div>
          ) : displayedTasks.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl">
                {hasFilters ? "🔍" : activeTab === "ACTIVE" ? "📋" : "✓"}
              </div>

              <h3 className="mt-4 font-semibold text-slate-800">
                {hasFilters
                  ? t(
                      "No tasks match your filters",
                      "وظیفه‌ای با فیلترهای انتخاب‌شده پیدا نشد",
                    )
                  : activeTab === "ACTIVE"
                    ? t("No active tasks", "وظیفه فعالی وجود ندارد")
                    : t("No task history", "تاریخچه‌ای از وظایف وجود ندارد")}
              </h3>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? t(
                      "Try changing your search or clearing the selected filters.",
                      "عبارت جست‌وجو را تغییر دهید یا فیلترها را پاک کنید.",
                    )
                  : activeTab === "ACTIVE"
                    ? t(
                        "There are no active tasks to display right now.",
                        "در حال حاضر وظیفه فعالی برای نمایش وجود ندارد.",
                      )
                    : t(
                        "Completed tasks will appear here.",
                        "وظایف تکمیل‌شده در این بخش نمایش داده می‌شوند.",
                      )}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {t("Clear Filters", "پاک کردن فیلترها")}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {displayedTasks.map((task) => (
                <article
                  key={task.id}
                  className="p-4 transition hover:bg-slate-50/70 sm:p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words font-semibold text-slate-800">
                          {task.title}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityStyle(
                            task.priority,
                          )}`}
                        >
                          {getPriorityLabel(task.priority, isFa)}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyle(
                            task.status,
                          )}`}
                        >
                          {getStatusLabel(task.status, isFa)}
                        </span>
                      </div>

                      {task.description && (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                          {task.description}
                        </p>
                      )}

                      {task.assigned_to_name && (
                        <p className="mt-3 text-sm text-slate-500">
                          {t("Assigned to:", "مسئول انجام:")}{" "}
                          <span className="font-medium text-slate-700">
                            {task.assigned_to_name}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 lg:min-w-[220px] lg:items-end lg:border-0 lg:pt-0">
                      <div className="lg:text-end">
                        <p className="text-xs text-slate-400">
                          {activeTab === "ACTIVE"
                            ? t("Due date", "تاریخ سررسید")
                            : t("Completed", "تاریخ تکمیل")}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-700">
                          {formatDateTime(
                            activeTab === "ACTIVE"
                              ? task.due_date
                              : task.completed_at,
                            language,
                          )}
                        </p>
                      </div>

                      {activeTab === "ACTIVE" && (
                        <div className="flex flex-wrap gap-2 lg:justify-end">
                          {currentUserRole !== "RECEPTION" && (
                            <button
                              type="button"
                              onClick={() => void handleCompleteTask(task.id)}
                              disabled={completingTaskId !== null}
                              className="rounded-xl bg-green-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {completingTaskId === task.id
                                ? t("Completing...", "در حال تکمیل...")
                                : t("Complete", "تکمیل وظیفه")}
                            </button>
                          )}

                          {currentUserRole === "MANAGER" && (
                            <button
                              type="button"
                              onClick={() => {
                                setError("");
                                setEditTitle(task.title);
                                setEditingTask(task);
                              }}
                              disabled={completingTaskId !== null}
                              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-white disabled:opacity-50"
                            >
                              {t("Edit", "ویرایش")}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-task-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2
                id="add-task-title"
                className="text-lg font-bold text-slate-800"
              >
                {t("Add New Task", "افزودن وظیفه جدید")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setError("");
                  resetForm();
                }}
                className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={t("Close", "بستن")}
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreateTask();
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t("Title", "عنوان")} *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t(
                    "Enter task title",
                    "عنوان وظیفه را وارد کنید",
                  )}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t("Description", "توضیحات")}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t(
                    "Enter task description",
                    "توضیحات وظیفه را وارد کنید",
                  )}
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Priority", "اولویت")}
                  </label>
                  <select
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                    className={selectClass}
                  >
                    <option value="LOW">{t("Low", "کم")}</option>
                    <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                    <option value="HIGH">{t("High", "زیاد")}</option>
                    <option value="URGENT">{t("Urgent", "فوری")}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Assign To", "واگذاری به")}
                  </label>
                  <select
                    value={assignedTo}
                    onChange={(event) => setAssignedTo(event.target.value)}
                    className={selectClass}
                  >
                    <option value="">{t("Unassigned", "بدون مسئول")}</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t("Due Date", "تاریخ سررسید")} *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  dir="ltr"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setError("");
                    resetForm();
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating
                    ? t("Creating...", "در حال ایجاد...")
                    : t("Create Task", "ایجاد وظیفه")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-task-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2
                id="edit-task-title"
                className="text-lg font-bold text-slate-800"
              >
                {t("Edit Task", "ویرایش وظیفه")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setError("");
                }}
                className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={t("Close", "بستن")}
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleEditTask();
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t("Title", "عنوان")} *
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  placeholder={t(
                    "Enter task title",
                    "عنوان وظیفه را وارد کنید",
                  )}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTask(null);
                    setError("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingEdit
                    ? t("Saving...", "در حال ذخیره...")
                    : t("Save Changes", "ذخیره تغییرات")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
