"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import AddGuestForm from "@/components/AddGuestForm";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

interface Guest {
  id: number;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  national_id: string;
  nationality: string;
  notes: string;
  created_at: string;
}

interface ReservationSummary {
  id: number;
  guest: number;
  room: number;
  room_number: string | number;
  check_in: string;
  check_out: string;
  status: string;
}

interface ListResponse<T> {
  results?: T[];
}

type GuestTab = "ALL" | "ACTIVE" | "HISTORY";

const translations = {
  fa: {
    hotelOperations: "عملیات هتل",
    title: "مهمان‌ها",
    subtitle: "مدیریت پروفایل مهمان‌ها و تاریخچه رزروها",
    addGuest: "افزودن مهمان",
    totalGuests: "تعداد کل مهمان‌ها",
    registeredProfiles: "پروفایل‌های ثبت‌شده",
    contactInformation: "اطلاعات تماس",
    guestsWithContact: "مهمانان دارای تلفن یا ایمیل",
    nationalities: "ملیت‌ها",
    differentNationalities: "ملیت‌های مختلف",
    allGuests: "همه مهمان‌ها",
    active: "در حال اقامت",
    history: "تاریخچه",
    searchFilter: "جست‌وجو و فیلتر",
    filterActive: "فعال",
    guestName: "نام مهمان",
    searchGuest: "جست‌وجوی مهمان...",
    roomNumber: "شماره اتاق",
    allRooms: "همه اتاق‌ها",
    stayDate: "تاریخ ورود / خروج",
    clearFilters: "پاک کردن فیلترها",
    loading: "در حال بارگذاری مهمان‌ها...",
    noGuests: "مهمانی یافت نشد",
    noMatchingGuests: "مهمانی با این شرایط یافت نشد",
    noRegisteredGuests: "هنوز مهمانی ثبت نشده است.",
    changeSearch: "عبارت جست‌وجو یا فیلترها را تغییر دهید.",
    clearFiltersLower: "پاک کردن فیلترها",
    guestDirectory: "فهرست مهمان‌ها",
    currentlyStaying: "مهمانان حاضر در هتل",
    guestHistory: "تاریخچه مهمان‌ها",
    selectGuest: "برای مشاهده اقامت‌ها، یک مهمان را انتخاب کنید.",
    guests: "مهمان",
    noPhone: "بدون شماره تلفن",
    reservation: "رزرو",
    reservations: "رزرو",
    hideHistory: "بستن تاریخچه",
    stayHistory: "تاریخچه اقامت",
    edit: "ویرایش",
    reservationRecords: "سوابق رزرو برای",
    records: "رکورد",
    room: "اتاق",
    status: "وضعیت",
    checkIn: "ورود",
    checkOut: "خروج",
    noStayRecords: "سابقه اقامتی وجود ندارد",
    noReservations: "رزروی در این دسته‌بندی موجود نیست.",
    email: "ایمیل",
    nationalId: "کد ملی",
    profileAdded: "تاریخ ثبت پروفایل",
    showing: "نمایش",
    of: "از",
    previous: "قبلی",
    page: "صفحه",
    next: "بعدی",
    guestUpdated: "اطلاعات مهمان با موفقیت به‌روزرسانی شد.",
    guestAdded: "مهمان با موفقیت اضافه شد.",
    unexpectedError: "خطای غیرمنتظره‌ای رخ داده است.",
    checkedIn: "در حال اقامت",
    checkedOut: "تسویه‌شده",
    confirmed: "تأییدشده",
    pending: "در انتظار",
    cancelled: "لغوشده",
    unknownStatus: "نامشخص",
    guestFallback: "مهمان",
  },
  en: {
    hotelOperations: "Hotel Operations",
    title: "Guests",
    subtitle: "Manage guest profiles and reservation history.",
    addGuest: "Add Guest",
    totalGuests: "Total Guests",
    registeredProfiles: "Registered guest profiles",
    contactInformation: "Contact Information",
    guestsWithContact: "Guests with phone or email",
    nationalities: "Nationalities",
    differentNationalities: "Different nationalities",
    allGuests: "All Guests",
    active: "Active",
    history: "History",
    searchFilter: "Search & Filter",
    filterActive: "Active",
    guestName: "Guest Name",
    searchGuest: "Search guest...",
    roomNumber: "Room Number",
    allRooms: "All Rooms",
    stayDate: "Check-in / Check-out Date",
    clearFilters: "Clear Filters",
    loading: "Loading guests...",
    noGuests: "No guests found",
    noMatchingGuests: "No matching guests",
    noRegisteredGuests: "There are no registered guests yet.",
    changeSearch: "Try changing your search or filters.",
    clearFiltersLower: "Clear filters",
    guestDirectory: "Guest Directory",
    currentlyStaying: "Currently Staying",
    guestHistory: "Guest History",
    selectGuest: "Select a guest to view their stays.",
    guests: "guests",
    noPhone: "No phone number",
    reservation: "reservation",
    reservations: "reservations",
    hideHistory: "Hide history",
    stayHistory: "Stay history",
    edit: "Edit",
    reservationRecords: "Reservation records for",
    records: "records",
    room: "Room",
    status: "Status",
    checkIn: "Check-in",
    checkOut: "Check-out",
    noStayRecords: "No stay records",
    noReservations: "No reservations are available in this category.",
    email: "Email",
    nationalId: "National ID",
    profileAdded: "Profile added",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    page: "Page",
    next: "Next",
    guestUpdated: "Guest updated successfully.",
    guestAdded: "Guest added successfully.",
    unexpectedError: "An unexpected error occurred.",
    checkedIn: "Checked In",
    checkedOut: "Checked Out",
    confirmed: "Confirmed",
    pending: "Pending",
    cancelled: "Cancelled",
    unknownStatus: "Unknown",
    guestFallback: "Guest",
  },
} as const;

