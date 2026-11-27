"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";

interface Review {
  id: number;
  guest_name: string;
  rating: number;
  comment: string;
  staff_reply: string;
  replied_at: string | null;
  created_at: string;
  resolved_issues: string[];
}

interface Room {
  id: number;
  number: string;
  floor: number;
  room_type: string;
  capacity: number;
  price_per_night: string;
  description: string;
  status: string;
  is_active: boolean;
  reviews: Review[];
}

export default function RoomDetailsPage() {
  const params = useParams();
  const roomId = params.id;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [qrError, setQrError] = useState("");
  const [qrPrintMessage, setQrPrintMessage] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);

  useEffect(() => {
    function handlePrintMessage(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.data !== "qr-print-dialog-closed"
      ) {
        return;
      }

      setQrPrintMessage("Print dialog closed.");
    }

    window.addEventListener("message", handlePrintMessage);

    return () => {
      window.removeEventListener("message", handlePrintMessage);
    };
  }, []);

  // دریافت نقش کاربر از توکن ورود
  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) return;

    try {
      const decoded = jwtDecode<{ role?: string }>(token);
      setCurrentUserRole(decoded.role ?? "");
    } catch {
      setCurrentUserRole("");
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;

    let cancelled = false;

    async function loadRoom() {
      setLoading(true);
      setError("");
      setQrError("");
      setPageUrl("");

      try {
        const [roomData, reviewsData] = await Promise.all([
          apiFetch(`/rooms/${roomId}/`),
          apiFetch(`/reviews/?room=${roomId}`),
        ]);

        if (cancelled) return;

        const loadedRoom: Room = {
          ...roomData,
          reviews: reviewsData,
        };

        setRoom(loadedRoom);

        // دریافت QR فقط برای اتاق فعال
        if (loadedRoom.is_active) {
          try {
            const qrData = await apiFetch(`/rooms/${roomId}/qr-token/`);

            if (cancelled) return;

            const guestUrl = new URL(
              `/guest/room/${roomId}`,
              window.location.origin,
            );

            guestUrl.searchParams.set("token", qrData.qr_token);
            setPageUrl(guestUrl.toString());
          } catch (qrError) {
            if (!cancelled) {
              console.error("Failed to load room QR token:", qrError);
              setQrError("Failed to generate room QR code.");
            }
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load room details:", error);
          setError("Failed to load room details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRoom();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  async function handleSaveReply() {
    if (selectedReviewId === null || replyLoading) return;

    const trimmedReply = replyText.trim();

    if (!trimmedReply) return;

    setReplyLoading(true);

    try {
      await apiFetch(`/reviews/${selectedReviewId}/reply/`, {
        method: "POST",
        body: JSON.stringify({
          staff_reply: trimmedReply,
        }),
      });

      const reviewsData = await apiFetch(`/reviews/?room=${roomId}`);

      setRoom((previousRoom) =>
        previousRoom ? { ...previousRoom, reviews: reviewsData } : previousRoom,
      );

      setSelectedReviewId(null);
      setReplyText("");
    } catch (error) {
      console.error("Failed to save review reply:", error);
      alert(
        error instanceof Error ? error.message : "Failed to save review reply.",
      );
    } finally {
      setReplyLoading(false);
    }
  }

  // تغییر وضعیت فعال بودن اتاق از طریق API اختصاصی
  async function updateRoomActivationStatus(): Promise<boolean> {
    if (!room || actionLoading) return false;

    const action = room.is_active ? "deactivate" : "activate";

    setActionLoading(true);
    setActionError("");
    setQrError("");

    try {
      await apiFetch(`/rooms/${room.id}/${action}/`, {
        method: "POST",
      });

      const updatedRoom = await apiFetch(`/rooms/${room.id}/`);

      setRoom((previousRoom) => ({
        ...updatedRoom,
        reviews: previousRoom?.reviews ?? [],
      }));

      // QR قبلی پس از تغییر وضعیت نباید باقی بماند
      setPageUrl("");

      if (updatedRoom.is_active) {
        try {
          const qrData = await apiFetch(`/rooms/${room.id}/qr-token/`);

          const guestUrl = new URL(
            `/guest/room/${room.id}`,
            window.location.origin,
          );

          guestUrl.searchParams.set("token", qrData.qr_token);
          setPageUrl(guestUrl.toString());
        } catch (qrError) {
          console.error("Failed to load new room QR token:", qrError);
          setQrError("Room activated, but QR code could not be loaded.");
        }
      }

      return true;
    } catch (error) {
      console.error("Failed to change room activation status:", error);

      setActionError(
        error instanceof Error
          ? error.message
          : "Failed to update room activation status.",
      );

      return false;
    } finally {
      setActionLoading(false);
    }
  }

  // مدیریت کلیک روی دکمه فعال‌سازی یا غیرفعال‌سازی
  function handleRoomActivationChange() {
    if (!room || actionLoading) return;

    if (room.is_active) {
      setActionError("");
      setShowDeactivateModal(true);
      return;
    }

    void updateRoomActivationStatus();
  }

  // تأیید نهایی غیرفعال‌سازی اتاق
  async function confirmRoomDeactivation() {
    await updateRoomActivationStatus();
    setShowDeactivateModal(false);
  }

  function handlePrintQRCode() {
    if (!room || !pageUrl || !room.is_active) return;

    setQrError("");
    setQrPrintMessage("");

    const printWindow = window.open("", "_blank", "width=600,height=700");

    if (!printWindow) {
      setQrError("Please allow pop-ups to print the QR code.");
      return;
    }

    const qrSvg = document.querySelector(".qr-print-area svg")?.outerHTML;

    if (!qrSvg) {
      printWindow.close();
      setQrError("QR code could not be found.");
      return;
    }

    printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Room ${room.number} - Guest QR Code</title>
        <style>
          @page {
            size: A4;
            margin: 20mm;
          }

          body {
            margin: 0;
            padding: 40px 20px;
            font-family: Arial, sans-serif;
            text-align: center;
          }

          h2 {
            margin-bottom: 30px;
          }

          svg {
            width: 220px;
            height: 220px;
          }

          .room-number {
            margin-top: 24px;
            font-size: 20px;
            font-weight: bold;
          }

          .url {
            margin-top: 16px;
            font-size: 11px;
            overflow-wrap: anywhere;
          }
        </style>
      </head>
      <body>
        <h2>Guest QR Code</h2>
        ${qrSvg}
        <p class="room-number">Room ${room.number}</p>
        <p class="url">${pageUrl}</p>
      </body>
    </html>
  `);

    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();

      printWindow.print();

      printWindow.close();
      setQrPrintMessage("Print dialog closed.");
    };
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading room details...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="m-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        {error || "Room not found."}
      </div>
    );
  }

  return (
    <main className="room-details-page p-6 lg:p-8">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }

          .qr-print-area,
          .qr-print-area * {
            visibility: visible;
          }

          .qr-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            height: auto !important;
            min-height: 0 !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 15mm !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            break-after: avoid !important;
            page-break-after: avoid !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-5xl space-y-6">
        {/* Room details */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-gray-900">
              Room {room.number}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  room.is_active
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {room.is_active ? "Active" : "Inactive"}
              </span>

              <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">
                {room.status}
              </span>

              {currentUserRole === "MANAGER" && (
                <button
                  type="button"
                  onClick={handleRoomActivationChange}
                  disabled={actionLoading}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    room.is_active
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {actionLoading
                    ? "Processing..."
                    : room.is_active
                      ? "Deactivate Room"
                      : "Activate Room"}
                </button>
              )}
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {actionError}
            </div>
          )}

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-gray-500">Room Type</p>
              <p className="mt-1 font-semibold text-gray-900">
                {room.room_type}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Floor</p>
              <p className="mt-1 font-semibold text-gray-900">{room.floor}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Capacity</p>
              <p className="mt-1 font-semibold text-gray-900">
                {room.capacity}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Price per Night</p>
              <p className="mt-1 font-semibold text-gray-900">
                {Number(room.price_per_night).toLocaleString()}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-sm text-gray-500">Description</p>
              <p className="mt-1 whitespace-pre-wrap text-gray-900">
                {room.description || "No description available."}
              </p>
            </div>
          </div>
        </section>

        {/* QR Code */}
        <section className="qr-print-area rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">Guest QR Code</h2>

          {!room.is_active ? (
            <div
              role="status"
              className="mx-auto mt-5 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
            >
              This room is inactive. Its QR code is unavailable.
            </div>
          ) : qrError ? (
            <div
              role="alert"
              className="mx-auto mt-5 max-w-lg rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
            >
              {qrError}
            </div>
          ) : pageUrl ? (
            <div className="mt-5 flex flex-col items-center">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <QRCodeSVG value={pageUrl} size={220} level="H" includeMargin />
              </div>

              <p className="mt-4 font-semibold text-gray-900">
                Room {room.number}
              </p>

              <p className="mt-2 max-w-full break-all text-xs text-gray-500">
                {pageUrl}
              </p>
              {qrPrintMessage && (
                <p
                  role="status"
                  className="mt-3 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700"
                >
                  {qrPrintMessage}
                </p>
              )}

              <button
                type="button"
                onClick={handlePrintQRCode}
                className="no-print mt-5 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white transition hover:bg-blue-700"
              >
                Print QR Code
              </button>
            </div>
          ) : (
            <p className="mt-5 text-sm text-gray-500">Loading QR code...</p>
          )}
        </section>

        {/* Guest reviews */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">Guest Reviews</h2>

          {room.reviews.length === 0 ? (
            <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
              No reviews available for this room.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {room.reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-xl border border-gray-200 p-5"
                >
                  {/* Guest information */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-gray-900">
                      {review.guest_name}
                    </p>

                    <span className="text-sm font-semibold text-amber-600">
                      {"★".repeat(review.rating)}
                      {"☆".repeat(5 - review.rating)}
                    </span>
                  </div>

                  {/* Review comment */}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                    {review.comment}
                  </p>

                  {/* Resolved issues */}
                  {review.resolved_issues.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-gray-500">
                        Resolved Issues
                      </p>
                      <p className="mt-1 text-sm text-gray-700">
                        {review.resolved_issues.join(", ")}
                      </p>
                    </div>
                  )}

                  {/* Existing staff reply */}
                  {review.staff_reply && (
                    <div className="mt-4 rounded-lg bg-blue-50 p-4">
                      <p className="text-sm font-semibold text-blue-900">
                        Staff Reply
                      </p>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-800">
                        {review.staff_reply}
                      </p>

                      {review.replied_at && (
                        <p className="mt-2 text-xs text-blue-600">
                          {new Date(review.replied_at).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Reply / Edit Reply - Manager and Reception only */}
                  {(currentUserRole === "MANAGER" ||
                    currentUserRole === "RECEPTION") && (
                    <div className="mt-4">
                      {selectedReviewId !== review.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReviewId(review.id);
                            setReplyText(review.staff_reply || "");
                          }}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                          {review.staff_reply ? "Edit Reply" : "Reply"}
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <textarea
                            value={replyText}
                            onChange={(event) =>
                              setReplyText(event.target.value)
                            }
                            maxLength={2000}
                            rows={4}
                            placeholder="Write your reply to this review..."
                            className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />

                          <p className="text-right text-xs text-gray-500">
                            {replyText.length}/2000
                          </p>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReviewId(null);
                                setReplyText("");
                              }}
                              disabled={replyLoading}
                              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleSaveReply()}
                              disabled={replyLoading || !replyText.trim()}
                              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {replyLoading ? "Saving..." : "Save Reply"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Review date */}
                  <p className="mt-4 text-xs text-gray-400">
                    {new Date(review.created_at).toLocaleString()}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Deactivate Room Confirmation Modal */}
      {showDeactivateModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4"
          onClick={() => {
            if (!actionLoading) {
              setShowDeactivateModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-room-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
              <span className="text-2xl">⚠️</span>
            </div>

            <div className="mt-5 text-center">
              <h2
                id="deactivate-room-title"
                className="text-xl font-bold text-slate-900"
              >
                Deactivate Room?
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                Are you sure you want to deactivate Room {room.number}? Its
                current QR code will become invalid.
              </p>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Existing reservations, guest requests, and historical records
                will be preserved.
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowDeactivateModal(false)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void confirmRoomDeactivation()}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading ? "Deactivating..." : "Deactivate Room"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
