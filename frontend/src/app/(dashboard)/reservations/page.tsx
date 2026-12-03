"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import AddReservationForm from "@/components/AddReservationForm";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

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
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

function getStatusLabel(status: string, isFa: boolean): string {
  const labels: Record<string, [string, string]> = {
    PENDING: ["Pending", "در انتظار تأیید"],
    CONFIRMED: ["Confirmed", "تأییدشده"],
    CHECKED_IN: ["Checked In", "پذیرش‌شده"],
    CHECKED_OUT: ["Checked Out", "تسویه‌شده"],
    CANCELLED: ["Cancelled", "لغوشده"],
  };

  const label = labels[status];
  return label ? label[isFa ? 1 : 0] : status.replaceAll("_", " ");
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
  const { language, direction } = useLanguage();

  const isFa = language === "fa";
  const t = (en: string, fa: string) => (isFa ? fa : en);
  const number = (value: number) => formatNumber(value, language);

  const formatReservationDate = (value: string) => {
    if (!value) return "-";

    const parsed = new Date(`${value}T00:00:00`);

    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(isFa ? "fa-IR-u-ca-persian" : "en-GB");
    }

    return value;
  };

  const formatAmount = (value: string) => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
      return value || "0";
    }

    return amount.toLocaleString(isFa ? "fa-IR" : "en-US", {
      maximumFractionDigits: 2,
    });
  };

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

  // دریافت فیلترهای ارسالی از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const checkIn = params.get("check_in");
    const checkOut = params.get("check_out");
    const status = params.get("status");

    const initialDate = checkIn || checkOut;

    if (initialDate) {
      setDateFilter(initialDate);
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
          : t("Failed to load reservations.", "بارگذاری رزروها ناموفق بود."),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, language]);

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
      t("Failed to check in guest.", "ثبت ورود مهمان ناموفق بود."),
      t("Guest checked in successfully.", "ورود مهمان با موفقیت ثبت شد."),
    );
  }

  async function handleConfirm(id: number) {
    await runReservationAction(
      id,
      "confirm",
      `/reservations/${id}/confirm/`,
      t("Failed to confirm reservation.", "تأیید رزرو ناموفق بود."),
      t("Reservation confirmed successfully.", "رزرو با موفقیت تأیید شد."),
    );
  }

  async function handleCheckOut(id: number) {
    await runReservationAction(
      id,
      "check-out",
      `/reservations/${id}/check-out/`,
      t("Failed to check out guest.", "ثبت خروج مهمان ناموفق بود."),
      t("Guest checked out successfully.", "خروج مهمان با موفقیت ثبت شد."),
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

      setSuccessMessage(
        t("Reservation cancelled successfully.", "رزرو با موفقیت لغو شد."),
      );
    } catch (error) {
      console.error(error);

      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : t(
              "Failed to cancel reservation. Please try again.",
              "لغو رزرو ناموفق بود. لطفاً دوباره تلاش کنید.",
            ),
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

  function resetPage() {
    if (activeTab === "ACTIVE") {
      setActivePage(1);
    } else {
      setHistoryPage(1);
    }
  }

  function clearFilters() {
    setGuestSearch("");
    setRoomFilter("");
    setDateFilter("");
    setStatusFilter("");
    setActivePage(1);
    setHistoryPage(1);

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

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

  const thClass =
    "px-5 py-3.5 text-xs font-semibold tracking-wide text-slate-500";
  return (
    <main
      dir={direction}
      className="min-h-full bg-slate-50/50 p-4 sm:p-6 lg:p-8"
    >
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
              aria-label={t("Dismiss success message", "بستن پیام موفقیت")}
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
              {t("Hotel Operations", "عملیات هتل")}
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {t("Reservations", "رزروها")}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Manage bookings, guest arrivals and departures.",
                "مدیریت رزروها، ورود و خروج مهمانان.",
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
          >
            <span className="text-lg leading-none">+</span>
            {t("Add Reservation", "افزودن رزرو")}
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
                    {reservationToEdit
                      ? t("Edit Reservation", "ویرایش رزرو")
                      : t("Add Reservation", "افزودن رزرو")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {reservationToEdit
                      ? t(
                          "Update the reservation details.",
                          "اطلاعات رزرو را به‌روزرسانی کنید.",
                        )
                      : t(
                          "Enter the details to create a new reservation.",
                          "اطلاعات لازم برای ثبت رزرو جدید را وارد کنید.",
                        )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeReservationForm}
                  aria-label={t("Close reservation form", "بستن فرم رزرو")}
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
                        ? t(
                            "Reservation updated successfully.",
                            "رزرو با موفقیت ویرایش شد.",
                          )
                        : t(
                            "Reservation created successfully.",
                            "رزرو با موفقیت ثبت شد.",
                          ),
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
          {[
            {
              label: t("Total Reservations", "مجموع رزروها"),
              value: reservations.length,
              hint: t("All recorded bookings", "تمام رزروهای ثبت‌شده"),
              icon: "📋",
              color: "bg-slate-100",
            },
            {
              label: t("Pending", "در انتظار تأیید"),
              value: pendingCount,
              hint: t("Awaiting confirmation", "در انتظار تأیید"),
              icon: "⏳",
              color: "bg-amber-50",
            },
            {
              label: t("Confirmed", "تأییدشده"),
              value: confirmedCount,
              hint: t("Ready for check-in", "آماده پذیرش مهمان"),
              icon: "✓",
              color: "bg-blue-50",
            },
            {
              label: t("Checked In", "پذیرش‌شده"),
              value: checkedInCount,
              hint: t("Currently checked-in guests", "مهمانان حاضر در هتل"),
              icon: "🛎️",
              color: "bg-emerald-50",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.label}
                  </p>

                  <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {number(stat.value)}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">{stat.hint}</p>
                </div>

                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${stat.color}`}
                >
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Active / History Tabs */}
        <div className="mb-6 flex items-center gap-5 border-b border-slate-200">
          {(["ACTIVE", "HISTORY"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 pt-2 text-sm font-semibold transition ${
                activeTab === tab
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab === "ACTIVE" ? t("Active", "جاری") : t("History", "تاریخچه")}

              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === tab
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {number(
                  tab === "ACTIVE"
                    ? activeReservations.length
                    : historyReservations.length,
                )}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Filter */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-start transition hover:bg-slate-50/70"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">
                🔍 {t("Search & Filter", "جستجو و فیلتر")}
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {t("Active", "فعال")}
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
                    {t("Guest", "مهمان")}
                  </label>

                  <input
                    id="reservation-guest-search"
                    type="text"
                    value={guestSearch}
                    onChange={(event) => {
                      setGuestSearch(event.target.value);
                      resetPage();
                    }}
                    placeholder={t(
                      "Search guest name...",
                      "جستجوی نام مهمان...",
                    )}
                    className={inputClass}
                  />
                </div>

                {/* Room Filter */}
                <div>
                  <label
                    htmlFor="reservation-room-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {t("Room", "اتاق")}
                  </label>

                  <select
                    id="reservation-room-filter"
                    value={roomFilter}
                    onChange={(event) => {
                      setRoomFilter(event.target.value);
                      resetPage();
                    }}
                    className={inputClass}
                  >
                    <option value="">{t("All Rooms", "همه اتاق‌ها")}</option>

                    {roomOptions.map((room) => (
                      <option key={room.id} value={room.id}>
                        {t("Room", "اتاق")} {room.number}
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
                    {t("Status", "وضعیت")}
                  </label>

                  <select
                    id="reservation-status-filter"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      resetPage();
                    }}
                    className={inputClass}
                  >
                    <option value="">
                      {t("All Statuses", "همه وضعیت‌ها")}
                    </option>

                    {(
                      [
                        "PENDING",
                        "CONFIRMED",
                        "CHECKED_IN",
                        "CHECKED_OUT",
                        "CANCELLED",
                      ] as const
                    ).map((status) => (
                      <option key={status} value={status}>
                        {getStatusLabel(status, isFa)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date Filter */}
                <div>
                  <label
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                    htmlFor="reservation-date-filter"
                  >
                    {t("Date", "تاریخ")}
                  </label>

                  <LocalizedDatePicker
                    value={dateFilter}
                    onChange={(value) => {
                      setDateFilter(value);
                      resetPage();
                    }}
                    placeholder={t("Select date", "انتخاب تاریخ")}
                    className={inputClass}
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
                    {t("Clear Filters", "پاک کردن فیلترها")}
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
                  ? t("Active Reservations", "رزروهای جاری")
                  : t("Reservation History", "تاریخچه رزروها")}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? t("Loading reservations...", "در حال بارگذاری رزروها...")
                  : t(
                      `Showing ${number(paginatedReservations.length)} of ${number(
                        activeTab === "ACTIVE"
                          ? activeReservations.length
                          : historyReservations.length,
                      )} reservations`,
                      `نمایش ${number(
                        paginatedReservations.length,
                      )} از ${number(
                        activeTab === "ACTIVE"
                          ? activeReservations.length
                          : historyReservations.length,
                      )} رزرو`,
                    )}
              </p>
            </div>

            {hasFilters && !loading && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start text-xs font-semibold text-slate-600 underline underline-offset-4 transition hover:text-slate-900 sm:self-auto"
              >
                {t("Clear active filters", "پاک کردن فیلترهای فعال")}
              </button>
            )}
          </div>

          {/* Loading */}
          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-800"
                aria-label={t("Loading", "در حال بارگذاری")}
              />

              <p className="mt-4 text-sm text-slate-500">
                {t("Loading reservations...", "در حال بارگذاری رزروها...")}
              </p>
            </div>
          ) : displayedReservations.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                {hasFilters ? "🔍" : activeTab === "ACTIVE" ? "📅" : "📋"}
              </div>

              <h3 className="text-base font-semibold text-slate-800">
                {hasFilters
                  ? t(
                      "No matching reservations",
                      "رزروی با این مشخصات پیدا نشد",
                    )
                  : activeTab === "ACTIVE"
                    ? t("No active reservations", "رزرو جاری وجود ندارد")
                    : t(
                        "No reservation history",
                        "تاریخچه‌ای از رزروها وجود ندارد",
                      )}
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? t(
                      "Try adjusting your search criteria or clearing the selected filters.",
                      "معیارهای جستجو را تغییر دهید یا فیلترها را پاک کنید.",
                    )
                  : activeTab === "ACTIVE"
                    ? t(
                        "New reservations will appear here when they are created.",
                        "رزروهای جدید پس از ثبت در این قسمت نمایش داده می‌شوند.",
                      )
                    : t(
                        "Completed and cancelled reservations will appear here.",
                        "رزروهای تکمیل‌شده و لغوشده در این قسمت نمایش داده می‌شوند.",
                      )}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  {t("Clear Filters", "پاک کردن فیلترها")}
                </button>
              )}

              {!hasFilters && activeTab === "ACTIVE" && (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  + {t("Add Reservation", "افزودن رزرو")}
                </button>
              )}
            </div>
          ) : (
            /* Reservations Table */
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-start">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    {[
                      t("Guest", "مهمان"),
                      t("Room", "اتاق"),
                      t("Check-in", "ورود"),
                      t("Check-out", "خروج"),
                      t("Guests", "تعداد مهمان"),
                      t("Total", "مبلغ کل"),
                      t("Status", "وضعیت"),
                    ].map((heading) => (
                      <th key={heading} className={`${thClass} text-start`}>
                        {heading}
                      </th>
                    ))}

                    {activeTab === "ACTIVE" && (
                      <th className={`${thClass} text-start`}>
                        {t("Actions", "عملیات")}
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
                                {reservation.guest_name ||
                                  t("Unknown Guest", "مهمان نامشخص")}
                              </p>

                              <p
                                className="mt-1 text-xs text-slate-400"
                                dir="ltr"
                              >
                                {t("Reservation", "رزرو")} #
                                {number(reservation.id)}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Room */}
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                            {reservation.room_number
                              ? `${t("Room", "اتاق")} ${reservation.room_number}`
                              : "-"}
                          </span>
                        </td>

                        {/* Check-in */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {formatReservationDate(reservation.check_in)}
                        </td>

                        {/* Check-out */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {formatReservationDate(reservation.check_out)}
                        </td>

                        {/* Guests */}
                        <td className="px-5 py-4 text-sm text-slate-600">
                          <span className="font-medium text-slate-800">
                            {number(reservation.number_of_guests)}
                          </span>

                          <span className="ms-1 text-xs text-slate-400">
                            {isFa
                              ? "نفر"
                              : reservation.number_of_guests === 1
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
                            <span className="me-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                            {getStatusLabel(reservation.status, isFa)}
                          </span>
                        </td>

                        {/* Actions */}
                        {activeTab === "ACTIVE" && (
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Edit */}
                              {(reservation.status === "PENDING" ||
                                reservation.status === "CONFIRMED") && (
                                <button
                                  type="button"
                                  disabled={anyActionLoading}
                                  onClick={() => openEditForm(reservation)}
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {t("Edit", "ویرایش")}
                                </button>
                              )}

                              {/* Pending Actions */}
                              {reservation.status === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      void handleConfirm(reservation.id)
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isBusy("confirm")
                                      ? t("Confirming...", "در حال تأیید...")
                                      : t("Confirm", "تأیید")}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      openCancelModal(reservation.id)
                                    }
                                    className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {t("Cancel", "لغو")}
                                  </button>
                                </>
                              )}

                              {/* Confirmed Actions */}
                              {reservation.status === "CONFIRMED" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      void handleCheckIn(reservation.id)
                                    }
                                    className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {isBusy("check-in")
                                      ? t(
                                          "Checking in...",
                                          "در حال ثبت ورود...",
                                        )
                                      : t("Check-in", "ثبت ورود")}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={anyActionLoading}
                                    onClick={() =>
                                      openCancelModal(reservation.id)
                                    }
                                    className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {t("Cancel", "لغو")}
                                  </button>
                                </>
                              )}

                              {/* Checked-in Actions */}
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
                                    ? t("Checking out...", "در حال ثبت خروج...")
                                    : t("Check-out", "ثبت خروج")}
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

          {/* Table Footer / Pagination */}
          {!loading && displayedReservations.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {t(
                  `Showing ${number(
                    (currentPage - 1) * PAGE_SIZE + 1,
                  )}–${number(
                    Math.min(
                      currentPage * PAGE_SIZE,
                      displayedReservations.length,
                    ),
                  )} of ${number(displayedReservations.length)} reservations`,
                  `نمایش ${number(
                    (currentPage - 1) * PAGE_SIZE + 1,
                  )} تا ${number(
                    Math.min(
                      currentPage * PAGE_SIZE,
                      displayedReservations.length,
                    ),
                  )} از ${number(displayedReservations.length)} رزرو`,
                )}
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
                  {t("Previous", "قبلی")}
                </button>

                <span className="text-xs text-slate-600">
                  {t(
                    `Page ${number(currentPage)} of ${number(totalPages)}`,
                    `صفحه ${number(currentPage)} از ${number(totalPages)}`,
                  )}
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
                  {t("Next", "بعدی")}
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
                    {t("Cancel Reservation?", "لغو رزرو؟")}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {t(
                      "Are you sure you want to cancel this reservation? The reservation will remain in the system as cancelled and will be available in History.",
                      "آیا مطمئن هستید که می‌خواهید این رزرو را لغو کنید؟ رزرو به‌صورت لغوشده در سیستم باقی می‌ماند و در بخش تاریخچه قابل مشاهده خواهد بود.",
                    )}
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
                  {t("Keep Reservation", "نگه داشتن رزرو")}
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
                  {cancelling
                    ? t("Cancelling...", "در حال لغو...")
                    : t("Confirm Cancellation", "تأیید لغو رزرو")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
