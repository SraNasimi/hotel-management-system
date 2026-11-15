
"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl } from "@/lib/apiBaseUrl";

const REQUEST_TYPES = [
  { value: "SUPPLIES", label: "Supplies" },
  { value: "CLEANING", label: "Room cleaning" },
  { value: "FOOD", label: "Food and drinks" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "OTHER", label: "Other" },
];

const REVIEW_RATINGS = [
  { value: 1, label: "1 - Very poor" },
  { value: 2, label: "2 - Poor" },
  { value: 3, label: "3 - Average" },
  { value: 4, label: "4 - Good" },
  { value: 5, label: "5 - Excellent" },
];

interface TrackingResult {
  tracking_code: string;
  request_type_display: string;
  description: string;
  status_display: string;
  created_at: string;
  completed_at: string | null;
}

type RoomAccessStatus =
  | "checking"
  | "valid"
  | "inactive"
  | "invalid"
  | "unavailable";

function getStatusStyle(status: string) {
  const normalized = status.toUpperCase().replace(/\s+/g, "_");

  if (normalized === "COMPLETED") {
    return "border-green-200 bg-green-50 text-green-800";
  }

  if (normalized === "IN_PROGRESS") {
    return "border-blue-200 bg-blue-50 text-blue-800";
  }

  if (normalized === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-800";
  }

  return "border-amber-200 bg-amber-50 text-amber-800";
}

function uniqueCodes(codes: string[]) {
  return Array.from(
    new Set(codes.map((code) => code.trim()).filter(Boolean))
  );
}

