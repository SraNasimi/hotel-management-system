"use client";

import { useEffect, useMemo, useState } from "react";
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

interface Reservation {
  id: number;
  guest: number;
  room: number;
  check_in: string;
  check_out: string;
  number_of_guests: number;
  notes: string;
}

interface AddReservationFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  reservation?: Reservation;
}

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDate(value: string) {
  if (!value) return null;

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function formatDisplayDate(value: string) {
  if (!value) return "";

  const date = parseDate(value);

  if (!date) return "";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AddReservationForm({
  onSuccess,
  onCancel,
  reservation,
}: AddReservationFormProps) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selecting, setSelecting] = useState<"CHECK_IN" | "CHECK_OUT">(
    "CHECK_IN"
  );

  const [form, setForm] = useState({
  guest: reservation ? String(reservation.guest) : "",
  room: reservation ? String(reservation.room) : "",
  check_in: reservation?.check_in ?? "",
  check_out: reservation?.check_out ?? "",
  number_of_guests: reservation
    ? String(reservation.number_of_guests)
    : "1",
  notes: reservation?.notes ?? "",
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

  function openCalendar() {
    setShowCalendar(true);

    if (form.check_in) {
      const date = parseDate(form.check_in);

      if (date) {
        setCalendarMonth(
          new Date(date.getFullYear(), date.getMonth(), 1)
        );
      }
    }
  }

 function selectDate(value: string) {
  // انتخاب اول: Check-in
  if (!form.check_in || selecting === "CHECK_IN") {
    setForm((previous) => ({
      ...previous,
      check_in: value,
      check_out: "",
    }));

    setSelecting("CHECK_OUT");
    return;
  }

  // اگر تاریخ انتخاب‌شده قبل یا مساوی Check-in باشد،
  // آن را به عنوان Check-in جدید در نظر می‌گیریم.
  if (value <= form.check_in) {
    setForm((previous) => ({
      ...previous,
      check_in: value,
      check_out: "",
    }));

    setSelecting("CHECK_OUT");
    return;
  }

  // انتخاب Check-out
  setForm((previous) => ({
    ...previous,
    check_out: value,
  }));

  setShowCalendar(false);
  setSelecting("CHECK_IN");
}
  function changeMonth(amount: number) {
    setCalendarMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + amount,
          1
        )
    );
  }

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days: Date[] = [];

    const startOffset = firstDay.getDay();for (let i = 0; i < startOffset; i++) {
      days.push(
        new Date(year, month, i - startOffset + 1)
      );
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      days.push(new Date(year, month, day));
    }

    while (days.length % 7 !== 0) {
      const nextDay = days.length - (startOffset + lastDay.getDate()) + 1;

      days.push(
        new Date(year, month + 1, nextDay)
      );
    }

    return days;
  }, [calendarMonth]);

  const today = formatDate(new Date());

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!form.check_in || !form.check_out) {
      setError("Please select both check-in and check-out dates.");
      return;
    }

    if (form.check_out <= form.check_in) {
      setError("Check-out date must be after check-in date.");
      return;
    }

    try {
setLoading(true);
setError("");

  const payload = {
    guest: Number(form.guest),
    room: Number(form.room),
    check_in: form.check_in,
    check_out: form.check_out,
    number_of_guests: Number(form.number_of_guests),
    notes: form.notes,
  };

  await apiFetch(
    reservation
      ? `/reservations/${reservation.id}/`
      : "/reservations/",
    {
      method: reservation ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    }
  );

  onSuccess();
} catch (error) {
  console.error(error);
  setError(
    reservation
      ? "Failed to update reservation. Please check the selected dates and room availability."
      : "Failed to create reservation. Please check the selected dates and room availability."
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
{reservation ? "Edit Reservation" : "Add Reservation"}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {reservation
  ? "Update reservation details."
  : "Create a new hotel reservation."}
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
            {/* Guest */}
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
                <option value="">Select guest</option>

                {guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.first_name} {guest.last_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Room */}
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
                <option value="">Select room</option>{rooms.map((room) => (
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

            {/* Date Range */}
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Stay Dates
              </label>

              <button
                type="button"
                onClick={openCalendar}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-left text-sm outline-none transition hover:border-slate-400"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <span className="block text-xs text-slate-400">
                      Check-in
                    </span>

                    <span
                      className={
                        form.check_in
                          ? "font-medium text-slate-800"
                          : "text-slate-400"
                      }
                    >
                      {form.check_in
                        ? formatDisplayDate(form.check_in)
                        : "Select date"}
                    </span>
                  </div>

                  <span className="text-slate-300">→</span>

                  <div>
                    <span className="block text-xs text-slate-400">
                      Check-out
                    </span>

                    <span
                      className={
                        form.check_out
                          ? "font-medium text-slate-800"
                          : "text-slate-400"
                      }
                    >
                      {form.check_out
                        ? formatDisplayDate(form.check_out)
                        : "Select date"}
                    </span>
                  </div>
                </div>

                <span className="text-lg">📅</span>
              </button>

              {showCalendar && (
                <div className="relative mt-2 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
                  <div className="mb-4 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => changeMonth(-1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      ‹
                    </button>

                    <div className="text-sm font-semibold text-slate-800">
                      {calendarMonth.toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => changeMonth(1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      ›
                    </button>
                  </div>

                  <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-600">
                    {selecting === "CHECK_IN"
                      ? "Select check-in date"
                      : "Select check-out date"}
                  </div><div className="mb-2 grid grid-cols-7 text-center text-xs font-medium text-slate-400">
                    <span>Sun</span>
                    <span>Mon</span>
                    <span>Tue</span>
                    <span>Wed</span>
                    <span>Thu</span>
                    <span>Fri</span>
                    <span>Sat</span>
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((day, index) => {
                      const value = formatDate(day);
                      const isCurrentMonth =
                        day.getMonth() === calendarMonth.getMonth();

                      const isPast = value < today;

                      const isCheckIn =
                        value === form.check_in;

                      const isCheckOut =
                        value === form.check_out;

                      const inRange =
                        form.check_in &&
                        form.check_out &&
                        value > form.check_in &&
                        value < form.check_out;

                      const disabled =
                        isPast ||
                        !isCurrentMonth;

                      return (
                        <button
                          key={`${value}-${index}`}
                          type="button"
                          disabled={disabled}
                          onClick={() => selectDate(value)}
                          className={
                            `h-9 rounded-lg text-sm transition
                            ${!isCurrentMonth
                              ? "text-slate-200"
                              : disabled
                                ? "cursor-not-allowed text-slate-300"
                                : "text-slate-700 hover:bg-slate-100"}
                            ${isCheckIn || isCheckOut
                              ? "bg-slate-900 font-semibold text-white hover:bg-slate-800"
                              : ""}
                            ${inRange
                              ? "bg-slate-100 text-slate-800"
                              : ""}
                          `}
                        >
                          {day.getDate()}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowCalendar(false)}
                      className="text-sm font-medium text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Number of guests */}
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

          {/* Notes */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Notes
            </label>

            <textarea name="notes"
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
              {loading
  ? reservation
    ? "Saving..."
    : "Creating..."
  : reservation
    ? "Save Changes"
    : "Create Reservation"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}