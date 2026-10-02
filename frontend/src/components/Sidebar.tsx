"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/auth/auth";
import { jwtDecode } from "jwt-decode";
import { useEffect, useState } from "react";

const menuItems = [
  { name: "Dashboard", href: "/dashboard" },
  { name: "Rooms", href: "/rooms" },
  { name: "Guests", href: "/guests" },
  { name: "Reservations", href: "/reservations" },
  { name: "Housekeeping", href: "/housekeeping" },
  { name: "Maintenance", href: "/maintenance" },
  { name: "Inventory", href: "/inventory" },
  { name: "Guest Requests", href: "/guest-requests" },
  { name: "Expenses", href: "/expenses" },
  { name: "Purchasing", href: "/purchasing" },
  { name: "Employees", href: "/employees" },
  { name: "Tasks", href: "/tasks" },
  { name: "Reviews", href: "/reviews" },
  { name: "Timeline", href: "/timeline" },
  { name: "Notifications", href: "/notifications" },
];

const icons: Record<string, string> = {
  Dashboard: "▦",
  Rooms: "▣",
  Guests: "♙",
  Reservations: "▤",
  Housekeeping: "✦",
  Maintenance: "⚙️",
  Inventory: "▥",
  "Guest Requests": "✉️",
  Expenses: "◈",
  Purchasing: "🛒",
  Employees: "♟",
  Tasks: "✓",
  Reviews: "★",
  Timeline: "◷",
  Notifications: "🔔",
};

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState({
    username: "User",
    role: "Staff",
  });

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) return;

    try {
      const decoded = jwtDecode<{
        username?: string;
        role?: string;
      }>(token);

      setCurrentUser({
        username: decoded.username ?? "User",
        role: decoded.role ?? "Staff",
      });
    } catch {
      // Ignore invalid token
    }
  }, []);

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <aside className="w-64 min-h-screen bg-slate-900 text-white flex flex-col">
      {/* Header */}
      <div className="px-6 py-6 border-b border-slate-700">
        <h1 className="text-xl font-bold">
          Hotel Management
        </h1>

        <p className="text-sm text-slate-400 mt-1">
          Management System
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 overflow-y-auto">
        <p className="px-3 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Main Menu
        </p>

        <div className="space-y-1">
          {menuItems.map((item) => {
            const isActive =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition ${
                  isActive
                    ? "bg-slate-700 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <span className="w-6 text-center text-lg">
                  {icons[item.name]}
                </span>

                <span className="text-sm font-medium">
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Current User */}
      <div className="px-5 py-4 border-t border-slate-700">
        <div className="text-sm font-medium">
          {currentUser.username}
        </div>

        <div className="text-xs text-slate-400 mt-1 mb-3">
          {currentUser.role}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-red-600 hover:text-white transition text-left"
        >
          ↪️ Logout
        </button>
      </div>
    </aside>
  );
}