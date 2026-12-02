"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { DashboardData } from "@/lib/dashboard";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import { formatDate } from "@/i18n/date";
import { dashboardText, dashboardStatus } from "@/i18n/dashboard";

type RoleDashboardProps = {
  dashboard: DashboardData;
};

type RoleShellProps = {
  title: string;
  description: string;
  unreadNotifications: number;
  children: ReactNode;
};

const cardClass =
  "block min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-5";

function StatCard({
  title,
  value,
  description,
  color = "blue",
}: {
  title: string;
  value: string | number;
  description?: string;
  color?: "blue" | "green" | "amber" | "red" | "purple";
}) {
  const { language } = useLanguage();

  const styles = {
    blue: {
      icon: "bg-blue-50 text-blue-600",
      symbol: "↗",
    },
    green: {
      icon: "bg-emerald-50 text-emerald-600",
      symbol: "✓",
    },
    amber: {
      icon: "bg-orange-50 text-orange-600",
      symbol: "!",
    },
    red: {
      icon: "bg-red-50 text-red-600",
      symbol: "!",
    },
    purple: {
      icon: "bg-purple-50 text-purple-600",
      symbol: "●",
    },
  };

  const selected = styles[color];
  const numericValue = typeof value === "number" ? value : Number(value);

  const displayedValue = Number.isFinite(numericValue)
    ? formatNumber(numericValue, language)
    : value;

  return (
    <article className="group min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium leading-5 text-gray-500">
            {dashboardText(title, language)}
          </p>

          <p className="mt-2 break-words text-3xl font-bold tracking-tight text-gray-900">
            {displayedValue}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${selected.icon}`}
          aria-hidden="true"
        >
          {selected.symbol}
        </div>
      </div>

      {description && (
        <p className="mt-3 text-sm leading-6 text-gray-500">
          {dashboardText(description, language)}
        </p>
      )}
    </article>
  );
}

function PageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { language } = useLanguage();

  return (
    <header className="flex min-w-0 flex-col gap-1">
      <h1 className="break-words text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
        {dashboardText(title, language)}
      </h1>

      <p className="max-w-3xl break-words text-sm leading-6 text-gray-500">
        {dashboardText(description, language)}
      </p>
    </header>
  );
}

function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  const { language } = useLanguage();

  return (
    <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
      <h2 className="break-words text-base font-semibold text-gray-900 sm:text-lg">
        {dashboardText(title, language)}
      </h2>

      {action}
    </div>
  );
}

function ActionCard({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href: string;
}) {
  const { language, direction } = useLanguage();

  const themes = {
    Reservations: {
      icon: "▣",
      color: "bg-blue-100 text-blue-700",
      border: "group-hover:border-blue-300",
      glow: "group-hover:bg-blue-50",
    },
    Guests: {
      icon: "♙",
      color: "bg-violet-100 text-violet-700",
      border: "group-hover:border-violet-300",
      glow: "group-hover:bg-violet-50",
    },
    "Guest Requests": {
      icon: "✉",
      color: "bg-amber-100 text-amber-700",
      border: "group-hover:border-amber-300",
      glow: "group-hover:bg-amber-50",
    },
    "My Housekeeping Tasks": {
      icon: "✓",
      color: "bg-emerald-100 text-emerald-700",
      border: "group-hover:border-emerald-300",
      glow: "group-hover:bg-emerald-50",
    },
    Rooms: {
      icon: "⌂",
      color: "bg-cyan-100 text-cyan-700",
      border: "group-hover:border-cyan-300",
      glow: "group-hover:bg-cyan-50",
    },
    "Maintenance Tickets": {
      icon: "⚙",
      color: "bg-rose-100 text-rose-700",
      border: "group-hover:border-rose-300",
      glow: "group-hover:bg-rose-50",
    },
    Inventory: {
      icon: "▤",
      color: "bg-orange-100 text-orange-700",
      border: "group-hover:border-orange-300",
      glow: "group-hover:bg-orange-50",
    },
    Purchasing: {
      icon: "🛒",
      color: "bg-indigo-100 text-indigo-700",
      border: "group-hover:border-indigo-300",
      glow: "group-hover:bg-indigo-50",
    },
    Notifications: {
      icon: "♧",
      color: "bg-sky-100 text-sky-700",
      border: "group-hover:border-sky-300",
      glow: "group-hover:bg-sky-50",
    },
  };

  const theme = themes[title as keyof typeof themes] ?? {
    icon: "→",
    color: "bg-slate-100 text-slate-700",
    border: "group-hover:border-slate-300",
    glow: "group-hover:bg-slate-50",
  };

  return (
    <Link
      href={href}
      dir={direction}
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:p-6 ${theme.border} ${theme.glow}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl font-semibold ${theme.color}`}
          aria-hidden="true"
        >
          {theme.icon}
        </div>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg text-gray-500 transition-all duration-200 group-hover:translate-x-1 group-hover:bg-white group-hover:text-gray-900">
          {direction === "rtl" ? "←" : "→"}
        </span>
      </div>

      <h3 className="mt-5 break-words text-base font-bold text-gray-900 transition-colors group-hover:text-blue-700">
        {dashboardText(title, language)}
      </h3>

      <p className="mt-2 flex-1 text-sm leading-6 text-gray-500">
        {dashboardText(description, language)}
      </p>

      <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-700">
        {dashboardText("Open section", language)}
        <span className="transition-transform duration-200 group-hover:translate-x-1">
          {direction === "rtl" ? "←" : "→"}
        </span>
      </div>
    </Link>
  );
}

