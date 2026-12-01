"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Room {
  id: number;
  number: string;
  room_type: string;
  capacity: number;
  price_per_night: string;
  status: string;
  is_active: boolean;
}

interface Reservation {
  id: number;
  guest: number;
  guest_name: string;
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

interface GuestData {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  national_id: string;
  nationality: string;
  notes: string;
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
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [currentStep, setCurrentStep] = useState(1);

  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selecting, setSelecting] = useState<"CHECK_IN" | "CHECK_OUT">(
    "CHECK_IN",
  );

  const [form, setForm] = useState({
    room: reservation ? String(reservation.room) : "",
    check_in: reservation?.check_in ?? "",
    check_out: reservation?.check_out ?? "",
    number_of_guests: reservation ? String(reservation.number_of_guests) : "1",
    notes: reservation?.notes ?? "",
  });

  const [guestData, setGuestData] = useState<GuestData>({
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    national_id: "",
    nationality: "",
    notes: "",
  });
  const [guestFieldErrors, setGuestFieldErrors] = useState<{
    phone?: string;
    national_id?: string;
  }>({});

  useEffect(() => {
    async function loadData() {
      try {
        setLoadingData(true);

        const roomsData = await apiFetch("/rooms/");

        const allRooms: Room[] = roomsData.results ?? roomsData;
        setRooms(
          allRooms.filter(
            (room) =>
              room.is_active || String(room.id) === String(reservation?.room),
          ),
        );
      } catch (error) {
        console.error(error);
        setError("Failed to load rooms.");
      } finally {
        setLoadingData(false);
      }
    }

    loadData();
  }, []);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  function handleGuestChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    // Phone and national ID accept only English digits.
    if (name === "phone" || name === "national_id") {
      if (!/^[0-9]*$/.test(value)) {
        return;
      }

      const maxLength = name === "phone" ? 11 : 10;

      if (value.length > maxLength) {
        return;
      }

      setGuestFieldErrors((previous) => ({
        ...previous,
        [name]: undefined,
      }));
    }

    setGuestData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  function openCalendar() {
    setShowCalendar(true);

    if (form.check_in) {
      const date = parseDate(form.check_in);

      if (date) {
        setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      }
    }
  }

  function selectDate(value: string) {
    if (!form.check_in || selecting === "CHECK_IN") {
      setForm((previous) => ({
        ...previous,
        check_in: value,
        check_out: "",
      }));

      setSelecting("CHECK_OUT");
      setError("");
      return;
    }

    if (value <= form.check_in) {
      setForm((previous) => ({
        ...previous,
        check_in: value,
        check_out: "",
      }));

      setSelecting("CHECK_OUT");
      setError("");
      return;
    }

    setForm((previous) => ({
      ...previous,
      check_out: value,
    }));

    setShowCalendar(false);
    setSelecting("CHECK_IN");
    setError("");
  }

  function changeMonth(amount: number) {
    setCalendarMonth(
      (previous) =>
        new Date(previous.getFullYear(), previous.getMonth() + amount, 1),
    );
  }

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days: Date[] = [];
    const startOffset = firstDay.getDay();

    for (let i = 0; i < startOffset; i++) {
      days.push(new Date(year, month, i - startOffset + 1));
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      days.push(new Date(year, month, day));
    }

    while (days.length % 7 !== 0) {
      const nextDay = days.length - (startOffset + lastDay.getDate()) + 1;

      days.push(new Date(year, month + 1, nextDay));
    }

