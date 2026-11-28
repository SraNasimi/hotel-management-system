"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import AddReservationForm from "@/components/AddReservationForm";

interface Reservation {
  id: number;
  guest: number;
  guest_name: string;
  room: number;
  room_number: string;
  check_in: string;
  check_out: string;
  number_of_guests: number;
  total_amount: string;
  status: string;
  notes: string;
}

interface ReservationResponse {
  results?: Reservation[];
}

type ReservationTab = "ACTIVE" | "HISTORY";

function getReservationList(
  data: ReservationResponse | Reservation[],
): Reservation[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (data && Array.isArray(data.results)) {
    return data.results;
  }

  return [];
}

function formatDate(value: string): string {
  if (!value) return "-";

  const parts = value.split("-");

  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  return value;
}

function formatAmount(value: string): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return value || "0";
  }

  return amount.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    CHECKED_IN: "Checked In",
    CHECKED_OUT: "Checked Out",
    CANCELLED: "Cancelled",
  };

  return labels[status] ?? status.replaceAll("_", " ");
}

function getStatusClasses(status: string): string {
  const classes: Record<string, string> = {
    PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
    CONFIRMED: "bg-blue-50 text-blue-700 ring-blue-600/20",
    CHECKED_IN: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    CHECKED_OUT: "bg-slate-100 text-slate-600 ring-slate-500/20",
    CANCELLED: "bg-red-50 text-red-700 ring-red-600/20",
  };

  return classes[status] ?? "bg-slate-100 text-slate-600 ring-slate-500/20";
}

