"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDashboard } from "@/lib/dashboard";
import type { DashboardData } from "@/lib/dashboard";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import RoleDashboard from "./RoleDashboard";

function formatNumber(value: number | string) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(date: string) {
  return new Date(date).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const cardClass =
  "block rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md";

export default function DashboardPage() {
  const { showGlobalError } = useGlobalError();

  const today = new Date().toISOString().split("T")[0];

  const firstDay = new Date();
  firstDay.setDate(1);

  const defaultFrom = firstDay.toISOString().split("T")[0];

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(today);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const data = await getDashboard(from, to);
      setDashboard(data);
    } catch (err) {
      console.error(err);

      setError("Failed to load dashboard.");

      showGlobalError(
        err instanceof Error
          ? err.message
          : "Failed to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // Initial dashboard load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleApply() {
    if (!from || !to) {
      setError("Please select both dates.");
      return;
    }

    if (from > to) {
      setError("From date must be before or equal to To date.");
      return;
    }

    loadDashboard();
  }

  if (loading && !dashboard) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <p className="text-sm text-gray-500">Loading dashboard...</p>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="p-6 text-sm text-red-600">
        {error || "Unable to load dashboard."}

        <button
          type="button"
          onClick={loadDashboard}
          className="ml-3 rounded-lg bg-gray-900 px-3 py-2 text-white hover:bg-gray-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // Render the dedicated dashboard for operational staff.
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
      <div className="p-6 text-sm text-red-600">
        Room information is unavailable.
      </div>
    );
  }

  const todayActivity = dashboard.hotel_status?.today ?? {
    check_ins: 0,
    check_outs: 0,
    new_reservations: 0,
  };

  const attention = {
    housekeeping_pending:
      dashboard.needs_attention?.housekeeping_pending ?? 0,
    maintenance_open: dashboard.needs_attention?.maintenance_open ?? 0,
    maintenance_urgent: dashboard.needs_attention?.maintenance_urgent ?? 0,
    low_stock: dashboard.needs_attention?.low_stock ?? 0,
    guest_requests: dashboard.needs_attention?.guest_requests ?? 0,
    unread_notifications:
      dashboard.needs_attention?.unread_notifications ?? 0,
  };

  const analysis = dashboard.analysis;
  const upcomingReservations = dashboard.upcoming_reservations ?? [];
  const recentActivity = dashboard.recent_activity ?? [];const maxRevenue = analysis
    ? Math.max(
        ...analysis.room_performance
          .slice(0, 5)
          .map((room) => Number(room.revenue) || 0),
        1
      )
    : 1;

  return (
    <div className="space-y-7 p-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Hotel Dashboard
        </h1>

        <p className="text-sm text-gray-500">
          A quick overview of your hotel operations.
        </p>
      </div>

      {/* Unread Notifications */}
      {attention.unread_notifications > 0 && (
        <Link
          href="/notifications"
          className="group flex items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 transition hover:border-blue-300 hover:bg-blue-100"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl text-white">
              🔔
            </div>

            <div>
              <p className="font-semibold text-blue-900">
                You have {attention.unread_notifications} unread notification
                {attention.unread_notifications !== 1 ? "s" : ""}
              </p>

              <p className="mt-1 text-sm text-blue-700">
                Check your notifications for important hotel updates.
              </p>
            </div>
          </div>

          <span className="shrink-0 text-sm font-semibold text-blue-700 transition group-hover:translate-x-1">
            View →
          </span>
        </Link>
      )}

      {/* Main KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/rooms" className={cardClass}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Rooms</p>

              <p className="mt-2 text-3xl font-bold text-gray-900">
                {rooms.total}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-xl">
              🏨
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            {rooms.available} available
          </p>
        </Link>

        <Link href="/rooms?status=OCCUPIED" className={cardClass}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500">Occupied Rooms</p>

              <p className="mt-2 text-3xl font-bold text-gray-900">
                {rooms.occupied}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
              🛏
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            {rooms.cleaning} cleaning · {rooms.maintenance} maintenance
          </p>
        </Link>

        <Link href={`/reservations?check_in=${today}`} className={cardClass}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500">Check-ins Today</p>

              <p className="mt-2 text-3xl font-bold text-gray-900">
                {todayActivity.check_ins}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-xl">
              ↗️
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            {todayActivity.new_reservations} new reservations
          </p>
        </Link>

        <Link href={`/reservations?check_out=${today}`} className={cardClass}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500">Check-outs Today</p><p className="mt-2 text-3xl font-bold text-gray-900">
                {todayActivity.check_outs}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-xl">
              ↙️
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            Rooms will need cleaning
          </p>
        </Link>
      </div>

      {/* Today's Activity and Needs Attention */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Today&apos;s Activity
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                What is happening today
              </p>
            </div>

            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500">
              Today
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Link
              href={`/reservations?check_in=${today}`}
              className="rounded-xl bg-green-50 p-4 transition hover:bg-green-100"
            >
              <p className="text-xs text-green-700">Check-ins</p>

              <p className="mt-2 text-2xl font-bold text-green-900">
                {todayActivity.check_ins}
              </p>
            </Link>

            <Link
              href={`/reservations?check_out=${today}`}
              className="rounded-xl bg-orange-50 p-4 transition hover:bg-orange-100"
            >
              <p className="text-xs text-orange-700">Check-outs</p>

              <p className="mt-2 text-2xl font-bold text-orange-900">
                {todayActivity.check_outs}
              </p>
            </Link>

            <Link
              href="/reservations"
              className="rounded-xl bg-blue-50 p-4 transition hover:bg-blue-100"
            >
              <p className="text-xs text-blue-700">New</p>

              <p className="mt-2 text-2xl font-bold text-blue-900">
                {todayActivity.new_reservations}
              </p>
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="font-semibold text-gray-900">
              Needs Attention
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Items that may require action
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Link
              href="/maintenance"
              className="rounded-xl border border-red-100 bg-red-50 p-3 transition hover:bg-red-100"
            >
              <p className="text-xs text-red-600">Urgent Maintenance</p>

              <p className="mt-1 text-xl font-bold text-red-700">
                {attention.maintenance_urgent}
              </p>
            </Link>

            <Link
              href="/housekeeping"
              className="rounded-xl border border-orange-100 bg-orange-50 p-3 transition hover:bg-orange-100"
            >
              <p className="text-xs text-orange-600">Housekeeping</p>

              <p className="mt-1 text-xl font-bold text-orange-700">
                {attention.housekeeping_pending}
              </p>
            </Link>

            <Link
              href="/inventory"
              className="rounded-xl border border-yellow-100 bg-yellow-50 p-3 transition hover:bg-yellow-100"
            >
              <p className="text-xs text-yellow-700">Low Stock</p>

              <p className="mt-1 text-xl font-bold text-yellow-800">
                {attention.low_stock}
              </p>
            </Link><Link
              href="/maintenance"
              className="rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="text-xs text-gray-500">Open Maintenance</p>

              <p className="mt-1 text-xl font-bold text-gray-800">
                {attention.maintenance_open}
              </p>
            </Link>

            <Link
              href="/guest-requests"
              className="rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="text-xs text-gray-500">Guest Requests</p>

              <p className="mt-1 text-xl font-bold text-gray-800">
                {attention.guest_requests}
              </p>
            </Link>

            <Link
              href="/notifications"
              className="rounded-xl border bg-gray-50 p-3 transition hover:bg-gray-100"
            >
              <p className="text-xs text-gray-500">Notifications</p>

              <p className="mt-1 text-xl font-bold text-gray-800">
                {attention.unread_notifications}
              </p>
            </Link>
          </div>
        </section>
      </div>

      {/* Upcoming Reservations */}
      <section className="rounded-2xl border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">
              Upcoming Reservations
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Next guests arriving at the hotel
            </p>
          </div>

          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-500">
            {upcomingReservations.length} upcoming
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left font-medium">Guest</th>
                <th className="px-5 py-3 text-left font-medium">Room</th>
                <th className="px-5 py-3 text-left font-medium">Check-in</th>
                <th className="px-5 py-3 text-left font-medium">Check-out</th>
                <th className="px-5 py-3 text-left font-medium">Status</th>
              </tr>
            </thead>

            <tbody>
              {upcomingReservations.map((reservation) => (
                <tr
                  key={reservation.id}
                  className="border-t transition hover:bg-gray-50"
                >
                  <td className="px-5 py-4 font-medium text-gray-900">
                    {reservation.guest}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    Room {reservation.room}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {formatDate(reservation.check_in)}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {formatDate(reservation.check_out)}
                  </td>

                  <td className="px-5 py-4">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                      {reservation.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {upcomingReservations.length === 0 && (
            <div className="px-5 py-10 text-center text-sm text-gray-400">
              No upcoming reservations.
            </div>
          )}
        </div>
      </section>

      {/* Manager Analysis */}
      {analysis && (
        <><section className="space-y-5">
            <div className="flex flex-col gap-4 rounded-2xl border bg-white p-5 shadow-sm md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Performance
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Analyze hotel performance over a selected period
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    From
                  </label>

                  <input
                    type="date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    To
                  </label>

                  <input
                    type="date"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                    className="rounded-lg border px-3 py-2 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleApply}
                  disabled={loading}
                  className="rounded-lg bg-gray-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Loading..." : "Apply"}
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            {/* Financial Cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Revenue</p>

                <p className="mt-2 text-2xl font-bold text-gray-900">
                  {formatNumber(analysis.financial.reservation_revenue)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  Reservation revenue
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Expenses</p>

                <p className="mt-2 text-2xl font-bold text-gray-900">
                  {formatNumber(analysis.financial.expenses)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  Recorded expenses
                </p>
              </div>

              <div className="rounded-2xl border bg-gray-900 p-5 shadow-sm">
                <p className="text-sm text-gray-300">Net Revenue</p>

                <p className="mt-2 text-2xl font-bold text-white">
                  {formatNumber(analysis.financial.net_revenue)}
                </p>

                <p className="mt-2 text-xs text-gray-400">
                  Revenue after expenses
                </p>
              </div>
            </div>

            {/* Performance Mini Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Reservations</p>

                <p className="mt-2 text-2xl font-bold">
                  {analysis.reservations.total}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Occupancy Rate</p>

                <p className="mt-2 text-2xl font-bold">
                  {analysis.occupancy.occupancy_rate}%
                </p>
              </div><div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Average Stay</p>

                <p className="mt-2 text-2xl font-bold">
                  {analysis.stay.average_stay}
                </p>

                <p className="mt-1 text-xs text-gray-400">nights</p>
              </div>
            </div>
          </section>

          {/* Performance Details */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Top Rooms */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="font-semibold text-gray-900">
                  Top Performing Rooms
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Highest revenue during selected period
                </p>
              </div>

              <div className="space-y-4">
                {analysis.room_performance
                  .slice(0, 5)
                  .map((room, index) => {
                    const revenue = Number(room.revenue) || 0;

                    return (
                      <div key={room.room}>
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <div className="flex items-center gap-3">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold">
                              {index + 1}
                            </span>

                            <span className="font-medium text-gray-800">
                              Room {room.room}
                            </span>
                          </div>

                          <span className="font-semibold text-gray-900">
                            {formatNumber(room.revenue)}
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className="h-full rounded-full bg-gray-900"
                            style={{
                              width: `${(revenue / maxRevenue) * 100}%`,
                            }}
                          />
                        </div>

                        <p className="mt-1 text-xs text-gray-400">
                          {room.reservations} reservations
                        </p>
                      </div>
                    );
                  })}

                {analysis.room_performance.length === 0 && (
                  <p className="py-8 text-center text-sm text-gray-400">
                    No room performance data for this period.
                  </p>
                )}
              </div>
            </section>

            {/* Expense Breakdown */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="font-semibold text-gray-900">
                  Expense Breakdown
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Expenses by category
                </p>
              </div>

              <div className="space-y-4">
                {analysis.expenses_by_category
                  .filter((item) => Number(item.total) > 0)
                  .map((item) => {
                    const total = Number(item.total) || 0;
                    const overall =
                      Number(analysis.financial.expenses) || 1;
                    const percentage = (total / overall) * 100;

                    return (
                      <div key={item.category}>
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <span className="text-gray-700">
                            {item.label}
                          </span><span className="font-medium text-gray-900">
                            {formatNumber(item.total)}
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                          <div
                            className="h-full rounded-full bg-gray-500"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}

                {analysis.expenses_by_category.every(
                  (item) => Number(item.total) === 0
                ) && (
                  <p className="py-8 text-center text-sm text-gray-400">
                    No expenses recorded for this period.
                  </p>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Recent Activity */}
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Recent Activity
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Latest events in the hotel
            </p>
          </div>

          {recentActivity.length > 3 && (
            <Link
              href="/timeline"
              className="text-sm font-medium text-gray-700 transition hover:text-gray-900"
            >
              View more
            </Link>
          )}
        </div>

        <div className="space-y-1">
          {recentActivity.slice(0, 3).map((activity) => (
            <div
              key={activity.id}
              className="flex flex-col gap-2 rounded-xl p-3 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium text-gray-800">
                  {activity.title}
                </p>

                <p className="mt-1 truncate text-sm text-gray-500">
                  {activity.description}
                </p>
              </div>

              <p className="shrink-0 text-xs text-gray-400">
                {formatDateTime(activity.created_at)}
              </p>
            </div>
          ))}

          {recentActivity.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-400">
              No recent activity.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}