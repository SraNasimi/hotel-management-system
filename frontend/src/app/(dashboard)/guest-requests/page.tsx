"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

interface GuestRequest {
  id: number;
  guest: number;
  guest_name?: string;
  room: number;
  request_type: string;
  description: string;
  priority: string;
  status: string;
  assigned_to: number | null;
  created_at: string;
  completed_at: string | null;
  cancelled_at: string | null;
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

interface PaginatedResponse<T> {
  results: T[];
}

interface TokenPayload {
  role?: string;
}

type RequestTab = "ACTIVE" | "HISTORY";

const translations = {
  fa: {
    title: "درخواست‌های مهمان",
    subtitle: "مدیریت درخواست‌های مهمانان هتل",

    pending: "در انتظار",
    inProgress: "در حال انجام",
    completedToday: "تکمیل‌شده امروز",

    waitingToStart: "در انتظار شروع",
    currentlyHandling: "در حال رسیدگی",
    requestsCompletedToday: "درخواست تکمیل‌شده امروز",

    active: "فعال",
    history: "تاریخچه",

    searchFilter: "جستجو و فیلتر",
    allRooms: "همه اتاق‌ها",
    room: "اتاق",
    priority: "اولویت",
    allPriorities: "همه اولویت‌ها",
    status: "وضعیت",
    allStatuses: "همه وضعیت‌ها",
    date: "تاریخ",

    low: "کم",
    medium: "متوسط",
    high: "زیاد",
    urgent: "فوری",

    pendingStatus: "در انتظار",
    inProgressStatus: "در حال انجام",
    completedStatus: "تکمیل‌شده",
    cancelledStatus: "لغوشده",

    showing: "نمایش",
    of: "از",
    requests: "درخواست",
    clearFilters: "پاک کردن فیلترها",

    loading: "در حال بارگذاری درخواست‌ها...",
    noMatchingRequests: "درخواستی مطابق فیلترها پیدا نشد",
    noActiveRequests: "درخواست فعال مهمانی وجود ندارد",
    noRequestHistory: "تاریخچه‌ای از درخواست‌ها وجود ندارد",

    adjustFilters: "فیلترها را تغییر دهید یا پاک کنید.",
    newRequestsAppear:
      "درخواست‌های جدید مهمانان در این قسمت نمایش داده می‌شوند.",
    completedRequestsAppear:
      "درخواست‌های تکمیل‌شده و لغوشده در این قسمت نمایش داده می‌شوند.",

    guest: "مهمان",
    request: "درخواست",
    description: "توضیحات",
    created: "تاریخ ثبت",
    actions: "عملیات",
    completed: "تاریخ تکمیل",

    processing: "در حال پردازش...",
    start: "شروع",
    complete: "تکمیل",
    cancel: "لغو",

    previous: "قبلی",
    next: "بعدی",
    page: "صفحه",
    dash: "—",

    cancelRequest: "لغو درخواست مهمان",
    cancelConfirmation:
      "آیا مطمئن هستید که می‌خواهید این درخواست مهمان را لغو کنید؟ این عملیات قابل بازگشت نیست.",
    keepRequest: "نگه داشتن درخواست",
    confirmCancel: "تأیید لغو",
    cancelling: "در حال لغو...",

    startSuccess: "درخواست مهمان با موفقیت شروع شد.",
    completeSuccess: "درخواست مهمان با موفقیت تکمیل شد.",
    cancelSuccess: "درخواست مهمان با موفقیت لغو شد.",

    loadError: "بارگذاری درخواست‌های مهمان ناموفق بود.",
    updateError: "به‌روزرسانی درخواست ناموفق بود.",
    cancelError: "لغو درخواست ناموفق بود.",

    requestTypes: {
      HOUSEKEEPING: "خانه‌داری",
      CLEANING: "نظافت",
      MAINTENANCE: "تعمیر و نگهداری",
      ROOM_SERVICE: "سرویس اتاق",
      FOOD: "غذا و نوشیدنی",
      LAUNDRY: "خشکشویی",
      RECEPTION: "پذیرش",
      EXTRA_AMENITIES: "امکانات اضافی",
      OTHER: "سایر",
    } as Record<string, string>,
  },

  en: {
    title: "Guest Requests",
    subtitle: "Manage requests from hotel guests.",

    pending: "Pending",
    inProgress: "In Progress",
    completedToday: "Completed Today",

    waitingToStart: "Waiting to be started",
    currentlyHandling: "Currently being handled",
    requestsCompletedToday: "Requests completed today",

    active: "Active",
    history: "History",

    searchFilter: "Search & Filter",
    allRooms: "All Rooms",
    room: "Room",
    priority: "Priority",
    allPriorities: "All Priorities",
    status: "Status",
    allStatuses: "All Statuses",
    date: "Date",

    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",

    pendingStatus: "Pending",
    inProgressStatus: "In Progress",
    completedStatus: "Completed",
    cancelledStatus: "Cancelled",

    showing: "Showing",
    of: "of",
    requests: "requests",
    clearFilters: "Clear Filters",

    loading: "Loading guest requests...",
    noMatchingRequests: "No matching requests",
    noActiveRequests: "No active guest requests",
    noRequestHistory: "No guest request history",

    adjustFilters: "Try adjusting or clearing your filters.",
    newRequestsAppear: "New guest requests will appear here.",
    completedRequestsAppear:
      "Completed and cancelled requests will appear here.",

    guest: "Guest",
    request: "Request",
    description: "Description",
    created: "Created",
    actions: "Actions",
    completed: "Completed",

    processing: "Processing...",
    start: "Start",
    complete: "Complete",
    cancel: "Cancel",

    previous: "Previous",
    next: "Next",
    page: "Page",
    dash: "—",

    cancelRequest: "Cancel Guest Request",
    cancelConfirmation:
      "Are you sure you want to cancel this guest request? This action cannot be undone.",
    keepRequest: "Keep Request",
    confirmCancel: "Confirm Cancel",
    cancelling: "Cancelling...",

    startSuccess: "Guest request started successfully.",
    completeSuccess: "Guest request completed successfully.",
    cancelSuccess: "Guest request cancelled successfully.",

    loadError: "Failed to load guest requests.",
    updateError: "Failed to update request.",
    cancelError: "Failed to cancel request.",

    requestTypes: {
      HOUSEKEEPING: "Housekeeping",
      CLEANING: "Cleaning",
      MAINTENANCE: "Maintenance",
      ROOM_SERVICE: "Room Service",
      FOOD: "Food & Beverage",
      LAUNDRY: "Laundry",
      RECEPTION: "Reception",
      EXTRA_AMENITIES: "Extra Amenities",
      OTHER: "Other",
    } as Record<string, string>,
  },
};

export default function GuestRequestsPage() {
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";
  const t = translations[language];

  const { showGlobalError } = useGlobalError();

  const [requests, setRequests] = useState<GuestRequest[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState("");

  const [cancelRequestId, setCancelRequestId] = useState<number | null>(null);

  const [role, setRole] = useState("");
  const canCancel = role === "MANAGER" || role === "RECEPTION";

  const [activeTab, setActiveTab] = useState<RequestTab>("ACTIVE");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [showFilters, setShowFilters] = useState(false);
  const [roomFilter, setRoomFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedStatus = params.get("status");

    if (requestedStatus === "PENDING") {
      setStatusFilter("PENDING");
      setActiveTab("ACTIVE");
      setShowFilters(true);
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const requestsData = await apiFetch("/guest-requests/");

      setRequests(
        getList(
          requestsData as GuestRequest[] | PaginatedResponse<GuestRequest>,
        ),
      );

      const roomsData = await apiFetch("/rooms/");

      setRooms(getList(roomsData as Room[] | PaginatedResponse<Room>));

      try {
        const guestsData = await apiFetch("/guests/");

        setGuests(getList(guestsData as Guest[] | PaginatedResponse<Guest>));
      } catch {
        setGuests([]);
      }
    } catch (error) {
      showGlobalError(getErrorMessage(error, t.loadError));
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, t.loadError]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (token) {
      try {
        const payload = jwtDecode<TokenPayload>(token);
        setRole(payload.role ?? "");
      } catch {
        setRole("");
      }
    } else {
      setRole("");
    }

    void loadData();
  }, [loadData]);

  async function handleAction(id: number, action: "start" | "complete") {
    try {
      setActionLoading(id);
      setSuccessMessage("");

      await apiFetch(`/guest-requests/${id}/${action}/`, {
        method: "POST",
      });

      await loadData();

      setSuccessMessage(
        action === "start" ? t.startSuccess : t.completeSuccess,
      );
    } catch (error) {
      showGlobalError(getErrorMessage(error, t.updateError));
    } finally {
      setActionLoading(null);
    }
  }

  function cancelRequest(id: number) {
    if (!canCancel || actionLoading !== null) return;

    setSuccessMessage("");
    setCancelRequestId(id);
  }

  async function confirmCancelRequest() {
    if (cancelRequestId === null || !canCancel || actionLoading !== null) {
      return;
    }

    const id = cancelRequestId;

    try {
      setActionLoading(id);

      await apiFetch(`/guest-requests/${id}/cancel/`, {
        method: "POST",
      });

      setCancelRequestId(null);

      await loadData();

      setSuccessMessage(t.cancelSuccess);
    } catch (error) {
      showGlobalError(getErrorMessage(error, t.cancelError));
    } finally {
      setActionLoading(null);
    }
  }

  function getGuestName(id: number): string {
    const guest = guests.find((item) => item.id === id);

    if (!guest) {
      return `Guest #${id}`;
    }

    return `${guest.first_name} ${guest.last_name}`.trim() || `Guest #${id}`;
  }

  function getRequestGuestName(request: GuestRequest): string {
    const apiGuestName = request.guest_name?.trim();

    if (apiGuestName && !/^guest\d+$/i.test(apiGuestName)) {
      return apiGuestName;
    }

    return getGuestName(request.guest);
  }

  function getRoomNumber(id: number): string {
    const room = rooms.find((item) => item.id === id);

    if (!room) {
      return `Room #${formatNumber(id, language)}`;
    }

    return `${formatNumber(Number(room.number), language)}`;
  }

  function formatRequestType(type: string): string {
    const normalized = type.toUpperCase();

    return t.requestTypes[normalized] ?? type.replace(/_/g, " ").toLowerCase();
  }

  function formatStatus(status: string): string {
    const statusLabels: Record<string, string> = {
      PENDING: t.pendingStatus,
      IN_PROGRESS: t.inProgressStatus,
      COMPLETED: t.completedStatus,
      CANCELLED: t.cancelledStatus,
    };

    return statusLabels[status] ?? status.replace(/_/g, " ");
  }

  function formatPriority(priority: string): string {
    const priorityLabels: Record<string, string> = {
      LOW: t.low,
      MEDIUM: t.medium,
      HIGH: t.high,
      URGENT: t.urgent,
    };

    return priorityLabels[priority] ?? priority;
  }

  function statusClass(status: string): string {
    switch (status) {
      case "PENDING":
        return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
      case "IN_PROGRESS":
        return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200";
      case "COMPLETED":
        return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200";
      case "CANCELLED":
        return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200";
      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  function priorityClass(priority: string): string {
    switch (priority) {
      case "LOW":
        return "bg-slate-100 text-slate-700";
      case "MEDIUM":
        return "bg-blue-50 text-blue-700";
      case "HIGH":
        return "bg-orange-50 text-orange-700";
      case "URGENT":
        return "bg-red-50 text-red-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  function formatDateTime(value: string | null): string {
    if (!value) return t.dash;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return t.dash;
    }

    return new Intl.DateTimeFormat(isPersian ? "fa-IR-u-ca-persian" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  const activeRequests = useMemo(
    () =>
      requests.filter(
        (request) =>
          request.status === "PENDING" || request.status === "IN_PROGRESS",
      ),
    [requests],
  );

  const historyRequests = useMemo(
    () =>
      requests
        .filter(
          (request) =>
            request.status === "COMPLETED" || request.status === "CANCELLED",
        )
        .sort((a, b) => {
          const dateA = new Date(
            a.status === "CANCELLED"
              ? a.cancelled_at || a.created_at
              : a.completed_at || a.created_at,
          ).getTime();

          const dateB = new Date(
            b.status === "CANCELLED"
              ? b.cancelled_at || b.created_at
              : b.completed_at || b.created_at,
          ).getTime();

          return dateB - dateA || b.id - a.id;
        }),
    [requests],
  );

  const pendingCount = useMemo(
    () => requests.filter((request) => request.status === "PENDING").length,
    [requests],
  );

  const inProgressCount = useMemo(
    () => requests.filter((request) => request.status === "IN_PROGRESS").length,
    [requests],
  );

  const completedTodayCount = useMemo(
    () =>
      requests.filter(
        (request) =>
          request.status === "COMPLETED" && isToday(request.completed_at),
      ).length,
    [requests],
  );

  const displayedRequests = useMemo(() => {
    const source = activeTab === "ACTIVE" ? activeRequests : historyRequests;

    return source.filter((request) => {
      const matchesRoom = !roomFilter || String(request.room) === roomFilter;

      const matchesPriority =
        !priorityFilter || request.priority === priorityFilter;

      const matchesStatus = !statusFilter || request.status === statusFilter;

      const relevantDate =
        activeTab === "ACTIVE"
          ? request.created_at
          : request.status === "CANCELLED"
            ? request.cancelled_at || request.created_at
            : request.completed_at || request.created_at;

      const matchesDate = !dateFilter || relevantDate?.startsWith(dateFilter);

      return matchesRoom && matchesPriority && matchesDate && matchesStatus;
    });
  }, [
    activeTab,
    activeRequests,
    historyRequests,
    roomFilter,
    priorityFilter,
    dateFilter,
    statusFilter,
  ]);

  const totalPages = Math.ceil(displayedRequests.length / pageSize);

  const paginatedRequests = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return displayedRequests.slice(startIndex, startIndex + pageSize);
  }, [displayedRequests, currentPage, pageSize]);

  const startItem =
    displayedRequests.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endItem = Math.min(currentPage * pageSize, displayedRequests.length);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    roomFilter,
    priorityFilter,
    dateFilter,
    statusFilter,
    displayedRequests.length,
  ]);

  const hasFilters = Boolean(
    roomFilter || priorityFilter || dateFilter || statusFilter,
  );

  function clearFilters() {
    setRoomFilter("");
    setPriorityFilter("");
    setDateFilter("");
    setStatusFilter("");
    setCurrentPage(1);

    window.history.replaceState({}, "", window.location.pathname);
  }

  return (
    <div className="space-y-6" dir={direction}>
      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          {successMessage}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{t.subtitle}</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">{t.pending}</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : formatNumber(pendingCount, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">{t.waitingToStart}</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
              ◷
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t.inProgress}
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : formatNumber(inProgressCount, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t.currentlyHandling}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
              ↻
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t.completedToday}
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : formatNumber(completedTodayCount, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t.requestsCompletedToday}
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
          {t.active}
          <span
            className={`ms-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "ACTIVE"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {formatNumber(activeRequests.length, language)}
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
          {t.history}
          <span
            className={`ms-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "HISTORY"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {formatNumber(historyRequests.length, language)}
          </span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowFilters((previous) => !previous)}
          aria-expanded={showFilters}
          className="flex w-full items-center justify-between px-5 py-4 text-start"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              🔍 {t.searchFilter}
            </span>
            {hasFilters && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {t.active}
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
              <div>
                <label
                  htmlFor="room-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t.room}
                </label>
                <select
                  id="room-filter"
                  value={roomFilter}
                  onChange={(event) => setRoomFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t.allRooms}</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {t.room} {formatNumber(Number(room.number), language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="priority-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t.priority}
                </label>
                <select
                  id="priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t.allPriorities}</option>
                  <option value="LOW">{t.low}</option>
                  <option value="MEDIUM">{t.medium}</option>
                  <option value="HIGH">{t.high}</option>
                  <option value="URGENT">{t.urgent}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="status-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t.status}
                </label>
                <select
                  id="status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t.allStatuses}</option>
                  <option value="PENDING">{t.pendingStatus}</option>
                  <option value="IN_PROGRESS">{t.inProgressStatus}</option>
                  <option value="COMPLETED">{t.completedStatus}</option>
                  <option value="CANCELLED">{t.cancelledStatus}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="date-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t.date}
                </label>
                <LocalizedDatePicker
                  value={dateFilter}
                  onChange={setDateFilter}
                  placeholder={isPersian ? "انتخاب تاریخ" : "Select date"}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {t.showing}{" "}
                <span className="font-medium text-slate-700">
                  {formatNumber(displayedRequests.length, language)}
                </span>{" "}
                {t.of}{" "}
                <span className="font-medium text-slate-700">
                  {formatNumber(
                    activeTab === "ACTIVE"
                      ? activeRequests.length
                      : historyRequests.length,
                    language,
                  )}
                </span>{" "}
                {t.requests}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t.clearFilters}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Requests Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
            <p className="mt-3 text-sm text-slate-500">{t.loading}</p>
          </div>
        ) : displayedRequests.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl">
              {activeTab === "ACTIVE" ? "✓" : "◷"}
            </div>

            <h3 className="mt-4 text-sm font-semibold text-slate-800">
              {hasFilters
                ? t.noMatchingRequests
                : activeTab === "ACTIVE"
                  ? t.noActiveRequests
                  : t.noRequestHistory}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {hasFilters
                ? t.adjustFilters
                : activeTab === "ACTIVE"
                  ? t.newRequestsAppear
                  : t.completedRequestsAppear}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                {t.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px]">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.guest}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.room}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.request}
                  </th>
                  <th className="px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.description}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.priority}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.status}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t.created}
                  </th>
                  <th className="whitespace-nowrap px-5 py-4 text-start text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {activeTab === "ACTIVE" ? t.actions : t.completed}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {paginatedRequests.map((request) => (
                  <tr
                    key={request.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <span className="text-sm font-medium text-slate-900">
                        {getRequestGuestName(request)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700">
                        {getRoomNumber(request.room)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm font-medium capitalize text-slate-700">
                        {formatRequestType(request.request_type)}
                      </span>
                    </td>

                    <td className="max-w-xs px-5 py-4">
                      <p
                        className="line-clamp-2 text-sm leading-5 text-slate-600"
                        title={request.description}
                      >
                        {request.description || "—"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${priorityClass(
                          request.priority,
                        )}`}
                      >
                        {formatPriority(request.priority)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(
                          request.status,
                        )}`}
                      >
                        {formatStatus(request.status)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {formatDateTime(request.created_at)}
                    </td>

                    <td className="px-5 py-4">
                      {activeTab === "ACTIVE" ? (
                        <div className="flex flex-wrap gap-2">
                          {request.status === "PENDING" && (
                            <button
                              type="button"
                              disabled={actionLoading === request.id}
                              onClick={() =>
                                void handleAction(request.id, "start")
                              }
                              className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {actionLoading === request.id
                                ? t.processing
                                : t.start}
                            </button>
                          )}

                          {request.status === "IN_PROGRESS" && (
                            <button
                              type="button"
                              disabled={actionLoading === request.id}
                              onClick={() =>
                                void handleAction(request.id, "complete")
                              }
                              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {actionLoading === request.id
                                ? t.processing
                                : t.complete}
                            </button>
                          )}

                          {canCancel &&
                            (request.status === "PENDING" ||
                              request.status === "IN_PROGRESS") && (
                              <button
                                type="button"
                                disabled={actionLoading === request.id}
                                onClick={() => cancelRequest(request.id)}
                                className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {t.cancel}
                              </button>
                            )}
                        </div>
                      ) : (
                        <div className="whitespace-nowrap text-sm text-slate-600">
                          {request.status === "COMPLETED"
                            ? formatDateTime(request.completed_at)
                            : formatDateTime(request.cancelled_at)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && displayedRequests.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {t.showing}{" "}
              <span className="font-medium text-slate-700">
                {formatNumber(startItem, language)}–
                {formatNumber(endItem, language)}
              </span>{" "}
              {t.of}{" "}
              <span className="font-medium text-slate-700">
                {formatNumber(displayedRequests.length, language)}
              </span>{" "}
              {t.requests}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t.previous}
              </button>

              <span className="text-xs text-slate-500">
                {t.page} {formatNumber(currentPage, language)} {t.of}{" "}
                {formatNumber(totalPages, language)}
              </span>

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((page) => Math.min(totalPages, page + 1))
                }
                disabled={currentPage >= totalPages}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t.next}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelRequestId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-request-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2
              id="cancel-request-title"
              className="text-lg font-semibold text-slate-900"
            >
              {t.cancelRequest}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t.cancelConfirmation}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => setCancelRequestId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t.keepRequest}
              </button>

              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => void confirmCancelRequest()}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading === cancelRequestId
                  ? t.cancelling
                  : t.confirmCancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) {
    return data;
  }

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

function getErrorMessage(error: unknown, fallback: string): string {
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
