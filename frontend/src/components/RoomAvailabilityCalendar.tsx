"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";
import { toEnglishDigits } from "@/i18n/numbers";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";

export interface CalendarReservation {
  id: number;
  room: number | string;
  guest_name: string;
  check_in: string;
  check_out: string;
  status?: string;
}

export interface CalendarMaintenancePeriod {
  id: number;
  maintenance_type: string;
  status: string;
  start_date: string;
  expected_end_date: string;
}

interface CalendarDay {
  date: string;
  day: string;
  isCurrentMonth: boolean;
}

interface Props {
  roomId: number | string;
  roomNumber?: number | string;
  mode?: "view" | "select";
  reservations?: CalendarReservation[];
  maintenancePeriods?: CalendarMaintenancePeriod[];
  checkIn?: string;
  checkOut?: string;
  selecting?: "CHECK_IN" | "CHECK_OUT";
  onSelectDate?: (value: string) => void;
  onClose?: () => void;
  isDateDisabled?: (value: string) => boolean;
  displayedMonth?: Date;
  onMonthChange?: (date: Date) => void;
}

const BLOCKING_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN"];
const ACTIVE_MAINTENANCE_STATUSES = ["PLANNED", "IN_PROGRESS"];

const translations = {
  fa: {
    room: "اتاق",
    calendarTitle: "تقویم وضعیت اتاق",
    calendarDescription: "مشاهده رزروها، دوره‌های تعمیرات و تاریخ‌های آزاد",
    refresh: "به‌روزرسانی",
    loading: "در حال بارگذاری تقویم اتاق...",
    loadError: "بارگذاری تقویم اتاق با مشکل مواجه شد.",
    tryAgain: "تلاش مجدد",
    previousMonth: "ماه قبل",
    nextMonth: "ماه بعد",
    today: "رفتن به امروز",
    selectCheckIn: "تاریخ ورود را انتخاب کنید",
    selectCheckOut: "تاریخ خروج را انتخاب کنید",
    booked: "رزرو شده",
    maintenance: "تعمیرات",
    selectedStay: "بازه اقامت",
    checkInOut: "ورود / خروج",
    dateBooked: "این تاریخ رزرو شده است",
    dateMaintenance: "این تاریخ به دلیل تعمیرات مسدود است",
    close: "بستن",
    available: "آزاد",
    reserved: "رزرو",
    reservationAndMaintenance: "رزرو و تعمیرات",
    availableOnDate: "این اتاق در این تاریخ آزاد است.",
    reservedFor: "رزرو برای",
    maintenanceTitle: "تعمیرات",
    checkOutExcluded: "روز خروج در بازه رزرو محاسبه نمی‌شود",
    reservationNumber: "شماره رزرو",
    status: "وضعیت",
    weekdays: ["ش", "ی", "د", "س", "چ", "پ", "ج"],
    months: [
      "فروردین",
      "اردیبهشت",
      "خرداد",
      "تیر",
      "مرداد",
      "شهریور",
      "مهر",
      "آبان",
      "آذر",
      "دی",
      "بهمن",
      "اسفند",
    ],
    statuses: {
      PLANNED: "برنامه‌ریزی‌شده",
      IN_PROGRESS: "در حال انجام",
      COMPLETED: "تکمیل‌شده",
      CANCELLED: "لغوشده",
      PENDING: "در انتظار",
      CONFIRMED: "تأییدشده",
      CHECKED_IN: "پذیرش‌شده",
      CHECKED_OUT: "خروج‌شده",
    } as Record<string, string>,
    maintenanceTypes: {
      REPAIR: "تعمیر",
      CLEANING: "نظافت",
      INSPECTION: "بازرسی",
      RENOVATION: "بازسازی",
      ELECTRICAL: "تأسیسات برقی",
      PLUMBING: "لوله‌کشی",
      OTHER: "سایر",
    } as Record<string, string>,
  },
  en: {
    room: "Room",
    calendarTitle: "Room Availability Calendar",
    calendarDescription:
      "View reservations, maintenance periods and available dates.",
    refresh: "Refresh",
    loading: "Loading room calendar...",
    loadError: "Unable to load room availability calendar.",
    tryAgain: "Try Again",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    today: "Go to today",
    selectCheckIn: "Select check-in date",
    selectCheckOut: "Select check-out date",
    booked: "Booked",
    maintenance: "Maintenance",
    selectedStay: "Selected stay",
    checkInOut: "Check-in / Check-out",
    dateBooked: "This date is booked",
    dateMaintenance: "This date is blocked for maintenance",
    close: "Close",
    available: "Available",
    reserved: "Reserved",
    reservationAndMaintenance: "Reservation + Maintenance",
    availableOnDate: "This room is available on this date.",
    reservedFor: "Reserved",
    maintenanceTitle: "Maintenance",
    checkOutExcluded: "check-out date excluded",
    reservationNumber: "Reservation",
    status: "Status",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: [],
    statuses: {} as Record<string, string>,
    maintenanceTypes: {} as Record<string, string>,
  },
};

function toDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateParts(date: Date, isPersian: boolean) {
  const formatter = new Intl.DateTimeFormat(
    isPersian ? "fa-IR-u-ca-persian" : "en-US",
    {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    },
  );

  const parts = formatter.formatToParts(date);

  return {
    year: Number(
      toEnglishDigits(parts.find((part) => part.type === "year")?.value ?? ""),
    ),
    month: Number(
      toEnglishDigits(parts.find((part) => part.type === "month")?.value ?? ""),
    ),
    day: Number(
      toEnglishDigits(parts.find((part) => part.type === "day")?.value ?? ""),
    ),
  };
}

function formatDate(value: string, isPersian: boolean) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);

  return new Intl.DateTimeFormat(isPersian ? "fa-IR-u-ca-persian" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getCalendarDays(
  displayedMonth: Date,
  isPersian: boolean,
): CalendarDay[] {
  let firstDay: Date;

  if (isPersian) {
    const firstPersianDay = new DateObject({
      date: displayedMonth,
      calendar: gregorian,
    })
      .convert(persian)
      .toFirstOfMonth();

    firstDay = firstPersianDay.toDate();
  } else {
    firstDay = new Date(
      displayedMonth.getFullYear(),
      displayedMonth.getMonth(),
      1,
    );
  }

  // تقویم فارسی از شنبه و تقویم میلادی از یکشنبه شروع می‌شود.
  const offset = isPersian ? (firstDay.getDay() + 1) % 7 : firstDay.getDay();

  const gridStart = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    firstDay.getDate() - offset,
  );

  const targetParts = getDateParts(displayedMonth, isPersian);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );

    const parts = getDateParts(date, isPersian);

    return {
      date: toDateString(date),
      day: new Intl.NumberFormat(isPersian ? "fa-IR" : "en-US").format(
        parts.day,
      ),
      isCurrentMonth:
        parts.year === targetParts.year && parts.month === targetParts.month,
    };
  });
}

function getLocalizedStatus(
  value: string,
  translationsMap: Record<string, string>,
) {
  const normalized = value.toUpperCase();
  return translationsMap[normalized] ?? normalized.replaceAll("_", " ");
}