    return days;
  }, [calendarMonth]);

  const today = formatDate(new Date());

  const selectedRoom = rooms.find((room) => String(room.id) === form.room);
  const numberOfNights =
    form.check_in && form.check_out
      ? Math.round(
          (new Date(`${form.check_out}T00:00:00`).getTime() -
            new Date(`${form.check_in}T00:00:00`).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 0;

  const totalAmount =
    selectedRoom && numberOfNights > 0
      ? Number(selectedRoom.price_per_night) * numberOfNights
      : null;

  const formatAmount = (amount: number) =>
    amount.toLocaleString("en-US", {
      maximumFractionDigits: 2,
    });

  function validateStep(step: number) {
    setError("");

    if (step === 1 && !reservation) {
      const fieldErrors: {
        phone?: string;
        national_id?: string;
      } = {};

      if (!guestData.first_name.trim() || !guestData.last_name.trim()) {
        setError("Please enter the guest's first name and last name.");
        return false;
      }

      if (!/^[0-9]{11}$/.test(guestData.phone)) {
        fieldErrors.phone =
          "Phone number must contain exactly 11 English digits.";
      }

      if (guestData.national_id && !/^[0-9]{10}$/.test(guestData.national_id)) {
        fieldErrors.national_id =
          "National ID must contain exactly 10 English digits.";
      }

      setGuestFieldErrors(fieldErrors);

      if (Object.keys(fieldErrors).length > 0) {
        return false;
      }
    }

    if (step === 2) {
      if (!form.room) {
        setError("Please select a room.");
        return false;
      }

      if (!form.check_in || !form.check_out) {
        setError("Please select both check-in and check-out dates.");
        return false;
      }

      if (form.check_out <= form.check_in) {
        setError("Check-out date must be after check-in date.");
        return false;
      }

      const numberOfGuests = Number(form.number_of_guests);

      if (
        !form.number_of_guests ||
        !Number.isInteger(numberOfGuests) ||
        numberOfGuests < 1
      ) {
        setError("Number of guests must be a whole number of at least 1.");
        return false;
      }

      if (selectedRoom && numberOfGuests > selectedRoom.capacity) {
        setError(
          `This room can accommodate a maximum of ${selectedRoom.capacity} guests. Please reduce the number of guests.`,
        );
        return false;
      }
    }

    return true;
  }

  function goToNextStep() {
    if (!validateStep(currentStep)) {
      return;
    }

    setCurrentStep((previous) => Math.min(previous + 1, 3));
    setError("");
    setShowCalendar(false);
  }

  function goToPreviousStep() {
    setCurrentStep((previous) => Math.max(previous - 1, 1));
    setError("");
    setShowCalendar(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    // Prevent reservation submission before the final step.
    if (currentStep !== 3) {
      return;
    }

    if (!validateStep(1)) {
      if (!reservation) {
        setCurrentStep(1);
      }

      return;
    }

    if (!validateStep(2)) {
      setCurrentStep(2);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const commonPayload = {
        room: Number(form.room),
        check_in: form.check_in,
        check_out: form.check_out,
        number_of_guests: Number(form.number_of_guests),
        notes: form.notes,
      };

      const payload = reservation
        ? commonPayload
        : {
            ...commonPayload,
            guest_data: {
              first_name: guestData.first_name.trim(),
              last_name: guestData.last_name.trim(),
              phone: guestData.phone.trim(),
              email: guestData.email.trim(),
              national_id: guestData.national_id.trim(),
              nationality: guestData.nationality.trim(),
              notes: guestData.notes.trim(),
            },
          };

      await apiFetch(
        reservation ? `/reservations/${reservation.id}/` : "/reservations/",
        {
          method: reservation ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      onSuccess();
    } catch (error) {
      console.error("Reservation submission failed:", error);

      const fallbackMessage = reservation
        ? "Failed to update reservation. Please check the selected dates and room availability."
        : "Failed to create reservation. Please check the guest information, selected dates, and room availability.";

      const errorMessage =
        error instanceof Error && error.message.trim()
          ? error.message
          : fallbackMessage;

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  const steps = [
    { number: 1, label: "Guest Information" },
    { number: 2, label: "Reservation Details" },
    { number: 3, label: "Review & Confirm" },
  ];

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">
            {reservation ? "Edit Reservation" : "Add Reservation"}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {reservation
              ? "Update reservation details."
              : "Complete the steps below to create a reservation."}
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
        <p className="text-sm text-slate-500">Loading rooms...</p>
      ) : (
        <form onSubmit={handleSubmit}>
          {/* Step Indicator */}
          <div className="mb-7">
            <div className="mb-4 flex items-center justify-between gap-2">
              {steps.map((step, index) => (
                <div
                  key={step.number}
                  className="flex min-w-0 flex-1 items-center"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        currentStep === step.number
                          ? "bg-slate-900 text-white"
                          : currentStep > step.number
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {currentStep > step.number ? "✓" : step.number}
                    </div>

                    <span
                      className={`hidden truncate text-xs font-medium sm:block ${
                        currentStep === step.number
                          ? "text-slate-900"
                          : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>

                  {index < steps.length - 1 && (
                    <div
                      className={`mx-2 h-px flex-1 ${
                        currentStep > step.number
                          ? "bg-emerald-300"
                          : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-slate-800 transition-all duration-300"
                style={{
                  width: `${(currentStep / 3) * 100}%`,
                }}
              />
            </div>

            <p className="mt-2 text-xs text-slate-400">
              Step {currentStep} of 3
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* STEP 1: Guest Information */}
          {currentStep === 1 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Guest Information
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {reservation
                    ? "Guest information is read-only and cannot be changed."
                    : "Enter the guest's details. Existing guests will be matched automatically."}
                </p>
              </div>

              {reservation ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Guest
                  </label>

                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                    {reservation.guest_name || "—"}
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        First Name *
                      </label>

                      <input
                        type="text"
                        name="first_name"
                        value={guestData.first_name}
                        onChange={handleGuestChange}
                        required
                        maxLength={100}
                        placeholder="First name"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        Last Name *
                      </label>

                      <input
                        type="text"
                        name="last_name"
                        value={guestData.last_name}
                        onChange={handleGuestChange}
                        required
                        maxLength={100}
                        placeholder="Last name"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        Phone Number *
                      </label>

                      <input
                        type="tel"
                        name="phone"
                        value={guestData.phone}
                        onChange={handleGuestChange}
                        required
                        maxLength={11}
                        inputMode="numeric"
                        placeholder="09123456789"
                        aria-invalid={Boolean(guestFieldErrors.phone)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-slate-400 ${
                          guestFieldErrors.phone
                            ? "border-red-400"
                            : "border-slate-200"
                        }`}
                      />

                      {guestFieldErrors.phone && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {guestFieldErrors.phone}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-400">
                        Enter exactly 11 English digits.
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        National ID
                      </label>

                      <input
                        type="text"
                        name="national_id"
                        value={guestData.national_id}
                        onChange={handleGuestChange}
                        maxLength={10}
                        inputMode="numeric"
                        placeholder="National ID (optional)"
                        aria-invalid={Boolean(guestFieldErrors.national_id)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-slate-400 ${
                          guestFieldErrors.national_id
                            ? "border-red-400"
                            : "border-slate-200"
                        }`}
                      />

                      {guestFieldErrors.national_id && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {guestFieldErrors.national_id}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-400">
                        Optional. If entered, exactly 10 English digits.
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        Email
                      </label>

                      <input
                        type="email"
                        name="email"
                        value={guestData.email}
                        onChange={handleGuestChange}
                        placeholder="Email address (optional)"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        Nationality
                      </label>

                      <input
                        type="text"
                        name="nationality"
                        value={guestData.nationality}
                        onChange={handleGuestChange}
                        maxLength={50}
                        placeholder="Nationality (optional)"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
                    If this guest already exists, the system will connect the
                    reservation to the existing guest record instead of creating
                    a duplicate.
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Guest Notes
                    </label>

                    <textarea
                      name="notes"
                      value={guestData.notes}
                      onChange={(event) => {
                        setGuestData((previous) => ({
                          ...previous,
                          notes: event.target.value,
                        }));
                        setError("");
                      }}
                      rows={2}
                      placeholder="Optional guest notes..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* STEP 2: Reservation Details */}
          {currentStep === 2 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Reservation Details
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Select the room and stay dates.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {/* Room */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Room *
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
                        disabled={
                          room.status !== "AVAILABLE" &&
                          String(room.id) !== form.room
                        }
                      >
                        Room {room.number} — {room.room_type ?? ""} —{" "}
                        {room.price_per_night} / night
                        {room.status !== "AVAILABLE" ? ` (${room.status})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Number of guests */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Number of Guests *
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

                {/* Date Range */}
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Stay Dates *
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
                      </div>

                      <div className="mb-2 grid grid-cols-7 text-center text-xs font-medium text-slate-400">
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
                          const isCheckIn = value === form.check_in;
                          const isCheckOut = value === form.check_out;

                          const inRange =
                            form.check_in &&
                            form.check_out &&
                            value > form.check_in &&
                            value < form.check_out;

                          const disabled = isPast || !isCurrentMonth;

                          return (
                            <button
                              key={`${value}-${index}`}
                              type="button"
                              disabled={disabled}
                              onClick={() => selectDate(value)}
                              className={`h-9 rounded-lg text-sm transition
                                ${
                                  !isCurrentMonth
                                    ? "text-slate-200"
                                    : disabled
                                      ? "cursor-not-allowed text-slate-300"
                                      : "text-slate-700 hover:bg-slate-100"
                                }
                                ${
                                  isCheckIn || isCheckOut
                                    ? "bg-slate-900 font-semibold text-white hover:bg-slate-800"
                                    : ""
                                }
                                ${
                                  inRange ? "bg-slate-100 text-slate-800" : ""
                                }`}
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
              </div>

              {/* Reservation Notes */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Reservation Notes
                </label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  placeholder="Optional reservation notes..."
                />
              </div>
            </div>
          )}

          {/* STEP 3: Review */}
          {currentStep === 3 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Review & Confirm
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Please review the information before submitting.
                </p>
              </div>

              {/* Guest Summary */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-800">
                    Guest Information
                  </h4>

                  {!reservation && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentStep(1);
                        setError("");
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {reservation ? (
                  <div>
                    <p className="font-medium text-slate-800">
                      {reservation.guest_name || "—"}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-400">Full Name</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.first_name} {guestData.last_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Phone</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.phone}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">National ID</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.national_id || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Email</p>
                      <p className="mt-1 break-all font-medium text-slate-800">
                        {guestData.email || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">Nationality</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.nationality || "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Reservation Summary */}
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-800">
                    Reservation Details
                  </h4>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(2);
                      setError("");
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Edit
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-400">Room</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {selectedRoom
                        ? `Room ${selectedRoom.number} — ${selectedRoom.room_type}`
                        : "No room selected"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Number of Guests</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {form.number_of_guests}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Check-in</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {formatDisplayDate(form.check_in)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Check-out</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {formatDisplayDate(form.check_out)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Price per Night</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {selectedRoom?.price_per_night ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Number of Nights</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {numberOfNights > 0 ? numberOfNights : "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Total Amount</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {totalAmount !== null ? formatAmount(totalAmount) : "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Reservation Notes</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">
                      {form.notes || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {!reservation && (
                <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
                  The system will check whether this guest already exists before
                  creating a new guest profile.
                </div>
              )}
            </div>
          )}

          {/* Navigation */}
          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={goToPreviousStep}
                  disabled={loading}
                  className="w-full rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
                >
                  ← Back
                </button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              {currentStep < 3 ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    goToNextStep();
                  }}
                  className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  Next →
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? reservation
                      ? "Saving..."
                      : "Creating..."
                    : reservation
                      ? "Confirm Changes"
                      : "Create Reservation"}
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
