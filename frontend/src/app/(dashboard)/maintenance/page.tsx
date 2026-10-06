"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Room {
  id: number;
  number: string;
}

interface Asset {
  id: number;
  code: string;
  name: string;
  room: number | null;
  room_number: string | null;
}

interface Skill {
  id: number;
  name: string;
}

interface Employee {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

interface MaintenanceTicket {
  id: number;
  room: number;
  room_number: string;
  asset: number | null;
  asset_name: string;
  skill: number | null;
  skill_name: string;
  assigned_to: number | null;
  assigned_to_name: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export default function MaintenancePage() {
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [room, setRoom] = useState("");
  const [asset, setAsset] = useState("");
  const [skill, setSkill] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const selectedRoomId = room ? Number(room) : null;

  const filteredAssets = assets.filter(
    (item) =>
      item.room === null ||
      item.room === selectedRoomId
  );

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [
        ticketsData,
        roomsData,
        assetsData,
        skillsData,
        employeesData,
      ] = await Promise.all([
        apiFetch("/maintenance/"),
        apiFetch("/rooms/"),
        apiFetch("/assets/"),
        apiFetch("/users/maintenance-skills/"),
        apiFetch("/users/"),
      ]);

      setTickets(ticketsData.results ?? ticketsData);
      setRooms(roomsData.results ?? roomsData);
      setAssets(assetsData.results ?? assetsData);
      setSkills(skillsData.results ?? skillsData);

      const employeeList =
        employeesData.results ?? employeesData;

      setEmployees(
        employeeList.filter(
          (user: Employee) =>
            user.role === "MAINTENANCE" &&
            user.is_active
        )
      );
    } catch (error) {
      console.error(error);
      setError("Failed to load maintenance data.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();

    try {
      setCreating(true);
      setError("");
      setSuccess("");

      await apiFetch("/maintenance/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          asset: asset ? Number(asset) : null,
          skill: skill ? Number(skill) : null,
          assigned_to: assignedTo
            ? Number(assignedTo)
            : null,
          title,
          description,
          priority,
        }),
      });

      setRoom("");
      setAsset("");
      setSkill("");
      setAssignedTo("");
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");

      setSuccess(
        "Maintenance ticket created successfully."
      );

      setShowCreateForm(false);

      await loadData();
    } catch (error) {
      console.error(error);
      setError("Failed to create maintenance ticket.");
    } finally {
      setCreating(false);
    }
  }

  async function handleStart(id: number) {
    try {
      setError("");await apiFetch(`/maintenance/${id}/start/`, {
        method: "POST",
      });

      await loadData();
    } catch (error) {
      console.error(error);
      setError(
        "Failed to start maintenance ticket."
      );
    }
  }

  async function handleResolve(id: number) {
    try {
      setError("");

      await apiFetch(`/maintenance/${id}/resolve/`, {
        method: "POST",
      });

      await loadData();
    } catch (error) {
      console.error(error);
      setError(
        "Failed to resolve maintenance ticket."
      );
    }
  }

  async function handleClose(id: number) {
    try {
      setError("");

      await apiFetch(`/maintenance/${id}/close/`, {
        method: "POST",
      });

      await loadData();
    } catch (error) {
      console.error(error);
      setError(
        "Failed to close maintenance ticket."
      );
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  return (
    <main className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Maintenance
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage hotel maintenance tickets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((current) => !current);
            setError("");
            setSuccess("");
          }}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          {showCreateForm
            ? "Close Form"
            : "+ New Maintenance Ticket"}
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Create Ticket */}
      {showCreateForm && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Create Maintenance Ticket
          </h2>

          <form
            onSubmit={handleCreate}
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {/* Room */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Room
              </label>

              <select
                value={room}
                onChange={(e) => {
                  setRoom(e.target.value);
                  setAsset("");
                }}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select room</option>

                {rooms.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                  >
                    Room {item.number}
                  </option>
                ))}
              </select>
            </div>

            {/* Asset */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Asset
              </label>

              <select
                value={asset}
                onChange={(e) =>
                  setAsset(e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">
                  No specific asset
                </option>

                {filteredAssets.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </div>{/* Skill */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Maintenance Skill
              </label>

              <select
                value={skill}
                onChange={(e) =>
                  setSkill(e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">
                  Select skill
                </option>

                {skills.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                  >
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Employee */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Assign To
              </label>

              <select
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value)
                }
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">
                  Select employee
                </option>

                {employees.map((employee) => (
                  <option
                    key={employee.id}
                    value={employee.id}
                  >
                    {employee.first_name}{" "}
                    {employee.last_name} (
                    {employee.username})
                  </option>
                ))}
              </select>
            </div>

            {/* Title */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(e) =>
                  setTitle(e.target.value)
                }
                required
                placeholder="e.g. AC not working"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            {/* Priority */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Priority
              </label>

              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">
                  Urgent
                </option>
              </select>
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Description
              </label>

              <textarea
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value)
                }
                required
                rows={4}
                placeholder="Describe the maintenance problem..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            {/* Submit */}
            <div className="flex gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={creating}className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating
                  ? "Creating..."
                  : "Create Ticket"}
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowCreateForm(false)
                }
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tickets */}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      ) : (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Room
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Title
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Asset
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Skill
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Priority
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Status
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Assigned To
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-4 text-sm text-slate-900">
                      Room {ticket.room_number}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-900">
                      {ticket.title}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {ticket.asset_name || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {ticket.skill_name || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          ticket.priority ===
                          "URGENT"
                            ? "bg-red-100 text-red-700"
                            : ticket.priority ===
                              "HIGH"
                            ? "bg-orange-100 text-orange-700"
                            : ticket.priority ===
                              "MEDIUM"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {ticket.priority}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {ticket.status}
                    </td><td className="px-4 py-4 text-sm text-slate-600">
                      {ticket.assigned_to_name ||
                        "Not assigned"}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        {ticket.status ===
                          "OPEN" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStart(
                                ticket.id
                              )
                            }
                            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            Start
                          </button>
                        )}

                        {ticket.status ===
                          "IN_PROGRESS" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleResolve(
                                ticket.id
                              )
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                          >
                            Resolve
                          </button>
                        )}

                        {ticket.status ===
                          "RESOLVED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleClose(
                                ticket.id
                              )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {tickets.length === 0 && (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No maintenance tickets found.
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}