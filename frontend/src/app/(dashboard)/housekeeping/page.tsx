"use client";

import {
useCallback,
useEffect,
useMemo,
useState,
type FormEvent,
} from "react";

import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Room {
id: number;
number: string;
}

interface Employee {
id: number;
username: string;
first_name: string;
last_name: string;
role: string;
is_active: boolean;
}

interface CurrentUser {
id: number;
username: string;
role: string;
}

interface ChecklistItem {
id: number;
title: string;
is_completed: boolean;
}

interface HousekeepingTask {
id: number;
room: number;
room_number: string;
assigned_to: number | null;
assigned_to_name: string;
status: string;
notes: string;
created_at: string;
completed_at: string | null;
checklist_items: ChecklistItem[];
}

interface GeneralTask {
id: number;
title: string;
description: string;
assigned_to: number | null;
assigned_to_name: string | null;
priority: string;
status: string;
created_at: string;
completed_at: string | null;
}

type DisplayTask =
| {
kind: "HOUSEKEEPING";
task: HousekeepingTask;
}
| {
kind: "GENERAL";
task: GeneralTask;
};

type HousekeepingTab = "ACTIVE" | "HISTORY";

interface ListResponse<T> {
results?: T[];
}

function getList<T>(data: T[] | ListResponse<T>): T[] {
if (Array.isArray(data)) {
return data;
}

return Array.isArray(data?.results) ? data.results : [];
}

function getErrorMessage(
error: unknown,
fallback: string
): string {
return error instanceof Error && error.message
? error.message
: fallback;
}

