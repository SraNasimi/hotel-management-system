"use client";

import { useEffect, useState } from "react";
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

export default function ReservationsPage() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [reservationToDelete, setReservationToDelete] = useState<number | null>(null);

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

  return (
    <main className="p-6">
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

      <div className="mt-6 rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">
            Loading reservations...
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-red-600">
            {error}
          </div>
        ) : reservations.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No reservations found.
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
                  </th>

                  <th className="px-6 py-4 font-medium text-slate-600">
                    Status
                  </th>
                  <th className="px-6 py-4 font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
            {reservations.map((reservation) => (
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
                    {reservation.total_amount}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                    {reservation.status}
                    </td>

                    <td className="px-6 py-4">
                   <div className="flex gap-2">
                    {reservation.status === "PENDING" && (
                        <>
                        <button
                            type="button"
                            onClick={() => handleConfirm(reservation.id)}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                            Confirm
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                            setReservationToDelete(reservation.id);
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
                            onClick={() => handleCheckIn(reservation.id)}
                            className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                            Check-in
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                            setReservationToDelete(reservation.id);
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
                        onClick={() => handleCheckOut(reservation.id)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                        Check-out
                        </button>
                    )}
                    </div>
                    </td>
                </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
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

                    await handleDeleteReservation(reservationToDelete);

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