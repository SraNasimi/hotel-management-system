"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Guest {
  id: number;
  first_name: string;
  last_name: string;
}

interface Room {
  id: number;
  number: string;
  room_type: string;
  capacity: number;
  price_per_night: string;
  status: string;
}

interface AddReservationFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export default function AddReservationForm({
  onSuccess,
  onCancel,
}: AddReservationFormProps) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    guest: "",
    room: "",
    check_in: "",
    check_out: "",
    number_of_guests: "1",
    notes: "",
  });

  useEffect(() => {
    async function loadData() {
      try {
        setLoadingData(true);

        const [guestsData, roomsData] = await Promise.all([
          apiFetch("/guests/"),
          apiFetch("/rooms/"),
        ]);

        setGuests(guestsData.results ?? guestsData);
        setRooms(roomsData.results ?? roomsData);
      } catch (error) {
        console.error(error);
        setError("Failed to load guests and rooms.");
      } finally {
        setLoadingData(false);
      }
    }

    loadData();
  }, []);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");

      await apiFetch("/reservations/", {
        method: "POST",
        body: JSON.stringify({
          guest: Number(form.guest),
          room: Number(form.room),
          check_in: form.check_in,
          check_out: form.check_out,
          number_of_guests: Number(form.number_of_guests),
          notes: form.notes,
        }),
      });

      onSuccess();
    } catch (error) {
      console.error(error);
      setError(
        "Failed to create reservation. Please check the selected dates and room availability."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">
            Add Reservation
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Create a new hotel reservation.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          Cancel
        </button>
      </div>

      {loadingData ? (
        <p className="text-sm text-slate-500">
          Loading guests and rooms...
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Guest
              </label>

              <select
                name="guest"
                value={form.guest}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              >
                <option value="">Select guest</option>{guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.first_name} {guest.last_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Room
              </label>

              <select
                name="room"
                value={form.room}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              >
                <option value="">Select room</option>

                {rooms.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                    disabled={room.status !== "AVAILABLE"}
                  >
                    Room {room.number} — {room.room_type ?? ""} —{" "}
                    {room.price_per_night} / night
                    {room.status !== "AVAILABLE" 
                      ?  `(${room.status})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Check-in
              </label>

              <input
                type="date"
                name="check_in"
                value={form.check_in}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Check-out
              </label>

              <input
                type="date"
                name="check_out"
                value={form.check_out}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Number of guests
              </label>

              <input
                type="number"
                name="number_of_guests"
                min="1"
                value={form.number_of_guests}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Notes
            </label>

            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={3}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating..." : "Create Reservation"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}