export default function HousekeepingPage() {
const { showGlobalError } = useGlobalError();

const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
const [generalTasks, setGeneralTasks] = useState<GeneralTask[]>([]);
const [rooms, setRooms] = useState<Room[]>([]);
const [employees, setEmployees] = useState<Employee[]>([]);

const [userRole, setUserRole] = useState("");

const [loading, setLoading] = useState(true);
const [error, setError] = useState("");
const [success, setSuccess] = useState("");

const [showForm, setShowForm] = useState(false);
const [room, setRoom] = useState("");
const [assignedTo, setAssignedTo] = useState("");
const [notes, setNotes] = useState("");

const [checklistTitle, setChecklistTitle] = useState("");
const [selectedTask, setSelectedTask] = useState<number | null>(null);

const [activeTab, setActiveTab] =
useState<HousekeepingTab>("ACTIVE");

const [showFilters, setShowFilters] = useState(false);
const [roomFilter, setRoomFilter] = useState("");
const [assignedToFilter, setAssignedToFilter] = useState("");
const [dateFilter, setDateFilter] = useState("");

const isManager = userRole === "MANAGER";
const isHousekeeping = userRole === "HOUSEKEEPING";

const loadData = useCallback(async () => {
try {
setLoading(true);

  const [tasksData, roomsData, currentUser] =
    await Promise.all([
      apiFetch("/housekeeping/"),
      apiFetch("/rooms/"),
      apiFetch("/users/me/"),
    ]);

  const user = currentUser as CurrentUser;

  setUserRole(user.role);
  setTasks(getList<HousekeepingTask>(tasksData));
  setRooms(getList<Room>(roomsData));

  // Housekeeping employees see their assigned general tasks.
  if (user.role === "HOUSEKEEPING") {
    const generalTasksData = await apiFetch("/tasks/");

    setGeneralTasks(getList<GeneralTask>(generalTasksData));
  } else {
    setGeneralTasks([]);
  }

  // Only managers can access the employee directory.
  if (user.role === "MANAGER") {
    try {
      const usersData = await apiFetch("/users/");
      const users = getList<Employee>(usersData);

      setEmployees(
        users.filter(
          (employee) =>
            employee.role === "HOUSEKEEPING" &&
            employee.is_active
        )
      );
    } catch (usersError) {
      console.error(
        "Failed to load employee directory:",
        usersError
      );

      setEmployees([]);showGlobalError(
        getErrorMessage(
          usersError,
          "Failed to load housekeeping employees."
        )
      );
    }
  } else {
    setEmployees([]);
  }
} catch (loadError) {
  console.error(
    "Housekeeping page load failed:",
    loadError
  );

  showGlobalError(
    getErrorMessage(
      loadError,
      "Failed to load housekeeping data."
    )
  );
} finally {
  setLoading(false);
}

}, [showGlobalError]);

// Create a housekeeping task.
async function handleCreateTask(event: FormEvent) {
event.preventDefault();

if (!isManager) {
  setError("Only managers can create housekeeping tasks.");
  return;
}

try {
  setError("");
  setSuccess("");

  await apiFetch("/housekeeping/", {
    method: "POST",
    body: JSON.stringify({
      room: Number(room),
      assigned_to: assignedTo ? Number(assignedTo) : null,
      notes,
    }),
  });

  setRoom("");
  setAssignedTo("");
  setNotes("");
  setShowForm(false);

  setSuccess("Housekeeping task created successfully.");

  await loadData();
} catch (createError) {
  console.error("Failed to create housekeeping task:", createError);

  showGlobalError(
    getErrorMessage(
      createError,
      "Failed to create housekeeping task."
    )
  );
}

}

// Start a regular housekeeping task.
async function handleStartTask(id: number) {
try {
setError("");
setSuccess("");

  await apiFetch(`/housekeeping/${id}/start/`, {
    method: "POST",
  });

  setSuccess("Housekeeping task started.");

  await loadData();
} catch (startError) {
  console.error("Failed to start housekeeping task:", startError);

  showGlobalError(
    getErrorMessage(
      startError,
      "Failed to start housekeeping task."
    )
  );
}

}

// Complete a regular housekeeping task.
async function handleCompleteTask(id: number) {
try {
setError("");
setSuccess("");

  await apiFetch(`/housekeeping/${id}/complete/`, {
    method: "POST",
  });

  setSuccess("Housekeeping task completed.");

  await loadData();
} catch (completeError) {
  console.error(
    "Failed to complete housekeeping task:",
    completeError
  );

  showGlobalError(
    getErrorMessage(
      completeError,
      "Failed to complete housekeeping task."
    )
  );
}

}

// Start a general task assigned to the current employee.
async function handleStartGeneralTask(id: number) {
try {
setError("");
setSuccess("");

  await apiFetch(`/tasks/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "IN_PROGRESS",
    }),
  });

  setSuccess("Assigned task started.");

  await loadData();
} catch (startError) {
  console.error("Failed to start assigned task:", startError);

  showGlobalError(
    getErrorMessage(
      startError,
      "Failed to start assigned task."
    )
  );
}

}

// Complete the original general task record.
async function handleCompleteGeneralTask(id: number) {
try {
setError("");
setSuccess("");

  await apiFetch(`/tasks/${id}/complete/`, {
    method: "POST",
  });

  setSuccess("Assigned task completed.");

  await loadData();
} catch (completeError) {
  console.error("Failed to complete assigned task:", completeError);

  showGlobalError(
    getErrorMessage(
      completeError,
      "Failed to complete assigned task."
    )
  );
}

}

// Add a checklist item.
async function handleAddChecklist(taskId: number) {
if (!isManager) {
setError("Only managers can add checklist items.");
return;
}

if (!checklistTitle.trim()) {
  return;
}

try {
  setError("");
  setSuccess("");

  await apiFetch(`/housekeeping/${taskId}/checklist/`, {
    method: "POST",
    body: JSON.stringify({
      title: checklistTitle.trim(),
    }),
  });

  setChecklistTitle("");
  setSelectedTask(null);

  setSuccess("Checklist item added successfully.");

  await loadData();
} catch (checklistError) {
  console.error("Failed to add checklist item:", checklistError);

  showGlobalError(
    getErrorMessage(
      checklistError,
      "Failed to add checklist item."
    )
  );
}

}// Complete a checklist item.
async function handleCompleteChecklist(
taskId: number,
itemId: number
) {
try {
setError("");
setSuccess("");

  await apiFetch(
    `/housekeeping/${taskId}/checklist/${itemId}/complete/`,
    {
      method: "POST",
    }
  );

  setSuccess("Checklist item completed.");

  await loadData();
} catch (checklistError) {
  console.error(
    "Failed to complete checklist item:",
    checklistError
  );

  showGlobalError(
    getErrorMessage(
      checklistError,
      "Failed to complete checklist item."
    )
  );
}

}

useEffect(() => {
void loadData();
}, [loadData]);

// Combine housekeeping tasks and general tasks.
const allDisplayTasks = useMemo<DisplayTask[]>(() => {
const housekeepingRows: DisplayTask[] = tasks.map((task) => ({
kind: "HOUSEKEEPING",
task,
}));

const generalRows: DisplayTask[] = generalTasks.map((task) => ({
  kind: "GENERAL",
  task,
}));

return [...housekeepingRows, ...generalRows];

}, [tasks, generalTasks]);

const activeTasks = allDisplayTasks.filter(
(item) =>
item.task.status === "PENDING" ||
item.task.status === "IN_PROGRESS"
);

const historyTasks = allDisplayTasks.filter(
(item) => item.task.status === "COMPLETED"
);

const displayedTasks = useMemo(() => {
const source =
activeTab === "ACTIVE" ? activeTasks : historyTasks;

return source.filter((item) => {
  const task = item.task;

  const matchesRoom =
    !roomFilter ||
    (item.kind === "HOUSEKEEPING" &&
      String(item.task.room) === roomFilter);

  const matchesAssignedTo =
    !assignedToFilter ||
    (item.kind === "HOUSEKEEPING" &&
      String(task.assigned_to) === assignedToFilter);

  const matchesDate =
    !dateFilter ||
    (activeTab === "ACTIVE"
      ? task.created_at.startsWith(dateFilter)
      : task.completed_at?.startsWith(dateFilter));

  return matchesRoom && matchesAssignedTo && matchesDate;
});

}, [
activeTab,
activeTasks,
historyTasks,
roomFilter,
assignedToFilter,
dateFilter,
]);

const hasFilters =
Boolean(roomFilter) ||
Boolean(assignedToFilter) ||
Boolean(dateFilter);

function clearFilters() {
setRoomFilter("");
setAssignedToFilter("");
setDateFilter("");
}

function formatDateTime(value: string | null) {
if (!value) {
return "-";
}

const date = new Date(value);

if (Number.isNaN(date.getTime())) {
  return "-";
}

return date.toLocaleString("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

}

function getTaskPriority(item: DisplayTask) {
return item.kind === "GENERAL" ? item.task.priority : null;
}

function getTaskDescription(item: DisplayTask) {
return item.kind === "GENERAL"
? item.task.description
: item.task.notes;
}

function getTaskTitle(item: DisplayTask) {
return item.kind === "GENERAL"
? item.task.title
: "Room ${item.task.room_number}";
}

function getAssignedName(item: DisplayTask) {
return item.task.assigned_to_name || "Not assigned";
}

return (
<main className="p-6">
{/* Header */}
<div className="flex items-center justify-between gap-4">
<div>
<h1 className="text-2xl font-semibold text-slate-900">
Housekeeping
</h1>

      <p className="mt-1 text-sm text-slate-500">
        {isHousekeeping
          ? "View and manage your assigned tasks."
          : "Manage room cleaning tasks."}
      </p>
    </div>

    {isManager && (
      <button
        type="button"
        onClick={() => setShowForm((current) => !current)}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        {showForm ? "Cancel" : "+ Add Task"}
      </button>
    )}
  </div>

  {/* Create Form: Manager only */}
  {isManager && showForm && (
    <form
      onSubmit={handleCreateTask}
      className="mt-6 rounded-xl border border-slate-200 bg-white p-6"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        New Housekeeping Task
      </h2>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div>
          <label className="text-sm font-medium text-slate-700">
            Room
          </label><select
            value={room}
            onChange={(event) => setRoom(event.target.value)}
            required
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select room</option>

            {rooms.map((item) => (
              <option key={item.id} value={item.id}>
                Room {item.number}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">
            Assign To
          </label>

          <select
            value={assignedTo}
            onChange={(event) => setAssignedTo(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Not assigned</option>

            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.first_name || employee.last_name
                  ? `${employee.first_name} ${employee.last_name}`.trim()
                  : employee.username}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">
            Notes
          </label>

          <input
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Cleaning notes..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        className="mt-5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        Create Task
      </button>
    </form>
  )}

  {/* Local messages for permission checks and successful actions */}
  {error && (
    <p role="alert" className="mt-4 text-sm text-red-600">
      {error}
    </p>
  )}

  {success && (
    <p role="status" className="mt-4 text-sm text-emerald-600">
      {success}
    </p>
  )}

  {/* Tabs */}
  <div className="mt-6 flex items-center gap-2 border-b border-slate-200">
    <button
      type="button"
      onClick={() => setActiveTab("ACTIVE")}
      className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
        activeTab === "ACTIVE"
          ? "border-slate-900 text-slate-900"
          : "border-transparent text-slate-500 hover:text-slate-800"
      }`}
    >
      Active
      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
        {activeTasks.length}
      </span>
    </button>

    <button
      type="button"
      onClick={() => setActiveTab("HISTORY")}
      className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
        activeTab === "HISTORY"
          ? "border-slate-900 text-slate-900"
          : "border-transparent text-slate-500 hover:text-slate-800"
      }`}
    >
      History
      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
        {historyTasks.length}
      </span>
    </button>
  </div>

  {/* Search & Filter */}
  <div className="mt-6 rounded-xl border border-slate-200 bg-white">
    <button
      type="button"
      onClick={() => setShowFilters((current) => !current)}
      className="flex w-full items-center justify-between px-5 py-4 text-left"
    >
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-700">
          🔍 Search & Filter
        </span>

        {hasFilters && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            Active
          </span>
        )}
      </div>

      <span className="text-sm text-slate-400">
        {showFilters ? "⌃" : "⌄"}
      </span>
    </button>{showFilters && (
      <div className="border-t border-slate-100 px-5 py-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Room
            </label>

            <select
              value={roomFilter}
              onChange={(event) => setRoomFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
            >
              <option value="">All Rooms</option>

              {rooms.map((item) => (
                <option key={item.id} value={item.id}>
                  Room {item.number}
                </option>
              ))}
            </select>
          </div>

          {isManager && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Assigned To
              </label>

              <select
                value={assignedToFilter}
                onChange={(event) =>
                  setAssignedToFilter(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
              >
                <option value="">All Employees</option>

                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name || employee.last_name
                      ? `${employee.first_name} ${employee.last_name}`.trim()
                      : employee.username}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Date
            </label>

            <input
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    )}
  </div>

  {/* Unified Tasks Table */}
  {loading ? (
    <p className="mt-6 text-sm text-slate-500">Loading...</p>
  ) : (
    <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        {displayedTasks.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            {hasFilters
              ? "No tasks match the selected filters."
              : activeTab === "ACTIVE"
                ? "No active tasks found."
                : "No task history found."}
          </div>
        ) : (
          <table className="w-full text-left">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Task / Room
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Status
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Assigned To
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">Checklist
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Notes / Description
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Created
                </th>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  {activeTab === "ACTIVE" ? "Actions" : "Completed"}
                </th>
              </tr>
            </thead>

            <tbody>
              {displayedTasks.map((item) => {
                const task = item.task;
                const isGeneral = item.kind === "GENERAL";
                const priority = getTaskPriority(item);

                return (
                  <tr
                    key={`${item.kind}-${task.id}`}
                    className="border-b border-slate-100 align-top last:border-b-0"
                  >
                    <td className="px-4 py-4 text-sm text-slate-900">
                      <div className="font-medium">
                        {getTaskTitle(item)}
                      </div>

                      {isGeneral && priority && (
                        <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {priority}
                        </span>
                      )}

                      {isGeneral && (
                        <div className="mt-1 text-xs text-slate-400">
                          Assigned task
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {task.status.replaceAll("_", " ")}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {getAssignedName(item)}
                    </td>

                    <td className="px-4 py-4">
                      {item.kind === "HOUSEKEEPING" ? (
                        <div className="space-y-2">
                          {item.task.checklist_items.map(
                            (checklistItem) => (
                              <div
                                key={checklistItem.id}
                                className="flex items-center gap-2 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={checklistItem.is_completed}
                                  disabled={checklistItem.is_completed}
                                  onChange={() =>
                                    void handleCompleteChecklist(
                                      item.task.id,
                                      checklistItem.id
                                    )
                                  }
                                />

                                <span
                                  className={
                                    checklistItem.is_completed
                                      ? "text-slate-400 line-through"
                                      : "text-slate-700"
                                  }
                                >
                                  {checklistItem.title}
                                </span>
                              </div>
                            )
                          )}

                          {isManager &&
                            selectedTask === item.task.id && (
                              <div className="flex gap-2">
                                <input
                                  value={checklistTitle}
                                  onChange={(event) =>setChecklistTitle(event.target.value)
                                  }
                                  placeholder="Checklist item"
                                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleAddChecklist(item.task.id)
                                  }
                                  className="rounded-lg bg-slate-900 px-3 py-1 text-xs text-white"
                                >
                                  Add
                                </button>
                              </div>
                            )}

                          {isManager && activeTab === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTask(
                                  selectedTask === item.task.id
                                    ? null
                                    : item.task.id
                                );
                                setChecklistTitle("");
                              }}
                              className="text-xs font-medium text-slate-600 hover:text-slate-900"
                            >
                              + Checklist
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {getTaskDescription(item) || "—"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                      {formatDateTime(task.created_at)}
                    </td>

                    <td className="px-4 py-4">
                      {activeTab === "ACTIVE" ? (
                        <div className="flex gap-2">
                          {task.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() =>
                                void (isGeneral
                                  ? handleStartGeneralTask(task.id)
                                  : handleStartTask(task.id))
                              }
                              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                            >
                              Start
                            </button>
                          )}

                          {task.status === "IN_PROGRESS" && (
                            <button
                              type="button"
                              onClick={() =>
                                void (isGeneral
                                  ? handleCompleteGeneralTask(task.id)
                                  : handleCompleteTask(task.id))
                              }
                              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              Complete
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="whitespace-nowrap text-sm text-slate-600">
                          {formatDateTime(task.completed_at)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )}
</main>

);
}