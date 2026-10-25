
"use client";

import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getApiBaseUrl } from "@/lib/apiBaseUrl";

const REQUEST_TYPES = [
  { value: "SUPPLIES", label: "Supplies" },
  { value: "CLEANING", label: "Room cleaning" },
  { value: "FOOD", label: "Food and drinks" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "OTHER", label: "Other" },
];

export default function GuestRoomRequestPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [requestType, setRequestType] = useState("SUPPLIES");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSuccess("");
    setError("");

    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError("Please describe what you need.");
      return;
    }

    if (trimmedDescription.length > 2000) {
      setError("Your description must be 2000 characters or fewer.");
      return;
    }

    if (!roomId || !/^\d+$/.test(roomId) || Number(roomId) <= 0) {
      setError("Invalid room link. Please scan the QR code again.");
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setError("The service is not configured. Please contact reception.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${apiUrl}/public-guest-requests/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            room_id: Number(roomId),
            request_type: requestType,
            description: trimmedDescription,
          }),
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Your request could not be submitted. Please try again."
        );
      }

      setSuccess(
        typeof data?.detail === "string"
          ? data.detail
          : "Your request has been submitted successfully."
      );

      setDescription("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!roomId || !/^\d+$/.test(roomId) || Number(roomId) <= 0) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-800">
            Invalid room link
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Please scan the room QR code again or contact reception.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-2xl">
            🏨
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Guest Service Request
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            Room {roomId}
          </p>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            Tell us what you need, and our hotel team will receive your request.
          </p>
        </div>

        {success && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <p className="font-semibold">Request submitted</p>
            <p className="mt-1">{success}</p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="requestType"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Request category
            </label>

            <select
              id="requestType"
              value={requestType}
              onChange={(event) => setRequestType(event.target.value)}
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            >
              {REQUEST_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              How can we help?
            </label>

            <textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="For example: Could you please bring two extra towels?"
              rows={5}
              maxLength={2000}
              required
              disabled={loading}
              className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            />

            <p className="mt-1 text-right text-xs text-slate-500">
              {description.length}/2000
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Submit request"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-5 text-slate-500">
          This service is available during an active hotel stay. If you need
          immediate assistance, please contact reception.
        </p>
      </section>
    </main>
  );
}