const PAGE_SIZE = 10;

function getList<T>(data: T[] | ListResponse<T>): T[] {
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}

function getGuestName(guest: Guest, fallbackLabel: string) {
  return (
    `${guest.first_name} ${guest.last_name}`.trim() ||
    `${fallbackLabel} #${guest.id}`
  );
}

function getGuestInitials(guest: Guest, language: "fa" | "en") {
  const first = guest.first_name?.trim().charAt(0) || "";
  const last = guest.last_name?.trim().charAt(0) || "";
  return `${first}${last}`.toUpperCase() || (language === "fa" ? "م" : "G");
}

function formatDate(value: string | undefined, language: "fa" | "en") {
  if (!value) return "—";

  const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateOnly
    ? new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3]),
        12,
      )
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(
    language === "fa" ? "fa-IR-u-ca-persian" : "en-GB",
    { year: "numeric", month: "short", day: "numeric" },
  ).format(date);
}

function formatRoomNumber(
  value: string | number | undefined,
  language: "fa" | "en",
) {
  if (value === undefined || value === null || value === "") return "—";
  const numericValue = Number(value);
  return Number.isFinite(numericValue)
    ? formatNumber(numericValue, language)
    : String(value);
}

function getStatusStyle(status: string) {
  switch (status) {
    case "CHECKED_IN":
      return "bg-emerald-50 text-emerald-700";

    case "CHECKED_OUT":
      return "bg-gray-100 text-gray-700";

    case "CONFIRMED":
      return "bg-blue-50 text-blue-700";

    case "PENDING":
      return "bg-amber-50 text-amber-700";

    case "CANCELLED":
      return "bg-red-50 text-red-700";

    default:
      return "bg-gray-100 text-gray-600";
  }
}

function getStatusLabel(
  status: string,
  t: (typeof translations)["fa"] | (typeof translations)["en"],
) {
  switch (status) {
    case "CHECKED_IN":
      return t.checkedIn;
    case "CHECKED_OUT":
      return t.checkedOut;
    case "CONFIRMED":
      return t.confirmed;
    case "PENDING":
      return t.pending;
    case "CANCELLED":
      return t.cancelled;
    default:
      return status ? status.replaceAll("_", " ") : t.unknownStatus;
  }
}

