
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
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
  reviews: Review[];
}

export default function RoomDetailsPage() {
  const params = useParams();
  const roomId = params.id;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pageUrl, setPageUrl] = useState("");

  useEffect(() => {
  async function loadQrToken() {
    try {
      const data = await apiFetch(`/rooms/${roomId}/qr-token/`);

      const guestUrl = new URL(
        `/guest/room/${roomId}`,
        window.location.origin
      );

      guestUrl.searchParams.set("token", data.qr_token);

      setPageUrl(guestUrl.toString());
    } catch (error) {
      console.error("Failed to load room QR token:", error);
      setError("Failed to generate room QR code.");
    }
  }

  if (roomId) {
    loadQrToken();
  }
}, [roomId]);

    useEffect(() => {
    async function loadRoom() {
      try {
        const [roomData, reviewsData] = await Promise.all([
          apiFetch(`/rooms/${roomId}/`),
          apiFetch(`/reviews/?room=${roomId}`),
        ]);

        setRoom({
          ...roomData,
          reviews: reviewsData,
        });
      } catch (error) {
        console.error(error);
        setError("Failed to load room details.");
      } finally {
        setLoading(false);
      }
    }

    if (roomId) {
      loadRoom();
    }
  }, [roomId]);

  if (loading) {
    return (
      <main className="p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">
            Loading room details...
          </div>
        </div>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-red-600">
            {error || "Room not found."}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="room-details-page p-6 lg:p-8">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 15mm;
          }

          body * {
            visibility: hidden !important;
          }

          .qr-print-area,
          .qr-print-area * {
            visibility: visible !important;
          }

          .qr-print-area {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 24px !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: white !important;
            color: black !important;
            text-align: center !important;
          }

          .qr-print-area .qr-print-hide {
            display: none !important;
          }

          .qr-print-area .qr-print-heading {
            display: block !important;
            color: black !important;
            font-size: 24pt !important;
            font-weight: 700 !important;
            margin-bottom: 8px !important;
          }

          .qr-print-area .qr-print-instructions {
            display: block !important;
            color: black !important;
            font-size: 12pt !important;
            margin: 8px 0 20px !important;
          }

          .qr-print-area .qr-code-frame {
            display: inline-block !important;
            padding: 12px !important;
            border: 1px solid #ddd !important;
            background: white !important;
          }

          .qr-print-area .qr-room-number {
            display: block !important;
            color: black !important;
            font-size: 20pt !important;
            font-weight: 700 !important;
            margin-top: 16px !important;
          }

          .qr-print-area .qr-page-url {
            display: none !important;
          }

          .qr-print-area svg {
            width: 220px !important;
            height: 220px !important;
          }
        }
      `}</style>

      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <p className="text-sm text-slate-500 mb-1">Room Details</p>
          <h1 className="text-3xl font-bold text-slate-800">
            Room {room.number}
          </h1>
          <p className="text-slate-500 mt-2">
            View room information, guest reviews, and resolved issues.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-slate-400">Room</p>
              <h2 className="text-3xl font-bold text-slate-800 mt-1">
                {room.number}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
              {room.status}
            </span>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 md:grid-cols-4 gap-5">
            <div>
              <p className="text-xs text-slate-400">Type</p>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {room.room_type}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Floor</p>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {room.floor}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Capacity</p>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {room.capacity} guests
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Price</p>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {Number(room.price_per_night).toLocaleString()} / night
              </p>
            </div>
          </div>

          {room.description && (
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-xs text-slate-400">Description</p>
              <p className="text-sm text-slate-600 mt-2 leading-6">
                {room.description}
              </p>
            </div>
          )}
        </div>

        <div className="qr-print-area bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-6">
          <h2 className="qr-print-heading hidden">
            Guest Request
          </h2>

          <p className="qr-print-instructions hidden">
            Scan this QR code with your phone camera to submit a request
            for this room.
          </p>

          <h2 className="qr-print-hide text-xl font-semibold text-slate-800">
            Guest Request QR Code
          </h2>

          <p className="qr-print-hide mt-2 text-sm text-slate-500">
            Guests can scan this QR code to submit a request for this room.
          </p>

          <div className="mt-5 flex flex-col items-center">
            <div className="qr-code-frame rounded-xl border border-slate-200 bg-white p-4">
              {pageUrl && (
                <QRCodeSVG
                  value={pageUrl}
                  size={220}
                  level="H"
                  includeMargin
                  title={`Guest request QR code for room ${room.number}`}
                />
              )}
            </div>

            <p className="qr-room-number mt-3 text-sm font-medium text-slate-700">
              Room {room.number}
            </p>

            <p className="qr-page-url qr-print-hide mt-1 max-w-full break-all text-center text-xs text-slate-500">
              {pageUrl}
            </p>

            <button
              type="button"
              onClick={() => window.print()}
              className="qr-print-hide mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Print QR Code
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-800">
              Guest Reviews
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Reviews and hotel responses for this room.
            </p>
          </div>

          {room.reviews.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              No reviews yet.
            </div>
          ) : (
            <div className="space-y-5">
              {room.reviews.map((review) => (
                <div
                  key={review.id}
                  className="border border-slate-100 rounded-2xl p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-slate-800">
                        {review.guest_name}
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        {Array.from({ length: 5 }).map((_, index) => (
                          <span
                            key={index}
                            className={
                              index < Number(review.rating)
                                ? "text-yellow-400"
                                : "text-slate-200"
                            }
                          >
                            ★
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-400">
                      {new Date(review.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  {review.comment && (
                    <p className="text-sm text-slate-600 mt-4 leading-6">
                      {review.comment}
                    </p>
                  )}

                  {review.staff_reply && (
                    <div className="mt-4 bg-slate-50 rounded-xl p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Hotel Response
                      </p>
                      <p className="text-sm text-slate-600 mt-2 leading-6">
                        {review.staff_reply}
                      </p>
                    </div>
                  )}

                  {review.resolved_issues.length > 0 && (
                    <div className="mt-4 bg-green-50 rounded-xl p-4">
                      <p className="text-xs font-medium text-green-700">
                        Resolved Issues
                      </p>
                      <ul className="mt-2 space-y-1">
                        {review.resolved_issues.map((issue, index) => (
                          <li
                            key={index}
                            className="text-sm text-green-700"
                          >
                            ✓ {issue}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}