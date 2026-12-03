"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl } from "@/lib/apiBaseUrl";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";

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
  return Array.from(new Set(codes.map((code) => code.trim()).filter(Boolean)));
}

function readSavedCodes(roomId: string): string[] {
  try {
    const saved = localStorage.getItem(`guestRequestTrackingCodes:${roomId}`);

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
      `guestRequestTrackingCode:${roomId}`,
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
    JSON.stringify(cleaned),
  );

  if (cleaned.length > 0) {
    localStorage.setItem(
      `guestRequestTrackingCode:${roomId}`,
      cleaned[cleaned.length - 1],
    );
  } else {
    localStorage.removeItem(`guestRequestTrackingCode:${roomId}`);
  }
}

export default function GuestRoomRequestPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;

  const { language, direction, toggleLanguage } = useLanguage();
  const isFa = language === "fa";

  const t = (en: string, fa: string) => (isFa ? fa : en);
  const number = (value: number) => formatNumber(value, language);

  const formatDateTime = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return t("Date unavailable", "تاریخ نامشخص");
    }

    return date.toLocaleString(isFa ? "fa-IR" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const requestTypes = [
    { value: "SUPPLIES", label: t("Supplies", "لوازم و ملزومات") },
    { value: "CLEANING", label: t("Room cleaning", "نظافت اتاق") },
    { value: "FOOD", label: t("Food and drinks", "غذا و نوشیدنی") },
    { value: "MAINTENANCE", label: t("Maintenance", "تعمیر و نگهداری") },
    { value: "OTHER", label: t("Other", "سایر موارد") },
  ];

  const reviewRatings = [
    { value: 1, label: t("1 - Very poor", "۱ - بسیار ضعیف") },
    { value: 2, label: t("2 - Poor", "۲ - ضعیف") },
    { value: 3, label: t("3 - Average", "۳ - متوسط") },
    { value: 4, label: t("4 - Good", "۴ - خوب") },
    { value: 5, label: t("5 - Excellent", "۵ - عالی") },
  ];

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

  const [roomNumber, setRoomNumber] = useState<string | null>(null);

  // Validate QR code and room status.
  useEffect(() => {
    if (!roomId || !/^\d+$/.test(roomId) || Number(roomId) <= 0) {
      setAccessStatus("invalid");
      setAccessMessage(
        t(
          "Invalid room link. Please scan the room QR code again.",
          "لینک اتاق نامعتبر است. لطفاً دوباره کد QR اتاق را اسکن کنید.",
        ),
      );
      return;
    }

    let cancelled = false;

    async function validateRoomAccess() {
      setAccessStatus("checking");
      setAccessMessage("");
      setRoomNumber(null);

      const qrToken = new URLSearchParams(window.location.search).get("token");

      if (!qrToken) {
        setAccessStatus("invalid");
        setAccessMessage(
          t(
            "Invalid or expired QR code. Please scan the room QR code again.",
            "کد QR نامعتبر یا منقضی شده است. لطفاً دوباره کد QR اتاق را اسکن کنید.",
          ),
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
          },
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
            t(
              "This room is currently inactive. New service requests and reviews are unavailable.",
              "این اتاق در حال حاضر غیرفعال است. ثبت درخواست خدمات و بازخورد جدید امکان‌پذیر نیست.",
            ),
          );
          return;
        }

        if (response.status === 403 || response.status === 404) {
          setAccessStatus("invalid");
          setAccessMessage(
            t(
              "This QR code is invalid or has expired. Please contact reception for assistance.",
              "این کد QR نامعتبر یا منقضی شده است. برای دریافت راهنمایی با پذیرش تماس بگیرید.",
            ),
          );
          return;
        }

        setAccessStatus("unavailable");
        setAccessMessage(
          t(
            "Room access could not be verified. Please try again later or contact reception.",
            "امکان تأیید دسترسی به اتاق وجود ندارد. لطفاً بعداً دوباره تلاش کنید یا با پذیرش تماس بگیرید.",
          ),
        );
      } catch {
        if (!cancelled) {
          setAccessStatus("unavailable");
          setAccessMessage(
            t(
              "Could not connect to the hotel service. Please try again later.",
              "اتصال به سامانه هتل برقرار نشد. لطفاً بعداً دوباره تلاش کنید.",
            ),
          );
        }
      }
    }

    void validateRoomAccess();

    return () => {
      cancelled = true;
    };
  }, [roomId, language]);

  // Restore previously saved tracking codes.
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
                },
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
          }),
        );

        if (cancelled) return;

        const validResults = checks
          .filter(
            (item): item is typeof item & { result: TrackingResult } =>
              item.result !== null,
          )
          .map((item) => item.result);

        const validCodes = uniqueCodes(
          checks.filter((item) => !item.expired).map((item) => item.code),
        );

        setTrackingResults(validResults);
        setTrackingCodes(validCodes);

        try {
          saveCodes(roomId, validCodes);
        } catch {
          setTrackingError(
            t(
              "Your requests were loaded, but this browser could not update saved tracking codes.",
              "درخواست‌های شما بارگذاری شدند، اما مرورگر نتوانست کدهای رهگیری ذخیره‌شده را به‌روزرسانی کند.",
            ),
          );
        }

        if (checks.some((item) => item.failed)) {
          setTrackingError(
            t(
              "Some requests could not be checked because of a connection problem. Please try again.",
              "به دلیل مشکل اتصال، بررسی برخی درخواست‌ها امکان‌پذیر نبود. لطفاً دوباره تلاش کنید.",
            ),
          );
        }
      } catch {
        if (!cancelled) {
          setTrackingError(
            t(
              "Could not restore your requests. Please try again.",
              "بازیابی درخواست‌های شما امکان‌پذیر نبود. لطفاً دوباره تلاش کنید.",
            ),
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
  }, [roomId, language]);

  async function fetchTrackingResult(
    apiUrl: string,
    code: string,
  ): Promise<TrackingResult | null> {
    const response = await fetch(
      `${apiUrl}/public-guest-requests/track/${encodeURIComponent(code)}/`,
      {
        method: "GET",
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        typeof data?.detail === "string"
          ? data.detail
          : t(
              "Could not find this request. Please check the tracking code.",
              "درخواستی با این کد پیدا نشد. لطفاً کد رهگیری را بررسی کنید.",
            ),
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
        t(
          "This room QR code is not valid. Please scan the room QR code again.",
          "کد QR این اتاق معتبر نیست. لطفاً دوباره کد QR اتاق را اسکن کنید.",
        ),
      );
      return;
    }

    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError(
        t("Please describe what you need.", "لطفاً درخواست خود را توضیح دهید."),
      );
      return;
    }

    if (trimmedDescription.length > 2000) {
      setError(
        t(
          "Your description must be 2000 characters or fewer.",
          "توضیحات شما نباید بیشتر از ۲۰۰۰ نویسه باشد.",
        ),
      );
      return;
    }

    const qrToken = new URLSearchParams(window.location.search).get("token");

    if (!qrToken) {
      setError(
        t(
          "Invalid or expired QR code. Please scan the room QR code again.",
          "کد QR نامعتبر یا منقضی شده است. لطفاً دوباره کد QR اتاق را اسکن کنید.",
        ),
      );
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setError(
        t(
          "The service is not configured. Please contact reception.",
          "سامانه پیکربندی نشده است. لطفاً با پذیرش تماس بگیرید.",
        ),
      );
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
            : t(
                "Your request could not be submitted. Please try again.",
                "ثبت درخواست شما انجام نشد. لطفاً دوباره تلاش کنید.",
              ),
        );
      }

      if (typeof data?.tracking_code !== "string") {
        throw new Error(
          t(
            "Your request was submitted, but no tracking code was returned. Please contact reception.",
            "درخواست شما ثبت شد، اما کد رهگیری دریافت نشد. لطفاً با پذیرش تماس بگیرید.",
          ),
        );
      }

      const newCode = data.tracking_code;

      const updatedCodes = uniqueCodes([...readSavedCodes(roomId), newCode]);

      setTrackingCodes(updatedCodes);
      setTrackingInput(newCode);
      setDescription("");
      setSuccess(
        typeof data.detail === "string"
          ? data.detail
          : t(
              "Your request has been submitted successfully.",
              "درخواست شما با موفقیت ثبت شد.",
            ),
      );

      try {
        saveCodes(roomId, updatedCodes);
      } catch {
        setTrackingError(
          t(
            "The request was submitted, but this browser could not save its tracking code. Please copy it.",
            "درخواست ثبت شد، اما مرورگر نتوانست کد رهگیری را ذخیره کند. لطفاً آن را کپی کنید.",
          ),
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
        }),
      );

      const validResults = results.filter(
        (item): item is TrackingResult => item !== null,
      );

      setTrackingResults(validResults);

      const validCodes = validResults.map((item) => item.tracking_code);
      setTrackingCodes(validCodes);

      try {
        saveCodes(roomId, validCodes);
      } catch {
        setTrackingError(
          t(
            "Your requests are displayed, but the browser could not update the saved tracking codes.",
            "درخواست‌های شما نمایش داده می‌شوند، اما مرورگر نتوانست کدهای رهگیری ذخیره‌شده را به‌روزرسانی کند.",
          ),
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              "Something went wrong. Please try again.",
              "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
            ),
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
      setTrackingError(
        t("Please enter your tracking code.", "لطفاً کد رهگیری را وارد کنید."),
      );
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setTrackingError(
        t(
          "The service is not configured. Please contact reception.",
          "سامانه پیکربندی نشده است. لطفاً با پذیرش تماس بگیرید.",
        ),
      );
      return;
    }

    setTrackingLoading(true);

    try {
      const result = await fetchTrackingResult(apiUrl, code);

      if (!result) {
        throw new Error(
          t("Could not find this request.", "درخواستی پیدا نشد."),
        );
      }

      const updatedCodes = uniqueCodes([
        ...trackingCodes,
        result.tracking_code,
      ]);

      setTrackingCodes(updatedCodes);
      setTrackingInput(result.tracking_code);

      setTrackingResults((previous) => {
        const withoutDuplicate = previous.filter(
          (item) => item.tracking_code !== result.tracking_code,
        );

        return [result, ...withoutDuplicate];
      });

      try {
        saveCodes(roomId, updatedCodes);
      } catch {
        setTrackingError(
          t(
            "The request was found, but this browser could not save the tracking code.",
            "درخواست پیدا شد، اما مرورگر نتوانست کد رهگیری را ذخیره کند.",
          ),
        );
      }
    } catch (err) {
      setTrackingError(
        err instanceof Error
          ? err.message
          : t(
              "Could not check the request. Please try again.",
              "بررسی درخواست امکان‌پذیر نبود. لطفاً دوباره تلاش کنید.",
            ),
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
        t(
          "This room QR code is not valid. Please scan the room QR code again.",
          "کد QR این اتاق معتبر نیست. لطفاً دوباره کد QR اتاق را اسکن کنید.",
        ),
      );
      return;
    }

    const qrToken = new URLSearchParams(window.location.search).get("token");

    if (!qrToken) {
      setReviewError(
        t(
          "Invalid or expired QR code. Please scan the room QR code again.",
          "کد QR نامعتبر یا منقضی شده است. لطفاً دوباره کد QR اتاق را اسکن کنید.",
        ),
      );
      return;
    }

    const trimmedComment = reviewComment.trim();

    if (trimmedComment.length > 2000) {
      setReviewError(
        t(
          "Your comment must be 2000 characters or fewer.",
          "نظر شما نباید بیشتر از ۲۰۰۰ نویسه باشد.",
        ),
      );
      return;
    }

    let apiUrl: string;

    try {
      apiUrl = getApiBaseUrl();
    } catch {
      setReviewError(
        t(
          "The service is not configured. Please contact reception.",
          "سامانه پیکربندی نشده است. لطفاً با پذیرش تماس بگیرید.",
        ),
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
            : t(
                "Your review could not be submitted. Please try again.",
                "ثبت بازخورد شما انجام نشد. لطفاً دوباره تلاش کنید.",
              ),
        );
      }

      setReviewSuccess(
        typeof data?.detail === "string"
          ? data.detail
          : t(
              "Thank you! Your review has been submitted.",
              "سپاسگزاریم! بازخورد شما با موفقیت ثبت شد.",
            ),
      );

      setReviewComment("");
      setReviewRating(5);
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : t(
              "Something went wrong. Please try again.",
              "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
            ),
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
        t(
          "Copy failed. Please select the tracking code and copy it manually.",
          "کپی کردن انجام نشد. لطفاً کد رهگیری را انتخاب و به‌صورت دستی کپی کنید.",
        ),
      );
    }
  }

  const validRoomId =
    Boolean(roomId) && /^\d+$/.test(roomId) && Number(roomId) > 0;

  return (
    <main dir={direction} className="min-h-screen bg-slate-50 px-4 py-8">
      {/* Language switch */}
      <div className="mx-auto mb-4 flex w-full max-w-5xl justify-end">
        <button
          type="button"
          onClick={toggleLanguage}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-4 w-4"
          >
            <circle cx="12" cy="12" r="10" />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"
            />
          </svg>

          {isFa ? "English" : "فارسی"}
        </button>
      </div>

      {/* Invalid room link */}
      {!validRoomId ? (
        <div className="mx-auto flex min-h-[65vh] w-full max-w-md items-center justify-center">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-xl font-bold text-slate-800">
              {t("Invalid room link", "لینک اتاق نامعتبر است")}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {t(
                "Please scan the room QR code again or contact reception.",
                "لطفاً دوباره کد QR اتاق را اسکن کنید یا با پذیرش تماس بگیرید.",
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* Access checking */}
          {accessStatus === "checking" && (
            <section
              role="status"
              className="lg:col-span-2 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center text-sm text-blue-800"
            >
              {t("Verifying room QR code...", "در حال بررسی کد QR اتاق...")}
            </section>
          )}

          {/* Access error */}
          {accessStatus !== "valid" && accessStatus !== "checking" && (
            <section
              role="alert"
              className={`lg:col-span-2 rounded-2xl border p-5 text-center text-sm ${
                accessStatus === "inactive"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              <h1 className="font-bold">
                {accessStatus === "inactive"
                  ? t("Room Unavailable", "اتاق در دسترس نیست")
                  : accessStatus === "invalid"
                    ? t("Invalid QR Code", "کد QR نامعتبر است")
                    : t(
                        "Service Temporarily Unavailable",
                        "سرویس موقتاً در دسترس نیست",
                      )}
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
                  {t("Guest Service Request", "درخواست خدمات مهمان")}
                </h1>

                <p className="mt-2 text-sm text-slate-600">
                  {t("Room", "اتاق")} {number(Number(roomNumber ?? roomId))}
                </p>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {t(
                    "Tell us what you need, and our hotel team will receive your request.",
                    "نیاز خود را برای ما بنویسید تا درخواست شما به تیم هتل ارسال شود.",
                  )}
                </p>
              </header>

              {success && (
                <div
                  role="status"
                  className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
                >
                  <p className="font-semibold">
                    {t("Request submitted", "درخواست ثبت شد")}
                  </p>
                  <p className="mt-1">{success}</p>
                  <p className="mt-3">
                    {t("Your tracking code:", "کد رهگیری شما:")}{" "}
                    <span dir="ltr" className="break-all font-mono font-bold">
                      {trackingInput}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(trackingInput)}
                    className="mt-3 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                  >
                    {copiedCode === trackingInput
                      ? t("Copied", "کپی شد")
                      : t("Copy tracking code", "کپی کد رهگیری")}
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
                    {t("Request category", "دسته‌بندی درخواست")}
                  </label>

                  <select
                    id="requestType"
                    value={requestType}
                    onChange={(event) => setRequestType(event.target.value)}
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  >
                    {requestTypes.map((type) => (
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
                    {t("How can we help?", "چطور می‌توانیم کمک کنیم؟")}
                  </label>

                  <textarea
                    id="description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder={t(
                      "For example: Could you please bring two extra towels?",
                      "مثلاً: لطفاً دو حوله اضافه برای اتاق ارسال کنید.",
                    )}
                    rows={5}
                    maxLength={2000}
                    required
                    disabled={loading}
                    className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  />

                  <p className="mt-1 text-right text-xs text-slate-500">
                    {number(description.length)}/{number(2000)}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? t("Submitting...", "در حال ثبت...")
                    : t("Submit request", "ثبت درخواست")}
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
                  {t(
                    "Share Your Experience",
                    "تجربه خود را با ما به اشتراک بگذارید",
                  )}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {t(
                    "We value your feedback. Tell us how your stay has been.",
                    "نظر شما برای ما ارزشمند است. تجربه اقامت خود را با ما در میان بگذارید.",
                  )}
                </p>
              </header>

              {reviewSuccess && (
                <div
                  role="status"
                  className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
                >
                  <p className="font-semibold">
                    {t(
                      "Thank you for your feedback!",
                      "از ثبت بازخورد شما سپاسگزاریم!",
                    )}
                  </p>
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
                    {t(
                      "How would you rate your stay?",
                      "به اقامت خود چه امتیازی می‌دهید؟",
                    )}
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
                    {reviewRatings.map((rating) => (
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
                    {t("Your comments (optional)", "نظر شما (اختیاری)")}
                  </label>

                  <textarea
                    id="reviewComment"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    placeholder={t(
                      "What did you like? What could we improve?",
                      "چه چیزی را دوست داشتید؟ چه مواردی را می‌توانیم بهتر کنیم؟",
                    )}
                    rows={4}
                    maxLength={2000}
                    disabled={reviewLoading}
                    className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-800 outline-none placeholder:text-slate-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:bg-slate-100"
                  />

                  <p className="mt-1 text-right text-xs text-slate-500">
                    {number(reviewComment.length)}/{number(2000)}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={reviewLoading}
                  className="w-full rounded-xl bg-amber-500 px-5 py-3.5 font-semibold text-white transition hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {reviewLoading
                    ? t("Submitting review...", "در حال ثبت بازخورد...")
                    : t("Submit review", "ثبت بازخورد")}
                </button>
              </form>

              <p className="mt-4 text-xs leading-5 text-slate-500">
                {t(
                  "Reviews can be submitted once during an active stay. If you have already submitted a review for this stay, you cannot submit another.",
                  "در طول هر اقامت فعال فقط یک بار می‌توانید بازخورد ثبت کنید. اگر قبلاً برای این اقامت نظر ثبت کرده‌اید، امکان ثبت نظر مجدد وجود ندارد.",
                )}
              </p>
            </section>
          )}

          {/* Request tracking */}
          <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold text-slate-900">
              {t("Track your requests", "پیگیری درخواست‌ها")}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t(
                "Your saved requests for the current active stay will appear below. You can also enter a tracking code manually.",
                "درخواست‌های ذخیره‌شده شما برای اقامت فعلی در ادامه نمایش داده می‌شوند. همچنین می‌توانید کد رهگیری را به‌صورت دستی وارد کنید.",
              )}
            </p>

            <form onSubmit={handleTrackRequest} className="mt-5 space-y-3">
              <label
                htmlFor="trackingCode"
                className="block text-sm font-medium text-slate-700"
              >
                {t("Tracking code", "کد رهگیری")}
              </label>

              <input
                id="trackingCode"
                value={trackingInput}
                onChange={(event) => setTrackingInput(event.target.value)}
                placeholder={t(
                  "Enter your tracking code",
                  "کد رهگیری خود را وارد کنید",
                )}
                maxLength={200}
                autoComplete="off"
                dir="ltr"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="submit"
                disabled={trackingLoading}
                className="w-full rounded-xl border border-blue-600 px-5 py-3 font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-60"
              >
                {trackingLoading
                  ? t("Checking...", "در حال بررسی...")
                  : t("Check status", "بررسی وضعیت")}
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
                {t("Loading your requests...", "در حال بارگذاری درخواست‌ها...")}
              </p>
            )}

            {!trackingLoading && trackingResults.length === 0 && (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                {t(
                  "No trackable requests found for this stay yet.",
                  "هنوز درخواست قابل پیگیری برای این اقامت ثبت نشده است.",
                )}
              </p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {trackingResults.map((result) => (
                <article
                  key={result.tracking_code}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <p className="text-xs text-slate-500">
                    {t("Tracking code", "کد رهگیری")}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 break-all font-mono text-sm font-semibold text-slate-900"
                  >
                    {result.tracking_code}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(result.tracking_code)}
                    className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedCode === result.tracking_code
                      ? t("Copied", "کپی شد")
                      : t("Copy code", "کپی کد")}
                  </button>

                  <p className="mt-4 text-xs text-slate-500">
                    {t("Request category", "دسته‌بندی درخواست")}
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {result.request_type_display}
                  </p>

                  <p className="mt-4 text-xs text-slate-500">
                    {t("Your request", "درخواست شما")}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                    {result.description}
                  </p>

                  <p className="mt-4 text-xs text-slate-500">
                    {t("Current status", "وضعیت فعلی")}
                  </p>
                  <span
                    className={`mt-2 inline-flex rounded-full border px-3 py-1.5 text-sm font-semibold ${getStatusStyle(
                      result.status_display,
                    )}`}
                  >
                    {result.status_display}
                  </span>

                  <p className="mt-4 text-xs text-slate-500">
                    {t("Submitted", "تاریخ ثبت")}
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {formatDateTime(result.created_at)}
                  </p>

                  {result.completed_at && (
                    <>
                      <p className="mt-4 text-xs text-slate-500">
                        {t("Completed", "تاریخ تکمیل")}
                      </p>
                      <p className="mt-1 text-sm text-slate-800">
                        {formatDateTime(result.completed_at)}
                      </p>
                    </>
                  )}
                </article>
              ))}
            </div>
          </section>

          {/* Footer */}
          <p className="lg:col-span-2 text-center text-xs leading-5 text-slate-500">
            {t(
              "This service is available during an active hotel stay. If you need immediate assistance, please contact reception.",
              "این خدمات در طول اقامت فعال شما در دسترس هستند. در صورت نیاز به کمک فوری، لطفاً با پذیرش تماس بگیرید.",
            )}
          </p>
        </div>
      )}
    </main>
  );
}