function readSavedCodes(roomId: string): string[] {
  try {
    const saved = localStorage.getItem(
      `guestRequestTrackingCodes:${roomId}`
    );

    if (saved) {
      const parsed: unknown = JSON.parse(saved);

      if (
        Array.isArray(parsed) &&
        parsed.every((item) => typeof item === "string")
      ) {
        return uniqueCodes(parsed);
      }
    }
  } catch {
    // Fall back to the older single-code storage format.
  }

  try {
    const legacyCode = localStorage.getItem(
      `guestRequestTrackingCode:${roomId}`
    );

    return legacyCode ? [legacyCode.trim()].filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveCodes(roomId: string, codes: string[]) {
  const cleaned = uniqueCodes(codes);

  localStorage.setItem(
    `guestRequestTrackingCodes:${roomId}`,
    JSON.stringify(cleaned)
  );

  if (cleaned.length > 0) {
    localStorage.setItem(
      `guestRequestTrackingCode:${roomId}`,
      cleaned[cleaned.length - 1]
    );
  } else {
    localStorage.removeItem(`guestRequestTrackingCode:${roomId}`);
  }
}

export default function GuestRoomRequestPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [requestType, setRequestType] = useState("SUPPLIES");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [trackingCodes, setTrackingCodes] = useState<string[]>([]);
  const [trackingInput, setTrackingInput] = useState("");
  const [trackingResults, setTrackingResults] = useState<TrackingResult[]>([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  // Guest review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [reviewError, setReviewError] = useState("");

  const [accessStatus, setAccessStatus] =
    useState<RoomAccessStatus>("checking");
  const [accessMessage, setAccessMessage] = useState("");

  // شماره واقعی اتاق برای نمایش به مهمان
  const [roomNumber, setRoomNumber] = useState<string | null>(null);

  // اعتبارسنجی QR و وضعیت اتاق هنگام بازشدن صفحه عمومی
  useEffect(() => {
    if (!roomId || !/^\d+$/.test(roomId) || Number(roomId) <= 0) {
      setAccessStatus("invalid");
      setAccessMessage(
        "Invalid room link. Please scan the room QR code again."
      );
      return;
    }

    let cancelled = false;

    async function validateRoomAccess() {
      setAccessStatus("checking");
      setAccessMessage("");
      setRoomNumber(null);

      const qrToken = new URLSearchParams(
        window.location.search
      ).get("token");

      if (!qrToken) {
        setAccessStatus("invalid");
        setAccessMessage(
          "Invalid or expired QR code. Please scan the room QR code again."
        );
        return;
      }

      try {
        const apiUrl = getApiBaseUrl();

        const response = await fetch(
          `${apiUrl}/public-rooms/${roomId}/?token=${encodeURIComponent(qrToken)}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const data = await response.json().catch(() => null);

        if (cancelled) return;

        if (response.ok) {
          if (data?.number !== undefined && data?.number !== null) {
            setRoomNumber(String(data.number));
          }

          setAccessStatus("valid");
          return;
        }

        if (
          response.status === 403 &&
          typeof data?.detail === "string" &&
          data.detail.toLowerCase().includes("inactive")
        ) {
          setAccessStatus("inactive");
          setAccessMessage(
            "This room is currently inactive. New service requests and reviews are unavailable."
          );
          return;
        }

        if (response.status === 403 || response.status === 404) {
          setAccessStatus("invalid");
          setAccessMessage(
            "This QR code is invalid or has expired. Please contact reception for assistance."
          );
          return;
        }

        setAccessStatus("unavailable");
        setAccessMessage(
          "Room access could not be verified. Please try again later or contact reception."
        );
      } catch {
        if (!cancelled) {
          setAccessStatus("unavailable");
          setAccessMessage(
            "Could not connect to the hotel service. Please try again later."
          );
        }
      }
    }

    void validateRoomAccess();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  // بازیابی درخواست‌های قبلی پس از بارگذاری مجدد صفحه
  useEffect(() => {
    if (!roomId || !/^\d+$/.test(roomId) || Number(roomId) <= 0) {
      return;
    }

    let cancelled = false;

    async function restoreRequests() {
      const savedCodes = readSavedCodes(roomId);

      if (cancelled) return;

      setTrackingCodes(savedCodes);
      setTrackingInput(savedCodes[savedCodes.length - 1] ?? "");

      if (savedCodes.length === 0) {
        setTrackingResults([]);
        return;
      }

      setTrackingLoading(true);
      setTrackingError("");

      try {
        const apiUrl = getApiBaseUrl();

        const checks = await Promise.all(
          savedCodes.map(async (code) => {
            try {
              const response = await fetch(
                `${apiUrl}/public-guest-requests/track/${encodeURIComponent(code)}/`,
                {
                  method: "GET",
                  cache: "no-store",
                }
              );

              const data = await response.json().catch(() => null);

              if (response.ok) {
                return {
                  code,
                  result: data as TrackingResult,
                  expired: false,
                  failed: false,
                };
              }

              return {
                code,
                result: null,
                expired: response.status === 404,
                failed: response.status !== 404,
              };
            } catch {
              return {
                code,
                result: null,
                expired: false,
                failed: true,
              };
            }
          })
        );

        if (cancelled) return;

        const validResults = checks
          .filter(
            (item): item is typeof item & { result: TrackingResult } =>
              item.result !== null
          )
          .map((item) => item.result);

        const validCodes = uniqueCodes(
          checks.filter((item) => !item.expired).map((item) => item.code)
        );

        setTrackingResults(validResults);
        setTrackingCodes(validCodes);

        try {
          saveCodes(roomId, validCodes);
        } catch {
          setTrackingError(
            "Your requests were loaded, but this browser could not update saved tracking codes."
          );
        }

        if (checks.some((item) => item.failed)) {
          setTrackingError(
            "Some requests could not be checked because of a connection problem. Please try again."
          );
        }
      } catch {
        if (!cancelled) {
          setTrackingError(
            "Could not restore your requests. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setTrackingLoading(false);
        }
      }
    }

    void restoreRequests();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  async function fetchTrackingResult(
    apiUrl: string,
    code: string
  ): Promise<TrackingResult | null> {
    const response = await fetch(
      `${apiUrl}/public-guest-requests/track/${encodeURIComponent(code)}/`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        typeof data?.detail === "string"
          ? data.detail
          : "Could not find this request. Please check the tracking code."
      );
    }

    return data as TrackingResult;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setSuccess("");
    setError("");
    setTrackingError("");
    setCopiedCode("");

    if (accessStatus !== "valid") {
      setError(
        "This room QR code is not valid. Please scan the room QR code again."
      );
      return;
    }

    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError("Please describe what you need.");
      return;
    }

    if (trimmedDescription.length > 2000) {
      setError("Your description must be 2000 characters or fewer.");
      return;
    }

    const qrToken = new URLSearchParams(window.location.search).get("token");

    if (!qrToken) {
      setError(
        "Invalid or expired QR code. Please scan the room QR code again."
      );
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
      const response = await fetch(`${apiUrl}/public-guest-requests/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: Number(roomId),
          qr_token: qrToken,
          request_type: requestType,
          description: trimmedDescription,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Your request could not be submitted. Please try again."
        );
      }

      if (typeof data?.tracking_code !== "string") {
        throw new Error(
          "Your request was submitted, but no tracking code was returned. Please contact reception."
        );
      }

      const newCode = data.tracking_code;

      const updatedCodes = uniqueCodes([
        ...readSavedCodes(roomId),
        newCode,
      ]);

      setTrackingCodes(updatedCodes);
      setTrackingInput(newCode);
      setDescription("");
      setSuccess(
        typeof data.detail === "string"
          ? data.detail
          : "Your request has been submitted successfully."
      );

      try {
        saveCodes(roomId, updatedCodes);
      } catch {
        setTrackingError(
          "The request was submitted, but this browser could not save its tracking code. Please copy it."
        );
      }

      setTrackingLoading(true);

      const results = await Promise.all(
        updatedCodes.map(async (code) => {
          try {
            return await fetchTrackingResult(apiUrl, code);
          } catch {
            return null;
          }
        })
      );

      const validResults = results.filter(
        (item): item is TrackingResult => item !== null
      );

      setTrackingResults(validResults);

      const validCodes = validResults.map((item) => item.tracking_code);
      setTrackingCodes(validCodes);

      try {
        saveCodes(roomId, validCodes);
      } catch {
        setTrackingError(
          "Your requests are displayed, but the browser could not update the saved tracking codes."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
      setTrackingLoading(false);
    }
  }

  async function handleTrackRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setTrackingError("");
    setCopiedCode("");

    const code = trackingInput.trim();

    if (!code) {
      setTrackingError("Please enter your tracking code.");
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setTrackingError(
        "The service is not configured. Please contact reception."
      );
      return;
    }

    setTrackingLoading(true);

    try {
      const result = await fetchTrackingResult(apiUrl, code);

      if (!result) {
        throw new Error("Could not find this request.");
      }

      const updatedCodes = uniqueCodes([
        ...trackingCodes,
        result.tracking_code,
      ]);

      setTrackingCodes(updatedCodes);
      setTrackingInput(result.tracking_code);

      setTrackingResults((previous) => {
        const withoutDuplicate = previous.filter(
          (item) => item.tracking_code !== result.tracking_code
        );

        return [result, ...withoutDuplicate];
      });

      try {
        saveCodes(roomId, updatedCodes);
      } catch {
        setTrackingError(
          "The request was found, but this browser could not save the tracking code."
        );
      }
    } catch (err) {
      setTrackingError(
        err instanceof Error
          ? err.message
          : "Could not check the request. Please try again."
      );
    } finally {
      setTrackingLoading(false);
    }
  }

  async function handleSubmitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (reviewLoading) return;

    setReviewError("");
    setReviewSuccess("");

    if (accessStatus !== "valid") {
      setReviewError(
        "This room QR code is not valid. Please scan the room QR code again."
      );
      return;
    }

    const qrToken = new URLSearchParams(window.location.search).get("token");

    if (!qrToken) {
      setReviewError(
        "Invalid or expired QR code. Please scan the room QR code again."
      );
      return;
    }

    const trimmedComment = reviewComment.trim();

    if (trimmedComment.length > 2000) {
      setReviewError("Your comment must be 2000 characters or fewer.");
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setReviewError(
        "The service is not configured. Please contact reception."
      );
      return;
    }

    setReviewLoading(true);

    try {
      const response = await fetch(`${apiUrl}/public-reviews/submit/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          room_id: Number(roomId),
          qr_token: qrToken,
          rating: reviewRating,
          comment: trimmedComment,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Your review could not be submitted. Please try again."
        );
      }

      setReviewSuccess(
        typeof data?.detail === "string"
          ? data.detail
          : "Thank you! Your review has been submitted."
      );

      setReviewComment("");
      setReviewRating(5);
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setReviewLoading(false);
    }
  }

  async function handleCopyCode(code: string) {
    setTrackingError("");

    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = code;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);

        let copiedSuccessfully = false;

        try {
          textarea.focus();
          textarea.select();
          textarea.setSelectionRange(0, textarea.value.length);
          copiedSuccessfully = document.execCommand("copy");
        } finally {
          document.body.removeChild(textarea);
        }

        if (!copiedSuccessfully) {
          throw new Error("Copy failed");
        }
      }

      setCopiedCode(code);
    } catch {
      setCopiedCode("");
      setTrackingError(
        "Copy failed. Please select the tracking code and copy it manually."
      );
    }
  }

  const validRoomId =
    Boolean(roomId) && /^\d+$/.test(roomId) && Number(roomId) > 0;

  if (!validRoomId) {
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
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-lg space-y-6">
        {accessStatus === "checking" && (
          <section
            role="status"
            className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center text-sm text-blue-800"
          >
            Verifying room QR code...
          </section>
        )}

        {accessStatus !== "valid" && accessStatus !== "checking" && (
          <section
            role="alert"
            className={`rounded-2xl border p-5 text-center text-sm ${
              accessStatus === "inactive"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <h1 className="font-bold">
              {accessStatus === "inactive"
                ? "Room Unavailable"
                : accessStatus === "invalid"
                  ? "Invalid QR Code"
                  : "Service Temporarily Unavailable"}
            </h1>
            <p className="mt-2 leading-6">{accessMessage}</p>
          </section>
        )}

        {/* Service request form */}
        {accessStatus === "valid" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <header className="mb-7 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-2xl">
                🏨
              </div>

              <h1 className="text-2xl font-bold text-slate-900">
                Guest Service Request
              </h1>

              <p className="mt-2 text-sm text-slate-600">
                Room {roomNumber ?? roomId}
              </p>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                Tell us what you need, and our hotel team will receive your
                request.
              </p>
            </header>

            {success && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
              >
                <p className="font-semibold">Request submitted</p>
                <p className="mt-1">{success}</p>
                <p className="mt-3">
                  Your tracking code:{" "}
                  <span className="break-all font-mono font-bold">
                    {trackingInput}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyCode(trackingInput)}
                  className="mt-3 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                >
                  {copiedCode === trackingInput ? "Copied" : "Copy tracking code"}
                </button>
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
          </section>
        )}

        {/* Guest review form */}
        {accessStatus === "valid" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <header className="mb-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-2xl">
                ⭐
              </div>

              <h2 className="text-xl font-bold text-slate-900">
                Share Your Experience
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                We value your feedback. Tell us how your stay has been.
              </p>
            </header>

            {reviewSuccess && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
              >
                <p className="font-semibold">Thank you for your feedback!</p>
                <p className="mt-1">{reviewSuccess}</p>
              </div>
            )}

            {reviewError && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {reviewError}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="space-y-5">
              <div>
                <label
                  htmlFor="reviewRating"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  How would you rate your stay?
                </label>

                <select
                  id="reviewRating"
                  value={reviewRating}
                  onChange={(event) =>
                    setReviewRating(Number(event.target.value))
                  }
                  disabled={reviewLoading}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:bg-slate-100"
                >
                  {REVIEW_RATINGS.map((rating) => (
                    <option key={rating.value} value={rating.value}>
                      {rating.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reviewComment"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Your comments (optional)
                </label>

                <textarea
                  id="reviewComment"
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  placeholder="What did you like? What could we improve?"
                  rows={4}
                  maxLength={2000}
                  disabled={reviewLoading}
                  className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-800 outline-none placeholder:text-slate-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:bg-slate-100"
                />

                <p className="mt-1 text-right text-xs text-slate-500">
                  {reviewComment.length}/2000
                </p>
              </div>

              <button
                type="submit"
                disabled={reviewLoading}
                className="w-full rounded-xl bg-amber-500 px-5 py-3.5 font-semibold text-white transition hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {reviewLoading ? "Submitting review..." : "Submit review"}
              </button>
            </form>

            <p className="mt-4 text-xs leading-5 text-slate-500">
              Reviews can be submitted once during an active stay. If you have
              already submitted a review for this stay, you cannot submit another.
            </p>
          </section>
        )}

        {/* Request tracking remains available even if the room is inactive */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">
            Track your requests
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Your saved requests for the current active stay will appear below.
            You can also enter a tracking code manually.
          </p>

          <form onSubmit={handleTrackRequest} className="mt-5 space-y-3">
            <label
              htmlFor="trackingCode"
              className="block text-sm font-medium text-slate-700"
            >
              Tracking code
            </label>

            <input
              id="trackingCode"
              value={trackingInput}
              onChange={(event) => setTrackingInput(event.target.value)}
              placeholder="Enter your tracking code"
              maxLength={200}
              autoComplete="off"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="submit"
              disabled={trackingLoading}
              className="w-full rounded-xl border border-blue-600 px-5 py-3 font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-60"
            >
              {trackingLoading ? "Checking..." : "Check status"}
            </button>
          </form>

          {trackingError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {trackingError}
            </p>
          )}

          {trackingLoading && trackingResults.length === 0 && (
            <p className="mt-4 text-sm text-slate-500">
              Loading your requests...
            </p>
          )}

          {!trackingLoading && trackingResults.length === 0 && (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No trackable requests found for this stay yet.
            </p>
          )}

          <div className="mt-5 space-y-4">
            {trackingResults.map((result) => (
              <article
                key={result.tracking_code}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="text-xs text-slate-500">Tracking code</p>
                <p className="mt-1 break-all font-mono text-sm font-semibold text-slate-900">
                  {result.tracking_code}
                </p>

                <button
                  type="button"
                  onClick={() => handleCopyCode(result.tracking_code)}
                  className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copiedCode === result.tracking_code
                    ? "Copied"
                    : "Copy code"}
                </button>

                <p className="mt-4 text-xs text-slate-500">
                  Request category
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {result.request_type_display}
                </p>

                <p className="mt-4 text-xs text-slate-500">Your request</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                  {result.description}
                </p>

                <p className="mt-4 text-xs text-slate-500">Current status</p>
                <span
                  className={`mt-2 inline-flex rounded-full border px-3 py-1.5 text-sm font-semibold ${getStatusStyle(
                    result.status_display
                  )}`}
                >
                  {result.status_display}
                </span>

                <p className="mt-4 text-xs text-slate-500">Submitted</p>
                <p className="mt-1 text-sm text-slate-800">
                  {new Date(result.created_at).toLocaleString()}
                </p>

                {result.completed_at && (
                  <>
                    <p className="mt-4 text-xs text-slate-500">Completed</p>
                    <p className="mt-1 text-sm text-slate-800">
                      {new Date(result.completed_at).toLocaleString()}
                    </p>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>

        <p className="text-center text-xs leading-5 text-slate-500">
          This service is available during an active hotel stay. If you need
          immediate assistance, please contact reception.
        </p>
      </div>
    </main>
  );
}