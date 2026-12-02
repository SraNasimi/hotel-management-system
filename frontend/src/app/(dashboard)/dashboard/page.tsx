"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDashboard } from "@/lib/dashboard";
import type { DashboardData } from "@/lib/dashboard";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import RoleDashboard from "./RoleDashboard";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import { formatDate } from "@/i18n/date";
import {
  dashboardText,
  dashboardStatus,
  dashboardExpenseLabel,
  dashboardActivityTitle,
  dashboardActivityDescription,
} from "@/i18n/dashboard";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDateTime(date: string, language: "fa" | "en") {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat(
    language === "fa" ? "fa-IR-u-ca-persian" : "en-GB",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  ).format(parsedDate);
}

const cardClass =
  "block min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2 sm:p-5";

const sectionClass =
  "min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5";

export default function DashboardPage() {
  const router = useRouter();
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();

  const isFa = language === "fa";

  const [today, setToday] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const t = (value: string) => dashboardText(value, language);
  const number = (value: number | string) =>
    formatNumber(Number(value || 0), language);

  useEffect(() => {
    const currentDate = new Date();

    const firstDay = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      1,
    );

    setToday(getLocalDateString(currentDate));
    setFrom(getLocalDateString(firstDay));
    setTo(getLocalDateString(currentDate));
  }, []);

  async function loadDashboard(startDate = from, endDate = to) {
    if (!startDate || !endDate) {
      return;
    }

    try {
      setLoading(true);
      setError("");

      const data = await getDashboard(startDate, endDate);

      setDashboard(data);
    } catch (err) {
      console.error(err);

      const message =
        err instanceof Error ? err.message : t("Failed to load dashboard.");

      setError(message);
      showGlobalError(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (today && from && to) {
      loadDashboard(from, to);
    }

    // Initial dashboard load after local dates are initialized.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  function handleApply() {
    if (!from || !to) {
      setError(t("Please select both dates."));
      return;
    }
    if (from > to) {
      setError(t("From date must be before or equal to To date."));
      return;
    }

    loadDashboard(from, to);
  }

  if (loading && !dashboard) {
    return (
      <div
        dir={direction}
        className="flex min-h-[400px] items-center justify-center"
        role="status"
        aria-live="polite"
      >
        <p className="text-sm text-gray-500">{t("Loading dashboard...")}</p>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div
        dir={direction}
        className="flex min-w-0 flex-col items-start gap-4 p-4 sm:p-6"
      >
        <p className="break-words text-sm text-gray-600" role="alert">
          {error || t("Unable to load dashboard.")}
        </p>

        <button
          type="button"
          onClick={() => loadDashboard(from, to)}
          disabled={loading || !from || !to}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t("Loading...") : t("Retry")}
        </button>
      </div>
    );
  }

  if (
    dashboard.role === "HOUSEKEEPING" ||
    dashboard.role === "MAINTENANCE" ||
    dashboard.role === "INVENTORY" ||
    dashboard.role === "RECEPTION"
  ) {
    return <RoleDashboard dashboard={dashboard} />;
  }

  const rooms = dashboard.hotel_status?.rooms;

  if (!rooms) {
    return (
      <div
        dir={direction}
        className="p-4 text-sm text-gray-600 sm:p-6"
        role="status"
      >
        {t("Room information is unavailable.")}
      </div>
    );
  }

  const todayActivity = dashboard.hotel_status?.today ?? {
    check_ins: 0,
    check_outs: 0,
    new_reservations: 0,
  };

  const attention = {
    housekeeping_pending: dashboard.needs_attention?.housekeeping_pending ?? 0,
    maintenance_open: dashboard.needs_attention?.maintenance_open ?? 0,
    maintenance_urgent: dashboard.needs_attention?.maintenance_urgent ?? 0,
    low_stock: dashboard.needs_attention?.low_stock ?? 0,
    guest_requests: dashboard.needs_attention?.guest_requests ?? 0,
    unread_notifications: dashboard.needs_attention?.unread_notifications ?? 0,
  };

  const analysis = dashboard.analysis;
  const upcomingReservations = dashboard.upcoming_reservations ?? [];
  const recentActivity = dashboard.recent_activity ?? [];

  const maxRevenue = analysis
    ? Math.max(
        ...analysis.room_performance
          .slice(0, 5)
          .map((room) => Number(room.revenue) || 0),
        1,
      )
    : 1;

  return (
    <div dir={direction} className="w-full min-w-0 space-y-5 sm:space-y-7">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          {t("Hotel Dashboard")}
        </h1>

        <p className="text-sm leading-6 text-gray-500">
          {t("A quick overview of your hotel operations.")}
        </p>
      </header>

      {attention.unread_notifications > 0 && (
        <Link
          href="/notifications?filter=UNREAD"
          className="group flex min-w-0 flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 transition hover:border-blue-300 hover:bg-blue-100 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl text-white">
              🔔
            </div>

            <div className="min-w-0">
              <p className="break-words font-semibold text-blue-900">
                {isFa
                  ? `${number(attention.unread_notifications)} اعلان خوانده‌نشده دارید`
                  : `You have ${number(attention.unread_notifications)} unread notification${attention.unread_notifications !== 1 ? "s" : ""}`}
              </p>

              <p className="mt-1 text-sm leading-5 text-blue-700">
                {t("Check your notifications for important hotel updates.")}
              </p>
            </div>
          </div>

          <span className="self-end text-sm font-semibold text-blue-700 transition group-hover:translate-x-1 sm:shrink-0">
            {t("View")} {direction === "rtl" ? "←" : "→"}
          </span>
        </Link>
      )}

      <section
        aria-label={t("Hotel overview")}
        className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4 sm:gap-4"
      >
        <Link href="/rooms" className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-gray-500">{t("Total Rooms")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {number(rooms.total)}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-xl sm:h-11 sm:w-11">
              🏨
            </div>
          </div>

          <p className="mt-3 break-words text-xs text-gray-400">
            {number(rooms.available)} {t("available")}
          </p>
        </Link>

        <Link href="/rooms?status=OCCUPIED" className={cardClass}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-gray-500">{t("Occupied Rooms")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {number(rooms.occupied)}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl sm:h-11 sm:w-11">
              🛏
            </div>
          </div>

          <p className="mt-3 break-words text-xs leading-5 text-gray-400">
            {number(rooms.cleaning)} {t("cleaning")} ·{" "}
            {number(rooms.maintenance)} {t("maintenance")}
          </p>
        </Link>

        <Link
          href={`/reservations?check_in=${today}&status=CHECKED_IN`}
          className={cardClass}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-gray-500">{t("Check-ins Today")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {number(todayActivity.check_ins)}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-xl sm:h-11 sm:w-11">
              ↗️
            </div>
          </div>

          <p className="mt-3 break-words text-xs text-gray-400">
            {t("Actual guest arrivals today")}
          </p>
        </Link>

        <Link
          href={`/reservations?check_out=${today}&status=CHECKED_IN`}
          className={cardClass}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-gray-500">{t("Check-outs Today")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {number(todayActivity.check_outs)}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-xl sm:h-11 sm:w-11">
              ↙️
            </div>
          </div>

          <p className="mt-3 break-words text-xs text-gray-400">
            {t("Rooms will need cleaning")}
          </p>
        </Link>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <section className={sectionClass}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-semibold text-gray-900">
                {t("Today's Activity")}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                {t("What is happening today")}
              </p>
            </div>

            <span className="shrink-0 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500">
              {t("Today")}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
            <Link
              href={`/reservations?check_in=${today}`}
              className="min-w-0 rounded-xl bg-green-50 p-3 transition hover:bg-green-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 sm:p-4"
            >
              <p className="text-xs text-green-700">{t("Check-ins")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-green-900">
                {number(todayActivity.check_ins)}
              </p>
            </Link>

            <Link
              href={`/reservations?check_out=${today}&status=CHECKED_IN`}
              className="min-w-0 rounded-xl bg-orange-50 p-3 transition hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 sm:p-4"
            >
              <p className="text-xs text-orange-700">{t("Check-outs")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-orange-900">
                {number(todayActivity.check_outs)}
              </p>
            </Link>

            <Link
              href="/reservations"
              className="min-w-0 rounded-xl bg-blue-50 p-3 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:p-4"
            >
              <p className="text-xs text-blue-700">{t("New")}</p>

              <p className="mt-2 break-words text-2xl font-bold text-blue-900">
                {number(todayActivity.new_reservations)}
              </p>
            </Link>
          </div>
        </section>

        <section className={sectionClass}>
          <div className="mb-5">
            <h2 className="font-semibold text-gray-900">
              {t("Needs Attention")}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              {t("Items that may require action")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
            <Link
              href="/maintenance?priority=URGENT"
              className="min-w-0 rounded-xl border border-red-100 bg-red-50 p-3 transition hover:bg-red-100"
            >
              <p className="break-words text-xs text-red-600">
                {t("Urgent Maintenance")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-red-700">
                {number(attention.maintenance_urgent)}
              </p>
            </Link>

            <Link
              href="/housekeeping?status=PENDING"
              className="min-w-0 rounded-xl border border-orange-100 bg-orange-50 p-3 transition hover:bg-orange-100"
            >
              <p className="break-words text-xs text-orange-600">
                {t("Housekeeping")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-orange-700">
                {number(attention.housekeeping_pending)}
              </p>
            </Link>

            <Link
              href="/inventory?inventory_status=LOW_STOCK"
              className="min-w-0 rounded-xl border border-yellow-100 bg-yellow-50 p-3 transition hover:bg-yellow-100"
            >
              <p className="break-words text-xs text-yellow-700">
                {t("Low Stock")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-yellow-800">
                {number(attention.low_stock)}
              </p>
            </Link>

            <Link
              href="/maintenance?status=OPEN"
              className="min-w-0 rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="break-words text-xs text-gray-500">
                {t("Open Maintenance")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-gray-800">
                {number(attention.maintenance_open)}
              </p>
            </Link>

            <Link
              href="/guest-requests?status=PENDING"
              className="min-w-0 rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="break-words text-xs text-gray-500">
                {t("Guest Requests")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-gray-800">
                {number(attention.guest_requests)}
              </p>
            </Link>

            <Link
              href="/notifications?filter=UNREAD"
              className="min-w-0 rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="break-words text-xs text-gray-500">
                {t("Notifications")}
              </p>

              <p className="mt-1 break-words text-xl font-bold text-gray-800">
                {number(attention.unread_notifications)}
              </p>
            </Link>
          </div>
        </section>
      </div>

      <section className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <h2 className="font-semibold text-gray-900">
              {t("Upcoming Reservations")}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              {t("Next guests arriving at the hotel")}
            </p>
          </div>

          <span className="self-start rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500 sm:shrink-0">
            {number(upcomingReservations.length)} {t("upcoming")}
          </span>
        </div>

        <div
          className="max-w-full overflow-x-auto overscroll-x-contain"
          role="region"
          aria-label={t("Upcoming reservations table")}
          tabIndex={0}
        >
          <table dir={direction} className="w-full min-w-[600px] text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                {["Guest", "Room", "Check-in", "Check-out", "Status"].map(
                  (heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-3 text-start font-medium sm:px-5"
                    >
                      {t(heading)}
                    </th>
                  ),
                )}
              </tr>
            </thead>

            <tbody>
              {upcomingReservations.map((reservation) => (
                <tr
                  key={reservation.id}
                  role="link"
                  tabIndex={0}
                  aria-label={`${t("Open reservation")} ${number(reservation.id)}`}
                  onClick={() => router.push("/reservations")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      router.push("/reservations");
                    }
                  }}
                  className="cursor-pointer border-t border-gray-100 transition hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500"
                >
                  <td className="max-w-[200px] break-words px-4 py-4 font-medium text-gray-900 sm:px-5">
                    {reservation.guest}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-gray-600 sm:px-5">
                    {t("Room")}{" "}
                    <span dir="ltr">{number(Number(reservation.room))}</span>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-gray-600 sm:px-5">
                    {formatDate(reservation.check_in, language)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-gray-600 sm:px-5">
                    {formatDate(reservation.check_out, language)}
                  </td>

                  <td className="px-4 py-4 sm:px-5">
                    <span className="inline-block whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                      {dashboardStatus(reservation.status, language)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {upcomingReservations.length === 0 && (
            <div className="px-5 py-10 text-center text-sm text-gray-400">
              {t("No upcoming reservations.")}
            </div>
          )}
        </div>
      </section>

      {analysis && (
        <>
          <section className="min-w-0 space-y-4 sm:space-y-5">
            <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-5">
                <h2 className="font-semibold text-gray-900">
                  {t("Performance")}
                </h2>

                <p className="mt-1 text-xs leading-5 text-gray-400">
                  {t("Analyze hotel performance over a selected period")}
                </p>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
                <div className="min-w-0">
                  <label
                    htmlFor="dashboard-from"
                    className="mb-1.5 block text-xs font-medium text-gray-500"
                  >
                    {t("From")}
                  </label>

                  <LocalizedDatePicker
                    value={from}
                    onChange={setFrom}
                    maxDate={to || undefined}
                    placeholder={t("Select start date")}
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="dashboard-to"
                    className="mb-1.5 block text-xs font-medium text-gray-500"
                  >
                    {t("To")}
                  </label>

                  <LocalizedDatePicker
                    value={to}
                    onChange={setTo}
                    minDate={from || undefined}
                    maxDate={today || undefined}
                    placeholder={t("Select end date")}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleApply}
                  disabled={loading || !from || !to}
                  className="w-full rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50 lg:w-auto"
                >
                  {loading ? t("Loading...") : t("Apply")}
                </button>
              </div>

              {error && (
                <p
                  className="mt-4 break-words text-sm text-red-600"
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 sm:gap-4">
              <div className={cardClass}>
                <p className="text-sm text-gray-500">{t("Revenue")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {number(analysis.financial.reservation_revenue)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  {t("Reservation revenue")}
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-gray-500">{t("Expenses")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {number(analysis.financial.expenses)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  {t("Recorded expenses")}
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-gray-800 bg-gray-900 p-4 shadow-sm min-[420px]:col-span-2 md:col-span-1 sm:p-5">
                <p className="text-sm text-gray-300">{t("Net Revenue")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-white">
                  {number(analysis.financial.net_revenue)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  {t("Revenue after expenses")}
                </p>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-4">
              <div className={cardClass}>
                <p className="text-sm text-gray-500">{t("Reservations")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {number(analysis.reservations.total)}
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-gray-500">{t("Occupancy Rate")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {number(analysis.occupancy.occupancy_rate)}%
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-gray-500">{t("Average Stay")}</p>

                <p className="mt-2 break-words text-2xl font-bold text-gray-900">
                  {number(analysis.stay.average_stay)}
                </p>

                <p className="mt-1 text-xs text-gray-400">{t("nights")}</p>
              </div>
            </div>
          </section>

          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
            <section className={sectionClass}>
              <div className="mb-5">
                <h2 className="font-semibold text-gray-900">
                  {t("Top Performing Rooms")}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  {t("Highest revenue during selected period")}
                </p>
              </div>

              <div className="space-y-5">
                {analysis.room_performance.slice(0, 5).map((room, index) => {
                  const revenue = Math.max(0, Number(room.revenue) || 0);
                  const width = Math.min(100, (revenue / maxRevenue) * 100);

                  return (
                    <div key={room.room} className="min-w-0">
                      <div className="mb-2 flex min-w-0 items-center justify-between gap-3 text-sm">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold">
                            {number(index + 1)}
                          </span>

                          <span className="break-words font-medium text-gray-800">
                            {t("Room")} {room.room}
                          </span>
                        </div>

                        <span className="max-w-[50%] shrink-0 break-words text-end font-semibold text-gray-900">
                          {number(room.revenue)}
                        </span>
                      </div>

                      <div
                        className="h-2 overflow-hidden rounded-full bg-gray-100"
                        role="progressbar"
                        aria-label={`${t("Revenue for room")} ${room.room}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(width)}
                      >
                        <div
                          className="h-full rounded-full bg-gray-900 transition-all"
                          style={{ width: `${width}%` }}
                        />
                      </div>

                      <p className="mt-1 text-xs text-gray-400">
                        {number(room.reservations)} {t("reservations")}
                      </p>
                    </div>
                  );
                })}

                {analysis.room_performance.length === 0 && (
                  <p className="py-8 text-center text-sm text-gray-400">
                    {t("No room performance data for this period.")}
                  </p>
                )}
              </div>
            </section>

            <section className={sectionClass}>
              <div className="mb-5">
                <h2 className="font-semibold text-gray-900">
                  {t("Expense Breakdown")}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  {t("Expenses by category")}
                </p>
              </div>

              <div className="space-y-5">
                {analysis.expenses_by_category
                  .filter((item) => Number(item.total) > 0)
                  .map((item) => {
                    const total = Math.max(0, Number(item.total) || 0);
                    const overall = Math.max(
                      0,
                      Number(analysis.financial.expenses) || 0,
                    );

                    const percentage =
                      overall > 0 ? Math.min(100, (total / overall) * 100) : 0;

                    const label = dashboardExpenseLabel(
                      item.category,
                      item.label,
                      language,
                    );

                    return (
                      <div key={item.category} className="min-w-0">
                        <div className="mb-2 flex min-w-0 items-center justify-between gap-3 text-sm">
                          <span className="min-w-0 break-words text-gray-700">
                            {label}
                          </span>

                          <span className="max-w-[50%] shrink-0 break-words text-end font-medium text-gray-900">
                            {number(item.total)}
                          </span>
                        </div>

                        <div
                          className="h-2 overflow-hidden rounded-full bg-gray-100"
                          role="progressbar"
                          aria-label={`${label} ${t("expenses")}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(percentage)}
                        >
                          <div
                            className="h-full rounded-full bg-gray-500 transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}

                {analysis.expenses_by_category.every(
                  (item) => Number(item.total) === 0,
                ) && (
                  <p className="py-8 text-center text-sm text-gray-400">
                    {t("No expenses recorded for this period.")}
                  </p>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      <section className={sectionClass}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold text-gray-900">
              {t("Recent Activity")}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              {t("Latest events in the hotel")}
            </p>
          </div>

          {recentActivity.length > 3 && (
            <Link
              href="/timeline"
              className="shrink-0 text-sm font-medium text-gray-700 transition hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
            >
              {t("View more")}
            </Link>
          )}
        </div>

        <div className="space-y-1">
          {recentActivity.slice(0, 3).map((activity) => (
            <div
              key={activity.id}
              className="flex min-w-0 flex-col gap-2 rounded-xl p-3 transition hover:bg-gray-50 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
            >
              <div className="min-w-0">
                <p className="break-words font-medium text-gray-800">
                  {dashboardActivityTitle(
                    activity.event_type,
                    activity.title,
                    language,
                  )}
                </p>

                <p className="mt-1 break-words text-sm leading-5 text-gray-500">
                  {dashboardActivityDescription(
                    activity.event_type,
                    activity.description,
                    language,
                  )}
                </p>
              </div>

              <p className="shrink-0 text-xs text-gray-400 sm:pt-1">
                {formatDateTime(activity.created_at, language)}
              </p>
            </div>
          ))}

          {recentActivity.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-400">
              {t("No recent activity.")}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