export default function RoomAvailabilityCalendar({
  roomId,
  roomNumber,
  mode = "view",
  reservations: suppliedReservations,
  maintenancePeriods: suppliedMaintenance,
  checkIn = "",
  checkOut = "",
  selecting = "CHECK_IN",
  onSelectDate,
  onClose,
  isDateDisabled,
  displayedMonth: controlledMonth,
  onMonthChange,
}: Props) {
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";
  const t = translations[language];

  const today = toDateString(new Date());
  const isSelectMode = mode === "select";

  const [internalReservations, setInternalReservations] = useState<
    CalendarReservation[]
  >([]);

  const [internalMaintenance, setInternalMaintenance] = useState<
    CalendarMaintenancePeriod[]
  >([]);

  const [internalMonth, setInternalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(today);
  const [loading, setLoading] = useState(!isSelectMode);
  const [error, setError] = useState("");

  const displayedMonth = controlledMonth ?? internalMonth;

  const reservations = isSelectMode
    ? (suppliedReservations ?? [])
    : internalReservations;

  const maintenancePeriods = isSelectMode
    ? (suppliedMaintenance ?? [])
    : internalMaintenance;

  const loadCalendar = useCallback(async () => {
    if (isSelectMode) return;

    try {
      setLoading(true);
      setError("");

      const [reservationsData, maintenanceData] = await Promise.all([
        apiFetch("/reservations/"),
        apiFetch(`/rooms/${roomId}/maintenance-calendar/`),
      ]);

      const allReservations: CalendarReservation[] =
        reservationsData.results ?? reservationsData;

      const allMaintenance: CalendarMaintenancePeriod[] =
        maintenanceData.results ?? maintenanceData;

      setInternalReservations(
        allReservations.filter(
          (item) =>
            String(item.room) === String(roomId) &&
            BLOCKING_STATUSES.includes(String(item.status ?? "").toUpperCase()),
        ),
      );

      setInternalMaintenance(
        allMaintenance.filter((item) =>
          ACTIVE_MAINTENANCE_STATUSES.includes(
            String(item.status ?? "").toUpperCase(),
          ),
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message.trim() ? err.message : t.loadError,
      );
    } finally {
      setLoading(false);
    }
  }, [roomId, isSelectMode, t.loadError]);

  useEffect(() => {
    if (!isSelectMode) {
      void loadCalendar();
    }
  }, [loadCalendar, isSelectMode]);

  const calendarDays = useMemo(
    () => getCalendarDays(displayedMonth, isPersian),
    [displayedMonth, isPersian],
  );

  const selectedReservations = reservations.filter(
    (item) => selectedDate >= item.check_in && selectedDate < item.check_out,
  );

  const selectedMaintenance = maintenancePeriods.filter(
    (item) =>
      selectedDate >= item.start_date && selectedDate <= item.expected_end_date,
  );

  function changeMonth(amount: number) {
    let next: Date;

    if (isPersian) {
      const nextPersianMonth = new DateObject({
        date: displayedMonth,
        calendar: gregorian,
      })
        .convert(persian)
        .add(amount, "month")
        .toFirstOfMonth()
        .convert(gregorian);

      next = nextPersianMonth.toDate();
    } else {
      next = new Date(
        displayedMonth.getFullYear(),
        displayedMonth.getMonth() + amount,
        1,
      );
    }

    if (onMonthChange) {
      onMonthChange(next);
    } else {
      setInternalMonth(next);
    }

    if (!isSelectMode) {
      setSelectedDate(toDateString(next));
    }
  }

  function goToToday() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), 1);

    if (onMonthChange) {
      onMonthChange(next);
    } else {
      setInternalMonth(next);
    }

    setSelectedDate(today);
  }

  function getDayEvents(date: string) {
    const dayReservations = reservations.filter(
      (item) => date >= item.check_in && date < item.check_out,
    );

    const dayMaintenance = maintenancePeriods.filter(
      (item) => date >= item.start_date && date <= item.expected_end_date,
    );

    return {
      reservations: dayReservations,
      maintenance: dayMaintenance,
      isOccupied: dayReservations.length > 0,
      isMaintenance: dayMaintenance.length > 0,
    };
  }

  const monthTitle = isPersian
    ? (() => {
        const parts = getDateParts(displayedMonth, true);
        return `${t.months[parts.month - 1]} ${new Intl.NumberFormat("fa-IR", {
          useGrouping: false,
        }).format(parts.year)}`;
      })()
    : displayedMonth.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });

  return (
    <section
      dir={direction}
      className={
        isSelectMode
          ? "w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-lg"
          : "mx-auto mt-4 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      }
    >
      {!isSelectMode && (
        <div className="border-b border-slate-100 px-3 py-3">
          <p className="text-xs text-slate-500">
            {t.room} {roomNumber}
          </p>

          <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                {t.calendarTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {t.calendarDescription}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadCalendar()}
              disabled={loading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {t.refresh}
            </button>
          </div>
        </div>
      )}

      <div className={isSelectMode ? "" : "p-3 sm:p-4"}>
        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
            <p className="mt-3 text-sm text-slate-500">{t.loading}</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-center">
            <p className="text-sm text-red-700">{error}</p>

            <button
              type="button"
              onClick={() => void loadCalendar()}
              className="mt-3 rounded-lg bg-white px-4 py-2 text-sm font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50"
            >
              {t.tryAgain}
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <div
              className={`mb-3 flex items-center justify-between gap-2 ${
                isPersian ? "flex-row-reverse" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label={t.previousMonth}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-600 transition hover:bg-slate-50"
              >
                {isPersian ? "›" : "‹"}
              </button>

              <div className="text-center">
                <h3 className="text-sm font-semibold text-slate-800">
                  {monthTitle}
                </h3>

                {!isSelectMode && (
                  <button
                    type="button"
                    onClick={goToToday}
                    className="mt-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    {t.today}
                  </button>
                )}

                {isSelectMode && (
                  <p className="mt-1 text-xs text-slate-500">
                    {selecting === "CHECK_IN"
                      ? t.selectCheckIn
                      : t.selectCheckOut}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label={t.nextMonth}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-lg text-slate-600 transition hover:bg-slate-50"
              >
                {isPersian ? "‹" : "›"}
              </button>
            </div>

            {isSelectMode && (
              <div className="mb-3 flex flex-wrap justify-center gap-3 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-rose-100" />
                  {t.booked}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-orange-100" />
                  {t.maintenance}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-slate-100" />
                  {t.selectedStay}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-slate-900" />
                  {t.checkInOut}
                </span>
              </div>
            )}

            <div
              className={`grid grid-cols-7 ${
                isSelectMode ? "gap-1 sm:gap-2" : "gap-1"
              }`}
            >
              {t.weekdays.map((day) => (
                <div
                  key={day}
                  className={`text-center text-xs font-semibold text-slate-400 ${
                    isSelectMode ? "py-2" : "py-1"
                  }`}
                >
                  {day}
                </div>
              ))}

              {calendarDays.map((day) => {
                const events = getDayEvents(day.date);
                const isToday = today === day.date;

                if (isSelectMode) {
                  const isPast = day.date < today;
                  const isCheckIn = day.date === checkIn;
                  const isCheckOut = day.date === checkOut;

                  const inRange =
                    Boolean(checkIn && checkOut) &&
                    day.date > checkIn &&
                    day.date < checkOut;

                  const parentDisabled = isDateDisabled?.(day.date) ?? false;
                  const disabled =
                    !day.isCurrentMonth || isPast || parentDisabled;

                  let style = "text-slate-700 hover:bg-slate-100";

                  if (events.isOccupied) {
                    style =
                      "cursor-not-allowed bg-rose-100 text-rose-700 line-through";
                  } else if (events.isMaintenance) {
                    style = "bg-orange-100 text-orange-700 hover:bg-orange-200";
                  }

                  if (disabled) {
                    style += " cursor-not-allowed opacity-50";
                  }

                  if (inRange) {
                    style = "bg-slate-100 text-slate-800";
                  }

                  if (isCheckIn || isCheckOut) {
                    style =
                      "bg-slate-900 font-semibold text-white hover:bg-slate-800";
                  }

                  return (
                    <button
                      key={day.date}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectDate?.(day.date)}
                      title={
                        events.isOccupied
                          ? t.dateBooked
                          : events.isMaintenance
                            ? t.dateMaintenance
                            : undefined
                      }
                      className={`h-9 rounded-lg text-sm transition ${style} ${
                        isToday && !isCheckIn && !isCheckOut
                          ? "font-bold underline decoration-2 underline-offset-4"
                          : ""
                      }`}
                    >
                      {day.day}
                    </button>
                  );
                }

                let statusStyle =
                  "border-slate-100 bg-green-50 text-green-800 hover:bg-green-100";

                if (events.isOccupied && events.isMaintenance) {
                  statusStyle =
                    "border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100";
                } else if (events.isMaintenance) {
                  statusStyle =
                    "border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100";
                } else if (events.isOccupied) {
                  statusStyle =
                    "border-red-200 bg-red-50 text-red-800 hover:bg-red-100";
                }

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDate(day.date)}
                    title={[
                      formatDate(day.date, isPersian),
                      ...events.reservations.map(
                        (item) => `${t.reservedFor}: ${item.guest_name}`,
                      ),
                      ...events.maintenance.map(
                        (item) =>
                          `${t.maintenanceTitle}: ${getLocalizedStatus(
                            item.maintenance_type,
                            t.maintenanceTypes,
                          )}`,
                      ),
                    ].join(" | ")}
                    className={`relative flex min-h-9 flex-col items-center justify-center rounded-lg border p-0.5 text-xs transition sm:min-h-11 sm:p-1 ${statusStyle} ${
                      !day.isCurrentMonth ? "opacity-35" : ""
                    } ${
                      selectedDate === day.date
                        ? "ring-2 ring-slate-700 ring-offset-1"
                        : ""
                    } ${
                      isToday
                        ? "font-bold underline decoration-2 underline-offset-4"
                        : ""
                    }`}
                  >
                    <span>{day.day}</span>

                    <span className="mt-0.5 flex gap-1">
                      {events.isOccupied && (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      )}
                      {events.isMaintenance && (
                        <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {isSelectMode ? (
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-sm font-medium text-slate-500 hover:text-slate-800"
                >
                  {t.close}
                </button>
              </div>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="h-3 w-3 rounded bg-green-100 ring-1 ring-green-200" />
                    {t.available}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="h-3 w-3 rounded bg-red-100 ring-1 ring-red-200" />
                    {t.reserved}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="h-3 w-3 rounded bg-orange-100 ring-1 ring-orange-200" />
                    {t.maintenance}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="h-3 w-3 rounded bg-purple-100 ring-1 ring-purple-200" />
                    {t.reservationAndMaintenance}
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <h4 className="text-sm font-semibold text-slate-800">
                    {formatDate(selectedDate, isPersian)}
                  </h4>

                  {selectedReservations.length === 0 &&
                    selectedMaintenance.length === 0 && (
                      <p className="mt-2 text-xs text-green-700">
                        {t.availableOnDate}
                      </p>
                    )}

                  {selectedReservations.map((item) => (
                    <div
                      key={`reservation-${item.id}`}
                      className="mt-2 rounded-lg border border-red-100 bg-white p-2"
                    >
                      <p className="text-xs font-medium text-red-700">
                        {t.reservedFor} · {item.guest_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(item.check_in, isPersian)} –{" "}
                        {formatDate(item.check_out, isPersian)} (
                        {t.checkOutExcluded})
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t.reservationNumber} #
                        {new Intl.NumberFormat(
                          isPersian ? "fa-IR" : "en-US",
                        ).format(item.id)}
                      </p>
                    </div>
                  ))}

                  {selectedMaintenance.map((item) => (
                    <div
                      key={`maintenance-${item.id}`}
                      className="mt-2 rounded-lg border border-orange-100 bg-white p-2"
                    >
                      <p className="text-xs font-medium text-orange-700">
                        {t.maintenanceTitle} ·{" "}
                        {getLocalizedStatus(
                          item.maintenance_type,
                          t.maintenanceTypes,
                        )}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(item.start_date, isPersian)} –{" "}
                        {formatDate(item.expected_end_date, isPersian)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t.status}:{" "}
                        {getLocalizedStatus(item.status, t.statuses)}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
