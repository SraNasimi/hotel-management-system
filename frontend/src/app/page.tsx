"use client";

import { useEffect, useState } from "react";
import { getDashboard, DashboardData } from "@/lib/dashboard";

export default function Home() {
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
      <main className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-slate-600">Loading dashboard...</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-red-600">
          {error || "Unable to load dashboard."}
        </p>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="w-64 min-h-screen bg-slate-900 text-white">
        <div className="px-6 py-6 border-b border-slate-700">
          <h1 className="text-xl font-bold">Hotel Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            Management System
          </p>
        </div>

        <nav className="px-3 py-5">
          <p className="px-3 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Main Menu
          </p>

          <div className="space-y-1">
            {[
              "Dashboard",
              "Rooms",
              "Guests",
              "Reservations",
              "Housekeeping",
              "Maintenance",
              "Inventory",
              "Guest Requests",
              "Expenses",
              "Purchasing",
              "Employees",
              "Tasks",
              "Reviews",
              "Timeline",
            ].map((item) => (
              <div
                key={item}
                className="px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                {item}
              </div>
            ))}
          </div>
        </nav>
      </aside>

      <main className="flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800">
            Dashboard
          </h1>

          <p className="mt-2 text-slate-500">
            Welcome to Hotel Management System
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Rooms</p>
            <p className="text-3xl font-bold mt-2 text-slate-800">
              {data.rooms.total}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Occupied Rooms</p>
            <p className="text-3xl font-bold mt-2 text-slate-800">
              {data.rooms.occupied}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Upcoming Reservations</p>
            <p className="text-3xl font-bold mt-2 text-slate-800">
              {data.reservations.upcoming}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Pending Requests</p>
            <p className="text-3xl font-bold mt-2 text-slate-800">
              {data.guest_requests.pending}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}