function NotificationsCard({
  unreadNotifications,
}: {
  unreadNotifications: number;
}) {
  const { language, direction } = useLanguage();

  const formattedCount = formatNumber(unreadNotifications, language);

  return (
    <Link
      href="/notifications"
      dir={direction}
      className="group flex min-w-0 flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 transition hover:border-blue-300 hover:bg-blue-100 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
    >
      <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl text-white">
          🔔
        </div>

        <div className="min-w-0">
          <h2 className="break-words font-semibold text-blue-900">
            {dashboardText("Notifications", language)}
          </h2>

          <p className="mt-1 break-words text-sm leading-5 text-blue-700">
            {language === "fa"
              ? `${formattedCount} اعلان خوانده‌نشده دارید.`
              : `You have ${formattedCount} unread notification${unreadNotifications === 1 ? "" : "s"}.`}
          </p>
        </div>
      </div>

      <span className="self-end whitespace-nowrap text-sm font-semibold text-blue-700 transition group-hover:translate-x-1 sm:shrink-0">
        {dashboardText("View notifications", language)}{" "}
        {direction === "rtl" ? "←" : "→"}
      </span>
    </Link>
  );
}

function EmptyState({ message }: { message: string }) {
  const { language } = useLanguage();

  return (
    <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-8 text-center">
      <p className="text-sm text-gray-500">
        {dashboardText(message, language)}
      </p>
    </div>
  );
}