export default function GuestsPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";
  const t = translations[language];

  const [guests, setGuests] = useState<Guest[]>([]);
  const [reservations, setReservations] = useState<ReservationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");

  const [activeTab, setActiveTab] = useState<GuestTab>("ALL");

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);

  const [expandedGuests, setExpandedGuests] = useState<Set<number>>(new Set());

  const [nameSearch, setNameSearch] = useState("");
  const [roomSearch, setRoomSearch] = useState("");
  const [stayDateFilter, setStayDateFilter] = useState("");

  const [showFilters, setShowFilters] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const loadGuests = useCallback(async () => {
    try {
      setLoading(true);

      const [guestsData, reservationsData] = await Promise.all([
        apiFetch("/guests/"),
        apiFetch("/reservations/"),
      ]);

      setGuests(getList<Guest>(guestsData));
      setReservations(getList<ReservationSummary>(reservationsData));
    } catch (error) {
      console.error("Failed to load guests and reservations:", error);

      showGlobalError(
        error instanceof Error ? error.message : t.unexpectedError,
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, t.unexpectedError]);

  useEffect(() => {
    void loadGuests();
  }, [loadGuests]);

  const guestReservations = useMemo(() => {
    const grouped = new Map<number, ReservationSummary[]>();

    reservations.forEach((reservation) => {
      if (!grouped.has(reservation.guest)) {
        grouped.set(reservation.guest, []);
      }

      grouped.get(reservation.guest)?.push(reservation);
    });

    grouped.forEach((items) => {
      items.sort(
        (a, b) =>
          new Date(b.check_in).getTime() - new Date(a.check_in).getTime(),
      );
    });

    return grouped;
  }, [reservations]);

  const roomOptions = useMemo(() => {
    const rooms = new Set<string>();

    reservations.forEach((reservation) => {
      const roomNumber = String(
        reservation.room_number ?? reservation.room ?? "",
      ).trim();

      if (roomNumber) {
        rooms.add(roomNumber);
      }
    });

    return Array.from(rooms).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );
  }, [reservations]);

  const guestReservationStatuses = useMemo(() => {
    const statuses = new Map<number, Set<string>>();

    reservations.forEach((reservation) => {
      if (!statuses.has(reservation.guest)) {
        statuses.set(reservation.guest, new Set());
      }

      statuses.get(reservation.guest)?.add(reservation.status);
    });

    return statuses;
  }, [reservations]);

  const activeGuests = useMemo(
    () =>
      guests.filter((guest) =>
        guestReservationStatuses.get(guest.id)?.has("CHECKED_IN"),
      ),
    [guests, guestReservationStatuses],
  );

  const historyGuests = useMemo(
    () =>
      guests.filter((guest) => {
        const statuses = guestReservationStatuses.get(guest.id);

        return Boolean(
          statuses && statuses.size > 0 && !statuses.has("CHECKED_IN"),
        );
      }),
    [guests, guestReservationStatuses],
  );

  const tabGuests = useMemo(() => {
    if (activeTab === "ACTIVE") return activeGuests;
    if (activeTab === "HISTORY") return historyGuests;
    return guests;
  }, [activeTab, guests, activeGuests, historyGuests]);

  // Filter individual stays according to the selected tab and filters.
  const visibleReservationsByGuest = useMemo(() => {
    const result = new Map<number, ReservationSummary[]>();

    const roomQuery = roomSearch.trim();
    const hasReservationFilters = Boolean(roomQuery || stayDateFilter);

    tabGuests.forEach((guest) => {
      let stays = guestReservations.get(guest.id) || [];

      if (hasReservationFilters) {
        stays = stays.filter((reservation) => {
          const matchesRoom =
            !roomQuery ||
            String(reservation.room_number ?? reservation.room) === roomQuery;

          const matchesStayDate =
            !stayDateFilter ||
            reservation.check_in?.slice(0, 10) === stayDateFilter ||
            reservation.check_out?.slice(0, 10) === stayDateFilter;

          return matchesRoom && matchesStayDate;
        });
      }

      result.set(guest.id, stays);
    });

    return result;
  }, [tabGuests, guestReservations, roomSearch, stayDateFilter]);

  function getVisibleReservations(guestId: number) {
    return visibleReservationsByGuest.get(guestId) || [];
  }

  // Filter guest profiles by name and matching stays.
  const filteredGuests = useMemo(() => {
    const nameQuery = nameSearch.trim().toLowerCase();
    const hasReservationFilters = Boolean(roomSearch.trim() || stayDateFilter);

    return tabGuests.filter((guest) => {
      const matchesName =
        !nameQuery ||
        getGuestName(guest, t.guestFallback).toLowerCase().includes(nameQuery);

      if (!matchesName) return false;

      if (!hasReservationFilters) return true;

      const matchingStays = visibleReservationsByGuest.get(guest.id) || [];

      return matchingStays.length > 0;
    });
  }, [
    tabGuests,
    visibleReservationsByGuest,
    nameSearch,
    roomSearch,
    stayDateFilter,
    language,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredGuests.length / PAGE_SIZE));

  const safePage = Math.min(currentPage, totalPages);

  const paginatedGuests = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredGuests.slice(start, start + PAGE_SIZE);
  }, [filteredGuests, safePage]);

  const guestsWithContact = guests.filter((guest) =>
    Boolean(guest.phone?.trim() || guest.email?.trim()),
  ).length;

  const nationalityCount = new Set(
    guests
      .map((guest) => guest.nationality?.trim().toLowerCase())
      .filter(Boolean),
  ).size;

  const hasFilters = Boolean(nameSearch || roomSearch || stayDateFilter);

  function resetFilters() {
    setNameSearch("");
    setRoomSearch("");
    setStayDateFilter("");
    setCurrentPage(1);
  }

  function changeTab(tab: GuestTab) {
    setActiveTab(tab);
    resetFilters();
    setExpandedGuests(new Set());
  }

  function toggleGuest(guestId: number) {
    setExpandedGuests((previous) => {
      const next = new Set(previous);

      if (next.has(guestId)) {
        next.delete(guestId);
      } else {
        next.add(guestId);
      }

      return next;
    });
  }

  function closeGuestForm() {
    setShowAddForm(false);
    setEditingGuest(null);
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setCurrentPage(1);
  }

  return (
    <main dir={direction} className="min-w-0 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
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
        <header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-sm font-medium text-gray-500">
              {t.hotelOperations}
            </p>

            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
              {t.title}
            </h1>

            <p className="mt-2 text-sm text-gray-500">{t.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingGuest(null);
              setShowAddForm(true);
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-600"
          >
            <span className="text-lg">+</span>
            {t.addGuest}
          </button>
        </header>

        {/* Summary */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              label: t.totalGuests,
              value: guests.length,
              detail: t.registeredProfiles,
              icon: "♙",
              color: "bg-blue-50 text-blue-600",
            },
            {
              label: t.contactInformation,
              value: guestsWithContact,
              detail: t.guestsWithContact,
              icon: "@",
              color: "bg-emerald-50 text-emerald-600",
            },
            {
              label: t.nationalities,
              value: nationalityCount,
              detail: t.differentNationalities,
              icon: "◎",
              color: "bg-violet-50 text-violet-600",
            },
          ].map((item) => (
            <article
              key={item.label}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">
                    {item.label}
                  </p>
                  <p className="mt-3 text-3xl font-bold text-gray-900">
                    {formatNumber(item.value, language, {
                      maximumFractionDigits: 0,
                    })}
                  </p>
                </div>

                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${item.color}`}
                >
                  {item.icon}
                </div>
              </div>

              <p className="mt-3 text-sm text-gray-500">{item.detail}</p>
            </article>
          ))}
        </section>

        {/* Tabs */}
        {!loading && (
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap gap-2 p-3">
              {[
                {
                  id: "ALL" as const,
                  label: t.allGuests,
                  count: guests.length,
                },
                {
                  id: "ACTIVE" as const,
                  label: t.active,
                  count: activeGuests.length,
                },
                {
                  id: "HISTORY" as const,
                  label: t.history,
                  count: historyGuests.length,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => changeTab(tab.id)}
                  aria-pressed={activeTab === tab.id}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    activeTab === tab.id
                      ? "bg-slate-800 text-white"
                      : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {tab.label}
                  <span className="ms-2 opacity-75">{tab.count}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Search & Filter */}
        {!loading && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              className="flex w-full items-center justify-between px-5 py-4 text-start"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-700">
                  🔍 {t.searchFilter}
                </span>

                {hasFilters && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {t.filterActive}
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
                  {/* Guest Name */}
                  <div>
                    <label
                      htmlFor="guest-name-search"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      {t.guestName}
                    </label>

                    <input
                      id="guest-name-search"
                      type="text"
                      value={nameSearch}
                      onChange={(event) =>
                        updateFilter(setNameSearch, event.target.value)
                      }
                      placeholder={t.searchGuest}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                    />
                  </div>

                  {/* Room Number */}
                  <div>
                    <label
                      htmlFor="guest-room-search"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      {t.roomNumber}
                    </label>

                    <select
                      id="guest-room-search"
                      value={roomSearch}
                      onChange={(event) =>
                        updateFilter(setRoomSearch, event.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                    >
                      <option value="">{t.allRooms}</option>

                      {roomOptions.map((roomNumber) => (
                        <option key={roomNumber} value={roomNumber}>
                          {t.roomNumber}{" "}
                          {formatRoomNumber(roomNumber, language)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Stay Date */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      {t.stayDate}
                    </label>

                    <LocalizedDatePicker
                      value={stayDateFilter}
                      onChange={(value) =>
                        updateFilter(setStayDateFilter, value)
                      }
                      placeholder={isPersian ? "انتخاب تاریخ" : "Select date"}
                    />
                  </div>
                </div>

                {hasFilters && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      {t.clearFilters}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
            <p className="text-sm font-medium text-gray-700">{t.loading}</p>
          </div>
        )}

        {/* Empty state */}
        {!loading && filteredGuests.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white px-5 py-12 text-center">
            <div className="text-3xl text-gray-400">⌕</div>

            <h2 className="mt-3 text-lg font-semibold text-gray-900">
              {guests.length === 0 ? t.noGuests : t.noMatchingGuests}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              {guests.length === 0 ? t.noRegisteredGuests : t.changeSearch}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                {t.clearFiltersLower}
              </button>
            )}
          </div>
        )}

        {/* Guest list */}
        {!loading && paginatedGuests.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-5">
              <div>
                <h2 className="font-semibold text-gray-900">
                  {activeTab === "ALL"
                    ? t.guestDirectory
                    : activeTab === "ACTIVE"
                      ? t.currentlyStaying
                      : t.guestHistory}
                </h2>
                <p className="mt-1 text-xs text-gray-500">{t.selectGuest}</p>
              </div>

              <span className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
                {formatNumber(filteredGuests.length, language)} {t.guests}
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {paginatedGuests.map((guest) => {
                const stays = getVisibleReservations(guest.id);
                const isExpanded = expandedGuests.has(guest.id);

                return (
                  <article key={guest.id}>
                    {/* Compact guest row */}
                    <div className="flex flex-col gap-3 px-4 py-4 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                          {getGuestInitials(guest, language)}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-gray-900">
                            {getGuestName(guest, t.guestFallback)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {guest.phone || t.noPhone}
                            {guest.nationality ? ` · ${guest.nationality}` : ""}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {t.guestFallback} #
                            {formatNumber(guest.id, language)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <span className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-medium text-gray-600">
                          {formatNumber(stays.length, language)}{" "}
                          {stays.length === 1 ? t.reservation : t.reservations}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleGuest(guest.id)}
                          aria-expanded={isExpanded}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                            isExpanded
                              ? "border-slate-300 bg-slate-100 text-slate-800"
                              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                          }`}
                        >
                          {isExpanded ? t.hideHistory : t.stayHistory}
                          <span aria-hidden="true">
                            {isExpanded ? "⌃" : "⌄"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingGuest(guest);
                            setShowAddForm(true);
                          }}
                          className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          {t.edit}
                        </button>
                      </div>
                    </div>

                    {/* Expandable stay history */}
                    {isExpanded && (
                      <div className="border-t border-gray-100 bg-slate-50/70 px-4 py-5 sm:px-6">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-gray-800">
                              {t.stayHistory}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                              {t.reservationRecords}{" "}
                              {getGuestName(guest, t.guestFallback)}
                            </p>
                          </div>

                          <span className="text-xs text-gray-500">
                            {formatNumber(stays.length, language)} {t.records}
                          </span>
                        </div>

                        {stays.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                            <table className="w-full min-w-[650px] text-start">
                              <thead className="bg-gray-50">
                                <tr>
                                  {[
                                    t.room,
                                    t.status,
                                    t.checkIn,
                                    t.checkOut,
                                    t.reservation,
                                  ].map((heading) => (
                                    <th
                                      key={heading}
                                      className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500"
                                    >
                                      {heading}
                                    </th>
                                  ))}
                                </tr>
                              </thead>

                              <tbody className="divide-y divide-gray-100">
                                {stays.map((reservation) => (
                                  <tr
                                    key={reservation.id}
                                    className="hover:bg-gray-50"
                                  >
                                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-gray-800">
                                      {t.room}{" "}
                                      {formatRoomNumber(
                                        reservation.room_number ??
                                          reservation.room,
                                        language,
                                      )}
                                    </td>

                                    <td className="whitespace-nowrap px-4 py-3">
                                      <span
                                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${getStatusStyle(
                                          reservation.status,
                                        )}`}
                                      >
                                        {getStatusLabel(reservation.status, t)}
                                      </span>
                                    </td>

                                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                                      {formatDate(
                                        reservation.check_in,
                                        language,
                                      )}
                                    </td>

                                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                                      {formatDate(
                                        reservation.check_out,
                                        language,
                                      )}
                                    </td>

                                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                                      #{reservation.id}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-4 py-8 text-center">
                            <p className="text-sm font-medium text-gray-700">
                              {t.noStayRecords}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {t.noReservations}
                            </p>
                          </div>
                        )}

                        {/* Additional guest information */}
                        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-3">
                          <div>
                            <p className="text-xs text-gray-400">{t.email}</p>
                            <p className="mt-1 break-all text-sm text-gray-700">
                              {guest.email || "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-400">
                              {t.nationalId}
                            </p>
                            <p className="mt-1 text-sm text-gray-700">
                              {guest.national_id || "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-400">
                              {t.profileAdded}
                            </p>
                            <p className="mt-1 text-sm text-gray-700">
                              {formatDate(guest.created_at, language)}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-sm text-gray-500">
                  {t.showing}{" "}
                  <span className="font-semibold text-gray-800">
                    {formatNumber((safePage - 1) * PAGE_SIZE + 1, language)}
                  </span>
                  {"–"}
                  <span className="font-semibold text-gray-800">
                    {formatNumber(
                      Math.min(safePage * PAGE_SIZE, filteredGuests.length),
                      language,
                    )}
                  </span>{" "}
                  {t.of}{" "}
                  <span className="font-semibold text-gray-800">
                    {filteredGuests.length}
                  </span>{" "}
                  {t.guests}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => {
                      setCurrentPage((page) => Math.max(1, page - 1));
                      setExpandedGuests(new Set());
                    }}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.previous}
                  </button>

                  <span className="min-w-20 text-center text-sm font-medium text-gray-600">
                    {t.page} {formatNumber(safePage, language)} {t.of}{" "}
                    {formatNumber(totalPages, language)}
                  </span>

                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => {
                      setCurrentPage((page) => Math.min(totalPages, page + 1));
                      setExpandedGuests(new Set());
                    }}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.next}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Add / Edit Guest */}
      {showAddForm && (
        <AddGuestForm
          guest={editingGuest ?? undefined}
          onSuccess={() => {
            setSuccessMessage(editingGuest ? t.guestUpdated : t.guestAdded);

            closeGuestForm();
            void loadGuests();
          }}
          onCancel={closeGuestForm}
        />
      )}
    </main>
  );
}