export default function ReservationsPage() {
  const { showGlobalError } = useGlobalError();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [reservationToEdit, setReservationToEdit] =
    useState<Reservation | null>(null);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [reservationToCancel, setReservationToCancel] = useState<number | null>(
    null,
  );

  const [cancelling, setCancelling] = useState(false);
  const [actionLoading, setActionLoading] = useState<Set<string>>(
    () => new Set(),
  );

  const [activeTab, setActiveTab] = useState<ReservationTab>("ACTIVE");
  const [activePage, setActivePage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);

  const PAGE_SIZE = 10;

  const currentPage = activeTab === "ACTIVE" ? activePage : historyPage;

  const [showFilters, setShowFilters] = useState(false);
  const [guestSearch, setGuestSearch] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // اعمال فیلتر تاریخ رزرو هنگام ورود از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const checkIn = params.get("check_in");
    const checkOut = params.get("check_out");
    const status = params.get("status");

    const date = checkIn || checkOut;

    if (date) {
      setDateFilter(date);
      setShowFilters(true);
    }

    if (status) {
      setStatusFilter(status);
      setShowFilters(true);
    }
    if (status === "CHECKED_OUT" || status === "CANCELLED") {
      setActiveTab("HISTORY");
    }
  }, []);

  const loadReservations = useCallback(async () => {
    try {
      setLoading(true);

      const data: ReservationResponse | Reservation[] =
        await apiFetch("/reservations/");

      setReservations(getReservationList(data));
    } catch (error) {
      console.error(error);

      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load reservations.",
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  const runReservationAction = useCallback(
    async (
      id: number,
      action: string,
      endpoint: string,
      fallbackMessage: string,
      successText: string,
    ) => {
      const key = `${id}-${action}`;

      try {
        setActionLoading((previous) => new Set(previous).add(key));
        setSuccessMessage("");

        await apiFetch(endpoint, {
          method: "POST",
        });

        await loadReservations();
        setSuccessMessage(successText);
      } catch (error) {
        console.error(error);
        showGlobalError(
          error instanceof Error && error.message.trim()
            ? error.message
            : fallbackMessage,
        );
      } finally {
        setActionLoading((previous) => {
          const next = new Set(previous);
          next.delete(key);
          return next;
        });
      }
    },
    [loadReservations, showGlobalError],
  );

  async function handleCheckIn(id: number) {
    await runReservationAction(
      id,
      "check-in",
      `/reservations/${id}/check-in/`,
      "Failed to check in guest.",
      "Guest checked in successfully.",
    );
  }

  async function handleConfirm(id: number) {
    await runReservationAction(
      id,
      "confirm",
      `/reservations/${id}/confirm/`,
      "Failed to confirm reservation.",
      "Reservation confirmed successfully.",
    );
  }

  async function handleCheckOut(id: number) {
    await runReservationAction(
      id,
      "check-out",
      `/reservations/${id}/check-out/`,
      "Failed to check out guest.",
      "Guest checked out successfully.",
    );
  }

  async function handleCancelReservation(id: number) {
    try {
      setCancelling(true);
      setSuccessMessage("");

      await apiFetch(`/reservations/${id}/cancel/`, {
        method: "POST",
      });

      setShowCancelModal(false);
      setReservationToCancel(null);

      await loadReservations();
      setSuccessMessage("Reservation cancelled successfully.");
    } catch (error) {
      console.error(error);

      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to cancel reservation. Please try again.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const activeReservations = useMemo(
    () =>
      reservations.filter((reservation) =>
        ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(reservation.status),
      ),
    [reservations],
  );

  const historyReservations = useMemo(
    () =>
      reservations.filter((reservation) =>
        ["CHECKED_OUT", "CANCELLED"].includes(reservation.status),
      ),
    [reservations],
  );

  const pendingCount = useMemo(
    () =>
      reservations.filter((reservation) => reservation.status === "PENDING")
        .length,
    [reservations],
  );

  const confirmedCount = useMemo(
    () =>
      reservations.filter((reservation) => reservation.status === "CONFIRMED")
        .length,
    [reservations],
  );

  const checkedInCount = useMemo(
    () =>
      reservations.filter((reservation) => reservation.status === "CHECKED_IN")
        .length,
    [reservations],
  );

  const displayedReservations = useMemo(() => {
    const source =
      activeTab === "ACTIVE" ? activeReservations : historyReservations;

    const normalizedGuestSearch = guestSearch.trim().toLowerCase();

    return source.filter((reservation) => {
      const matchesGuest =
        !normalizedGuestSearch ||
        (reservation.guest_name || "")
          .toLowerCase()
          .includes(normalizedGuestSearch);

      const matchesRoom =
        !roomFilter || String(reservation.room) === roomFilter;

      const matchesDate =
        !dateFilter ||
        reservation.check_in === dateFilter ||
        reservation.check_out === dateFilter;

      const matchesStatus =
        !statusFilter || reservation.status === statusFilter;

      return matchesGuest && matchesRoom && matchesDate && matchesStatus;
    });
  }, [
    activeTab,
    activeReservations,
    historyReservations,
    guestSearch,
    roomFilter,
    dateFilter,
    statusFilter,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(displayedReservations.length / PAGE_SIZE),
  );

  const paginatedReservations = displayedReservations.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      if (activeTab === "ACTIVE") {
        setActivePage(totalPages);
      } else {
        setHistoryPage(totalPages);
      }
    }
  }, [activeTab, currentPage, totalPages]);

  const roomOptions = useMemo(() => {
    const rooms = reservations.map((reservation) => ({
      id: reservation.room,
      number: reservation.room_number,
    }));

    return Array.from(
      new Map(rooms.map((room) => [room.id, room])).values(),
    ).sort((a, b) =>
      String(a.number).localeCompare(String(b.number), undefined, {
        numeric: true,
      }),
    );
  }, [reservations]);

  const hasFilters = Boolean(
    guestSearch.trim() || roomFilter || dateFilter || statusFilter,
  );
  function clearFilters() {
    setGuestSearch("");
    setRoomFilter("");
    setDateFilter("");
    setStatusFilter("");

    if (activeTab === "ACTIVE") {
      setActivePage(1);
    } else {
      setHistoryPage(1);
    }

    // حذف فیلترهای ارسال‌شده از داشبورد از آدرس صفحه
    const params = new URLSearchParams(window.location.search);

    params.delete("check_in");
    params.delete("check_out");
    params.delete("status");

    const queryString = params.toString();

    window.history.replaceState(
      {},
      "",
      queryString
        ? `${window.location.pathname}?${queryString}`
        : window.location.pathname,
    );
  }

  function openAddForm() {
    setReservationToEdit(null);
    setShowAddForm(true);
  }

  function openEditForm(reservation: Reservation) {
    setShowAddForm(false);
    setReservationToEdit(reservation);
  }
  function closeReservationForm() {
    setShowAddForm(false);
    setReservationToEdit(null);
  }

  function openCancelModal(id: number) {
    setReservationToCancel(id);
    setShowCancelModal(true);
  }

  function closeCancelModal() {
    if (cancelling) return;

    setShowCancelModal(false);
    setReservationToCancel(null);
  }

  return (
    <main className="min-h-full bg-slate-50/50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            <p>{successMessage}</p>

            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss success message"
              className="font-semibold text-emerald-700 hover:text-emerald-900"
            >
              ×
            </button>
          </div>
        )}
        {/* Header */}
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm font-medium text-slate-500">
              Hotel Operations
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Reservations
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage bookings, guest arrivals and departures.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
          >
            <span className="text-lg leading-none">+</span>
            Add Reservation
          </button>
        </div>

        {/* Add / Edit Reservation Modal */}
        {(showAddForm || reservationToEdit !== null) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeReservationForm();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reservation-modal-title"
              className="my-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <h2
                    id="reservation-modal-title"
                    className="text-xl font-bold text-slate-900"
                  >
                    {reservationToEdit ? "Edit Reservation" : "Add Reservation"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {reservationToEdit
                      ? "Update the reservation details."
                      : "Enter the details to create a new reservation."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeReservationForm}
                  aria-label="Close reservation form"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>

              <div className="max-h-[calc(100vh-10rem)] overflow-y-auto p-6">
                <AddReservationForm
                  reservation={reservationToEdit ?? undefined}
                  onSuccess={() => {
                    setSuccessMessage(
                      reservationToEdit
                        ? "Reservation updated successfully."
                        : "Reservation created successfully.",
                    );

                    closeReservationForm();
                    void loadReservations();
                  }}
                  onCancel={closeReservationForm}
                />
              </div>
            </div>
          </div>
        )}
        {/* Statistics */}
        <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Total */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Total Reservations
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {reservations.length.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  All recorded bookings
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-xl">
                📋
              </div>
            </div>
          </div>

          {/* Pending */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">Pending</p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {pendingCount.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  Awaiting confirmation
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl">
                ⏳
              </div>
            </div>
          </div>

          {/* Confirmed */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">Confirmed</p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {confirmedCount.toLocaleString("en-US")}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  Ready for check-in
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
                ✓
              </div>
            </div>
          </div>

          {/* Checked In */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">Checked In</p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {checkedInCount.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  Currently checked-in guests
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl">
                🛎️
              </div>
            </div>
          </div>
        </section>

        {/* Active / History Tabs */}
        <div className="mb-6 flex items-center gap-5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("ACTIVE")}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 pt-2 text-sm font-semibold transition ${
              activeTab === "ACTIVE"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Active
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "ACTIVE"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {activeReservations.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 pt-2 text-sm font-semibold transition ${
              activeTab === "HISTORY"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            History
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "HISTORY"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {historyReservations.length}
            </span>
          </button>
        </div>

        {/* Search & Filter */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-slate-50/70"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">
                🔍 Search &amp; Filter
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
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
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {/* Guest Filter */}
                <div>
                  <label
                    htmlFor="reservation-guest-search"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Guest
                  </label>

                  <input
                    id="reservation-guest-search"
                    type="text"
                    value={guestSearch}
                    onChange={(event) => {
                      setGuestSearch(event.target.value);
                      if (activeTab === "ACTIVE") {
                        setActivePage(1);
                      } else {
                        setHistoryPage(1);
                      }
                    }}
                    placeholder="Search guest name..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>

                {/* Room Filter */}
                <div>
                  <label
                    htmlFor="reservation-room-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Room
                  </label>

                  <select
                    id="reservation-room-filter"
                    value={roomFilter}
                    onChange={(event) => {
                      setRoomFilter(event.target.value);
                      if (activeTab === "ACTIVE") {
                        setActivePage(1);
                      } else {
                        setHistoryPage(1);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  >
                    <option value="">All Rooms</option>

                    {roomOptions.map((room) => (
                      <option key={room.id} value={room.id}>
                        Room {room.number}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div>
                  <label
                    htmlFor="reservation-status-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Status
                  </label>

                  <select
                    id="reservation-status-filter"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      if (activeTab === "ACTIVE") {
                        setActivePage(1);
                      } else {
                        setHistoryPage(1);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  >
                    <option value="">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="CHECKED_IN">Checked In</option>
                    <option value="CHECKED_OUT">Checked Out</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reservation-date-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Date
                  </label>

                  <input
                    id="reservation-date-filter"
                    type="date"
                    value={dateFilter}
                    onChange={(event) => {
                      setDateFilter(event.target.value);
                      if (activeTab === "ACTIVE") {
                        setActivePage(1);
                      } else {
                        setHistoryPage(1);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Reservations Results */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Table Header */}
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {activeTab === "ACTIVE"
                  ? "Active Reservations"
                  : "Reservation History"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? "Loading reservations..."
                  : `Showing ${paginatedReservations.length.toLocaleString(
                      "en-US",
                    )} of ${
                      activeTab === "ACTIVE"
                        ? activeReservations.length
                        : historyReservations.length
                    } reservations`}
              </p>
            </div>

            {hasFilters && !loading && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start text-xs font-semibold text-slate-600 underline underline-offset-4 transition hover:text-slate-900 sm:self-auto"
              >
                Clear active filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-800"
                aria-label="Loading"
              />

              <p className="mt-4 text-sm text-slate-500">
                Loading reservations...
              </p>
            </div>
          ) : displayedReservations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                {hasFilters ? "🔍" : activeTab === "ACTIVE" ? "📅" : "📋"}
              </div>

              <h3 className="text-base font-semibold text-slate-800">
                {hasFilters
                  ? "No matching reservations"
                  : activeTab === "ACTIVE"
                    ? "No active reservations"
                    : "No reservation history"}
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? "Try adjusting your search criteria or clearing the selected filters."
                  : activeTab === "ACTIVE"
                    ? "New reservations will appear here when they are created."
                    : "Completed and cancelled reservations will appear here."}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}

              {!hasFilters && activeTab === "ACTIVE" && (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  + Add Reservation
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Guest
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Room
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Check-in
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Check-out
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Guests
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Total
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Status
                    </th>

                    {activeTab === "ACTIVE" && (
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {paginatedReservations.map((reservation) => {
                    const isBusy = (action: string) =>
                      actionLoading.has(`${reservation.id}-${action}`);

                    const anyActionLoading = Array.from(actionLoading).some(
                      (key) => key.startsWith(`${reservation.id}-`),
                    );

                    return (
                      <tr
                        key={reservation.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* Guest */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                              {(reservation.guest_name || "?")
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <p className="font-semibold text-slate-800">
                                {reservation.guest_name || "Unknown Guest"}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                Reservation #{reservation.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Room */}
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                            {reservation.room_number
                              ? `Room ${reservation.room_number}`
                              : "-"}
                          </span>
                        </td>

                        {/* Check-in */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {formatDate(reservation.check_in)}
                        </td>

                        {/* Check-out */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {formatDate(reservation.check_out)}
                        </td>

                        {/* Guests */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          <span className="font-medium text-slate-800">
                            {reservation.number_of_guests}
                          </span>
                          <span className="ml-1 text-xs text-slate-400">
                            {reservation.number_of_guests === 1
                              ? "guest"
                              : "guests"}
                          </span>
                        </td>
                        {/* Total */}
                        <td className="px-5 py-4">
                          <span className="font-semibold tabular-nums text-slate-900">
                            {formatAmount(reservation.total_amount)}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold ring-1 ring-inset ${getStatusClasses(
                              reservation.status,
                            )}`}
                          >
                            <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                            {getStatusLabel(reservation.status)}
                          </span>
                        </td>

                        {/* Actions */}
                        {activeTab === "ACTIVE" && (
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {reservation.status === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() => openEditForm(reservation)}
                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      void handleConfirm(reservation.id)
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isBusy("confirm")
                                      ? "Confirming..."
                                      : "Confirm"}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      openCancelModal(reservation.id)
                                    }
                                    className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}

                              {reservation.status === "CONFIRMED" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() => openEditForm(reservation)}
                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      void handleCheckIn(reservation.id)
                                    }
                                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isBusy("check-in")
                                      ? "Checking in..."
                                      : "Check-in"}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      openCancelModal(reservation.id)
                                    }
                                    className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}

                              {reservation.status === "CHECKED_IN" && (
                                <button
                                  type="button"
                                  disabled={anyActionLoading}
                                  onClick={() =>
                                    void handleCheckOut(reservation.id)
                                  }
                                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isBusy("check-out")
                                    ? "Checking out..."
                                    : "Check-out"}
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Table Footer */}
          {!loading && displayedReservations.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                Showing{" "}
                {((currentPage - 1) * PAGE_SIZE + 1).toLocaleString("en-US")}
                {"–"}
                {Math.min(
                  currentPage * PAGE_SIZE,
                  displayedReservations.length,
                ).toLocaleString("en-US")}{" "}
                of {displayedReservations.length.toLocaleString("en-US")}{" "}
                reservations
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === "ACTIVE") {
                      setActivePage((page) => Math.max(1, page - 1));
                    } else {
                      setHistoryPage((page) => Math.max(1, page - 1));
                    }
                  }}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="text-xs text-slate-600">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === "ACTIVE") {
                      setActivePage((page) => Math.min(totalPages, page + 1));
                    } else {
                      setHistoryPage((page) => Math.min(totalPages, page + 1));
                    }
                  }}
                  disabled={currentPage === totalPages}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Cancel Reservation Confirmation Modal */}
        {showCancelModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeCancelModal();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="cancel-reservation-title"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl">
                  ⚠️
                </div>

                <div>
                  <h2
                    id="cancel-reservation-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Cancel Reservation?
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Are you sure you want to cancel this reservation? The
                    reservation will remain in the system as cancelled and will
                    be available in History.
                  </p>
                </div>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={closeCancelModal}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Keep Reservation
                </button>

                <button
                  type="button"
                  disabled={cancelling || reservationToCancel === null}
                  onClick={() => {
                    if (reservationToCancel !== null) {
                      void handleCancelReservation(reservationToCancel);
                    }
                  }}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
