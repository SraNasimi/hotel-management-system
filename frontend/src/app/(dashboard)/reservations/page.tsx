"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import AddReservationForm from "@/components/AddReservationForm";

interface Reservation {
  id: number;
  guest: number;
  guest_name: string;
  room: number;
  room_number: string;
  check_in: string;
  check_out: string;
  number_of_guests: number;
  total_amount: string;
  status: string;
  notes: string;
  created_at: string;
}

type ReservationTab = "ACTIVE" | "HISTORY";

export default function ReservationsPage() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [reservationToDelete, setReservationToDelete] =
    useState<number | null>(null);

  const [activeTab, setActiveTab] =
    useState<ReservationTab>("ACTIVE");

  // Search & Filter
  const [showFilters, setShowFilters] = useState(false);
  const [guestSearch, setGuestSearch] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  async function loadReservations() {
    try {
      setLoading(true);

      const data = await apiFetch("/reservations/");
      setReservations(data.results ?? data);
      setError("");
    } catch (error) {
      console.error(error);
      setError("Failed to load reservations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReservations();
  }, []);

  async function handleCheckIn(id: number) {
    try {
      await apiFetch(`/reservations/${id}/check-in/`, {
        method: "POST",
      });

      await loadReservations();
    } catch (error) {
      console.error(error);
      setError("Failed to check in guest.");
    }
  }

  async function handleConfirm(id: number) {
    try {
      await apiFetch(`/reservations/${id}/confirm/`, {
        method: "POST",
      });

      await loadReservations();
    } catch (error) {
      console.error(error);
      setError("Failed to confirm reservation.");
    }
  }

  async function handleCheckOut(id: number) {
    try {
      await apiFetch(`/reservations/${id}/check-out/`, {
        method: "POST",
      });

      await loadReservations();
    } catch (error) {
      console.error(error);
      setError("Failed to check out guest.");
    }
  }

  async function handleDeleteReservation(id: number) {
    try {
      await apiFetch(`/reservations/${id}/`, {
        method: "DELETE",
      });

      await loadReservations();
    } catch (error) {
      console.error(error);
      setError("Failed to delete reservation.");
    }
  }

  const activeReservations = reservations.filter(
    (reservation) =>
      reservation.status === "PENDING" ||
      reservation.status === "CONFIRMED" ||
      reservation.status === "CHECKED_IN"
  );

  const historyReservations = reservations.filter(
    (reservation) =>
      reservation.status === "CHECKED_OUT" ||
      reservation.status === "CANCELLED"
  );

  const displayedReservations = useMemo(() => {
    const source =
      activeTab === "ACTIVE"
        ? activeReservations
        : historyReservations;

    const normalizedGuestSearch =
      guestSearch.trim().toLowerCase();

    return source.filter((reservation) => {
      const matchesGuest =
        !normalizedGuestSearch ||
        reservation.guest_name
          .toLowerCase()
          .includes(normalizedGuestSearch);

      const matchesRoom =
        !roomFilter ||
        String(reservation.room) === roomFilter;

      const matchesDate =
        !dateFilter ||
        reservation.check_in === dateFilter ||
        reservation.check_out === dateFilter;

      return matchesGuest && matchesRoom && matchesDate;
    });
  }, [
    activeTab,
    activeReservations,
    historyReservations,
    guestSearch,
    roomFilter,
    dateFilter,
  ]);const roomOptions = useMemo(() => {
    const rooms = reservations.map((reservation) => ({
      id: reservation.room,
      number: reservation.room_number,
    }));

    return Array.from(
      new Map(
        rooms.map((room) => [room.id, room])
      ).values()
    ).sort((a, b) =>
      String(a.number).localeCompare(
        String(b.number),
        undefined,
        { numeric: true }
      )
    );
  }, [reservations]);

  const hasFilters =
    guestSearch || roomFilter || dateFilter;

  function clearFilters() {
    setGuestSearch("");
    setRoomFilter("");
    setDateFilter("");
  }

  return (
    <main className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">
            Reservations
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage hotel reservations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          + Add Reservation
        </button>
      </div>

      {/* Add Reservation */}
      {showAddForm && (
        <AddReservationForm
          onSuccess={() => {
            setShowAddForm(false);
            loadReservations();
          }}
          onCancel={() => {
            setShowAddForm(false);
          }}
        />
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
            {activeReservations.length}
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
            {historyReservations.length}
          </span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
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
        </button>

        {showFilters && (
          <div className="border-t border-slate-100 px-5 py-5">
            <div className="grid gap-4 md:grid-cols-3">
              {/* Guest */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Guest
                </label><input
                  type="text"
                  value={guestSearch}
                  onChange={(e) =>
                    setGuestSearch(e.target.value)
                  }
                  placeholder="Search guest..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                />
              </div>

              {/* Room */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Room
                </label>

                <select
                  value={roomFilter}
                  onChange={(e) =>
                    setRoomFilter(e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                >
                  <option value="">All Rooms</option>

                  {roomOptions.map((room) => (
                    <option
                      key={room.id}
                      value={room.id}
                    >
                      Room {room.number}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Check-in / Check-out Date
                </label>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) =>
                    setDateFilter(e.target.value)
                  }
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

      {/* Table */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">
            Loading reservations...
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-red-600">
            {error}
          </div>
        ) : displayedReservations.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            {hasFilters
              ? "No reservations match the selected filters."
              : activeTab === "ACTIVE"
                ? "No active reservations found."
                : "No reservation history found."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-6 py-4 font-medium text-slate-600">
                    Guest
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Room
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Check-in
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Check-out
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Guests
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Total
                  </th><th className="px-6 py-4 font-medium text-slate-600">
                    Status
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {displayedReservations.map((reservation) => (
                  <tr
                    key={reservation.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="px-6 py-4 text-slate-800">
                      {reservation.guest_name}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {reservation.room_number}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {reservation.check_in}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {reservation.check_out}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {reservation.number_of_guests}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {Number(
                        reservation.total_amount
                      ).toLocaleString()}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {reservation.status}
                    </td>

                    <td className="px-6 py-4">
                      {activeTab === "ACTIVE" && (
                        <div className="flex gap-2">
                          {reservation.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleConfirm(
                                    reservation.id
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                              >
                                Confirm
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setReservationToDelete(
                                    reservation.id
                                  );
                                  setShowDeleteModal(true);
                                }}
                                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </>
                          )}

                          {reservation.status === "CONFIRMED" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCheckIn(
                                    reservation.id
                                  )
                                }
                                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                              >
                                Check-in
                              </button>

                              <button
                                type="button"
                                onClick={() => {setReservationToDelete(
                                    reservation.id
                                  );
                                  setShowDeleteModal(true);
                                }}
                                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </>
                          )}

                          {reservation.status === "CHECKED_IN" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCheckOut(
                                  reservation.id
                                )
                              }
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Check-out
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Delete Reservation
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to delete this reservation?
              This action cannot be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setReservationToDelete(null);
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (reservationToDelete === null) return;

                  await handleDeleteReservation(
                    reservationToDelete
                  );

                  setShowDeleteModal(false);
                  setReservationToDelete(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}