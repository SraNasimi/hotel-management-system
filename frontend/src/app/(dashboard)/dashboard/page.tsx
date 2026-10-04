"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDashboard, DashboardData } from "@/lib/dashboard";

export default function DashboardPage() {
  const router = useRouter();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const result = await getDashboard();
        setData(result);
      } catch (err) {
        console.error(err);
        setError("Unable to load dashboard data.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-slate-600">Loading dashboard...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-red-600">
          {error || "Unable to load dashboard."}
        </p>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-800">
          Dashboard
        </h1>

        <p className="mt-2 text-slate-500">
          Overview of your hotel operations
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => router.push("/rooms")}
          className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
        >
          <p className="text-sm text-slate-500">
            Total Rooms
          </p>

          <p className="text-3xl font-bold text-slate-800 mt-2">
            {data.rooms.total}
          </p>

          <p className="text-sm text-green-600 mt-2">
            {data.rooms.available} available
          </p>
        </button>

        <button
          type="button"
          onClick={() => router.push("/rooms")}
          className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
        >
          <p className="text-sm text-slate-500">
            Occupied Rooms
          </p>

          <p className="text-3xl font-bold text-slate-800 mt-2">
            {data.rooms.occupied}
          </p>

          <p className="text-sm text-slate-500 mt-2">
            {data.rooms.cleaning} cleaning
          </p>
        </button>

        <button
          type="button"
          onClick={() => router.push("/reservations")}
          className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
        >
          <p className="text-sm text-slate-500">
            Upcoming Reservations
          </p>

          <p className="text-3xl font-bold text-slate-800 mt-2">
            {data.reservations.upcoming}
          </p>

          <p className="text-sm text-blue-600 mt-2">
            {data.reservations.today} today
          </p>
        </button>

        <button
          type="button"
          onClick={() => router.push("/guest-requests")}
          className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
        >
          <p className="text-sm text-slate-500">
            Pending Requests
          </p>

          <p className="text-3xl font-bold text-slate-800 mt-2">
            {data.guest_requests.pending}
          </p>

          <p className="text-sm text-slate-500 mt-2">
            Guest requests
          </p>
        </button>
      </div>{/* Today's Activity */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          Today&apos;s Activity
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => router.push("/reservations")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              Check-ins
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.today_activity.check_ins}
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push("/reservations")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              Check-outs
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.today_activity.check_outs}
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push("/reservations")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              New Reservations
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.today_activity.new_reservations}
            </p>
          </button>
        </div>
      </div>

      {/* Upcoming Reservations */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          Upcoming Reservations
        </h2>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {data.upcoming_reservations.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              No upcoming reservations.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="text-left px-6 py-4 font-semibold text-slate-600">
                      Guest
                    </th>

                    <th className="text-left px-6 py-4 font-semibold text-slate-600">
                      Room
                    </th>

                    <th className="text-left px-6 py-4 font-semibold text-slate-600">
                      Check-in
                    </th>

                    <th className="text-left px-6 py-4 font-semibold text-slate-600">
                      Check-out
                    </th>

                    <th className="text-left px-6 py-4 font-semibold text-slate-600">
                      Status
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {data.upcoming_reservations.map((reservation) => (
                    <tr
                      key={reservation.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-6 py-4 font-medium text-slate-800">
                        {reservation.guest}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {reservation.room}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {reservation.check_in}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {reservation.check_out}
                      </td><td className="px-6 py-4">
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                          {reservation.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Operations */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          Operations
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => router.push("/housekeeping")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              Housekeeping
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.housekeeping.pending}
            </p>

            <p className="text-sm text-slate-500 mt-2">
              pending tasks
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push("/maintenance")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              Maintenance
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.maintenance.open}
            </p>

            <p className="text-sm text-red-600 mt-2">
              {data.maintenance.urgent} urgent
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push("/inventory")}
            className="w-full text-left bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition cursor-pointer"
          >
            <p className="text-sm text-slate-500">
              Low Stock
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-2">
              {data.inventory.low_stock}
            </p>

            <p className="text-sm text-slate-500 mt-2">
              inventory items
            </p>
          </button>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mt-8 pb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-slate-800">
            Recent Activity
          </h2>

          <button
            type="button"
            onClick={() => router.push("/timeline")}
            className="text-sm font-medium text-slate-600 hover:text-slate-900 transition"
          >
            View all activity →
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100">
          {data.timeline.recent.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              No recent activity.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.timeline.recent.slice(0, 3).map((event) => (
                <div
                  key={event.id}
                  className="px-6 py-5 flex items-start gap-4"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    ◷
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-medium text-slate-800">
                      {event.title}
                    </h3>

                    <p className="text-sm text-slate-500 mt-1">
                      {event.description}
                    </p><div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-400">
                      <span>{event.event_type}</span>

                      {event.room_number && (
                        <span>
                          Room {event.room_number}
                        </span>
                      )}

                      <span>
                        {new Date(event.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}