function ReservationsTable({
  reservations,
}: {
  reservations: NonNullable<DashboardData["upcoming_reservations"]>;
}) {
  const { language, direction } = useLanguage();

  if (reservations.length === 0) {
    return <EmptyState message="No upcoming reservations to display." />;
  }

  const headings = ["Guest", "Room", "Check-in", "Check-out", "Status"];

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-auto rounded-2xl border border-gray-200 bg-white">
      <table
        dir={direction}
        className="min-w-[680px] divide-y divide-gray-200 text-sm"
      >
        <thead className="bg-gray-50">
          <tr>
            {headings.map((heading) => (
              <th
                key={heading}
                scope="col"
                className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {dashboardText(heading, language)}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {reservations.map((reservation) => (
            <tr
              key={reservation.id}
              className="transition-colors hover:bg-gray-50"
            >
              <td className="whitespace-nowrap px-4 py-3.5 font-medium text-gray-900">
                {reservation.guest}
              </td>

              <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                {language === "fa" ? "اتاق" : "Room"}{" "}
                <span dir="ltr">
                  {formatNumber(Number(reservation.room), language)}
                </span>
              </td>

              <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                {formatDate(reservation.check_in, language)}
              </td>

              <td className="whitespace-nowrap px-4 py-3.5 text-gray-600">
                {formatDate(reservation.check_out, language)}
              </td>

              <td className="whitespace-nowrap px-4 py-3.5">
                <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  {dashboardStatus(reservation.status, language)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QuickAccess({
  items,
}: {
  items: Array<{
    title: string;
    description: string;
    href: string;
  }>;
}) {
  const { language } = useLanguage();

  return (
    <section className="min-w-0">
      <SectionHeader title="Quick Access" />

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <ActionCard key={item.href} {...item} />
        ))}
      </div>
    </section>
  );
}

function RoleShell({
  title,
  description,
  unreadNotifications,
  children,
}: RoleShellProps) {
  const { direction } = useLanguage();

  return (
    <div dir={direction} className="w-full min-w-0 space-y-5 sm:space-y-7">
      <PageHeader title={title} description={description} />

      <NotificationsCard unreadNotifications={unreadNotifications} />

      <div className="min-w-0 space-y-5 sm:space-y-7">{children}</div>
    </div>
  );
}

export default function RoleDashboard({ dashboard }: RoleDashboardProps) {
  const { language, direction } = useLanguage();

  const role = dashboard.role;

  const unreadNotifications =
    dashboard.needs_attention?.unread_notifications ?? 0;

  const rooms = dashboard.hotel_status?.rooms;
  const requests = dashboard.guest_requests;

  if (role === "RECEPTION") {
    const today = dashboard.hotel_status?.today;
    const reservations = dashboard.upcoming_reservations ?? [];
    const pendingRequests = dashboard.needs_attention?.guest_requests ?? 0;

    return (
      <RoleShell
        title="Reception Dashboard"
        description="Manage daily arrivals, departures, reservations, and guest requests."
        unreadNotifications={unreadNotifications}
      >
        <section className="min-w-0">
          <SectionHeader title="Today's Overview" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Today's Check-ins"
              value={today?.check_ins ?? 0}
              description="Guests scheduled to arrive today"
              color="green"
            />

            <StatCard
              title="Today's Check-outs"
              value={today?.check_outs ?? 0}
              description="Guests scheduled to leave today"
              color="amber"
            />

            <StatCard
              title="New Reservations"
              value={today?.new_reservations ?? 0}
              description="Reservations created today"
              color="blue"
            />
          </div>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Room Status" />

          <div className="grid min-w-0 grid-cols-1 gap-3 min-[520px]:grid-cols-2 xl:grid-cols-5 sm:gap-4">
            <StatCard title="Total Rooms" value={rooms?.total ?? 0} />
            <StatCard
              title="Available"
              value={rooms?.available ?? 0}
              color="green"
            />
            <StatCard
              title="Occupied"
              value={rooms?.occupied ?? 0}
              color="blue"
            />
            <StatCard
              title="Cleaning"
              value={rooms?.cleaning ?? 0}
              color="amber"
            />
            <StatCard
              title="Maintenance"
              value={rooms?.maintenance ?? 0}
              color="red"
            />
          </div>

          <p className="mt-3 text-xs leading-5 text-gray-500 sm:text-sm">
            {dashboardText(
              "Room status is displayed for operational reference.",
              language,
            )}
          </p>
        </section>

        <section className="min-w-0">
          <SectionHeader
            title="Upcoming Reservations"
            action={
              <Link
                href="/reservations"
                className="shrink-0 text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                {dashboardText("View all", language)}{" "}
                {direction === "rtl" ? "←" : "→"}
              </Link>
            }
          />

          <ReservationsTable reservations={reservations} />
        </section>

        <section className="min-w-0">
          <SectionHeader title="Guest Requests" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Pending Requests"
              value={pendingRequests}
              description="Requests awaiting attention"
              color="amber"
            />

            <StatCard
              title="Unread Notifications"
              value={unreadNotifications}
              description="Notifications that have not been read"
              color="purple"
            />
          </div>
        </section>

        <QuickAccess
          items={[
            {
              title: "Reservations",
              description: "View and manage guest reservations.",
              href: "/reservations",
            },
            {
              title: "Guests",
              description: "View guest records and information.",
              href: "/guests",
            },
            {
              title: "Guest Requests",
              description: "Review and follow up on guest requests.",
              href: "/guest-requests",
            },
            {
              title: "Notifications",
              description: "Check your latest notifications.",
              href: "/notifications",
            },
          ]}
        />
      </RoleShell>
    );
  }

  if (role === "HOUSEKEEPING") {
    const tasks = dashboard.my_tasks;

    return (
      <RoleShell
        title="Housekeeping Dashboard"
        description="Manage your assigned housekeeping tasks and related guest requests."
        unreadNotifications={unreadNotifications}
      >
        <section className="min-w-0">
          <SectionHeader title="My Tasks" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Tasks"
              value={tasks?.total ?? 0}
              description="Tasks assigned to you"
            />

            <StatCard
              title="Pending Tasks"
              value={tasks?.pending ?? 0}
              description="Tasks waiting to start"
              color="amber"
            />

            <StatCard
              title="In Progress"
              value={tasks?.in_progress ?? 0}
              description="Tasks currently in progress"
              color="blue"
            />

            <StatCard
              title="Completed Tasks"
              value={tasks?.completed ?? 0}
              description="Tasks completed"
              color="green"
            />
          </div>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Guest Requests" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Pending Requests"
              value={requests?.pending ?? 0}
              color="amber"
            />

            <StatCard
              title="Requests In Progress"
              value={requests?.in_progress ?? 0}
              color="blue"
            />
          </div>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Room Overview" />

          <div className="grid min-w-0 grid-cols-1 gap-3 min-[520px]:grid-cols-2 xl:grid-cols-5 sm:gap-4">
            <StatCard title="Total Rooms" value={rooms?.total ?? 0} />
            <StatCard
              title="Available"
              value={rooms?.available ?? 0}
              color="green"
            />
            <StatCard
              title="Occupied"
              value={rooms?.occupied ?? 0}
              color="blue"
            />
            <StatCard
              title="Cleaning"
              value={rooms?.cleaning ?? 0}
              color="amber"
            />
            <StatCard
              title="Maintenance"
              value={rooms?.maintenance ?? 0}
              color="red"
            />
          </div>

          <p className="mt-3 break-words text-xs leading-5 text-gray-500 sm:text-sm">
            {dashboardText(
              "Room information is read-only. You cannot change room status from this dashboard.",
              language,
            )}
          </p>
        </section>

        <QuickAccess
          items={[
            {
              title: "My Housekeeping Tasks",
              description: "View and manage your assigned housekeeping tasks.",
              href: "/housekeeping",
            },
            {
              title: "Guest Requests",
              description: "Review housekeeping-related guest requests.",
              href: "/guest-requests",
            },
            {
              title: "Rooms",
              description: "View room status without editing it.",
              href: "/rooms",
            },
            {
              title: "Notifications",
              description: "Check your latest notifications.",
              href: "/notifications",
            },
          ]}
        />
      </RoleShell>
    );
  }

  if (role === "MAINTENANCE") {
    const maintenance = dashboard.my_maintenance;

    return (
      <RoleShell
        title="Maintenance Dashboard"
        description="Track your assigned maintenance tickets and related guest requests."
        unreadNotifications={unreadNotifications}
      >
        <section className="min-w-0">
          <SectionHeader title="My Maintenance Tickets" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Total Tickets" value={maintenance?.total ?? 0} />

            <StatCard
              title="Open Tickets"
              value={maintenance?.open ?? 0}
              color="amber"
            />

            <StatCard
              title="In Progress"
              value={maintenance?.in_progress ?? 0}
              color="blue"
            />

            <StatCard
              title="Urgent Tickets"
              value={maintenance?.urgent ?? 0}
              color="red"
            />
          </div>
        </section>

        <section className="min-w-0">
          <SectionHeader title="Maintenance Requests" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Pending Requests"
              value={requests?.pending ?? 0}
              color="amber"
            />

            <StatCard
              title="Requests In Progress"
              value={requests?.in_progress ?? 0}
              color="blue"
            />
          </div>
        </section>

        <QuickAccess
          items={[
            {
              title: "Maintenance Tickets",
              description: "Open your maintenance workspace.",
              href: "/maintenance",
            },
            {
              title: "Guest Requests",
              description: "View maintenance-related guest requests.",
              href: "/guest-requests",
            },
            {
              title: "Notifications",
              description: "Check your latest notifications.",
              href: "/notifications",
            },
          ]}
        />
      </RoleShell>
    );
  }

  if (role === "INVENTORY") {
    const inventory = dashboard.inventory;

    return (
      <RoleShell
        title="Inventory Dashboard"
        description="Monitor inventory levels and identify items that need restocking."
        unreadNotifications={unreadNotifications}
      >
        <section className="min-w-0">
          <SectionHeader title="Inventory Overview" />

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Total Inventory Items"
              value={inventory?.total_items ?? 0}
              description="Items tracked by the inventory team"
              color="blue"
            />

            <StatCard
              title="Low Stock Items"
              value={inventory?.low_stock ?? 0}
              description="Items that may need restocking"
              color="amber"
            />
          </div>
        </section>

        <QuickAccess
          items={[
            {
              title: "Inventory",
              description: "View and manage inventory items.",
              href: "/inventory",
            },
            {
              title: "Purchasing",
              description: "Open the purchasing section.",
              href: "/purchasing",
            },
            {
              title: "Notifications",
              description: "Check your latest notifications.",
              href: "/notifications",
            },
          ]}
        />
      </RoleShell>
    );
  }

  return (
    <div dir={direction} className={`${cardClass} min-w-0`}>
      <h1 className="text-xl font-bold text-gray-900">
        {dashboardText("Dashboard", language)}
      </h1>

      <p className="mt-2 text-sm leading-6 text-gray-600">
        {dashboardText(
          "Your dashboard is not configured for this role yet.",
          language,
        )}
      </p>
    </div>
  );
}
