"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Room {
  id: number;
  number: string;
  room_type: string;
  floor: number;
  capacity: number;
  status: string;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRooms() {
      try {
        const data = await apiFetch("/rooms/");

        setRooms(data.results ?? data);
      } catch (error) {
        console.error(error);
        setError("Failed to load rooms.");
      } finally {
        setLoading(false);
      }
    }

    loadRooms();
  }, []);

  const statusStyles: Record<string, string> = {
    AVAILABLE: "bg-green-100 text-green-700",
    OCCUPIED: "bg-blue-100 text-blue-700",
    CLEANING: "bg-yellow-100 text-yellow-700",
    MAINTENANCE: "bg-red-100 text-red-700",
  };

  const statusLabels: Record<string, string> = {
    AVAILABLE: "Available",
    OCCUPIED: "Occupied",
    CLEANING: "Cleaning",
    MAINTENANCE: "Maintenance",
  };

  return (
    <main className="p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <p className="text-sm text-slate-500 mb-1">
            Hotel Operations
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            Rooms
          </h1>

          <p className="text-slate-500 mt-2">
            Manage hotel rooms and monitor their current status.
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">
            Loading rooms...
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-red-600">
            {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && rooms.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center">
            <div className="text-4xl mb-3">
              🛏
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              No rooms found
            </h2>

            <p className="text-sm text-slate-500 mt-2">
              There are no rooms registered in the system yet.
            </p>
          </div>
        )}

        {/* Rooms */}
        {!loading && !error && rooms.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6"
              >
                <div className="flex items-start justify-between gap-4">

                  <div>
                    <p className="text-sm text-slate-400">
                      Room
                    </p>

                    <h2 className="text-2xl font-bold text-slate-800 mt-1">
                      {room.number}
                    </h2>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      statusStyles[room.status] ||
                      "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {statusLabels[room.status] || room.status}
                  </span>

                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4">

                  <div>
                    <p className="text-xs text-slate-400">
                      Type
                    </p>

                    <p className="text-sm font-medium text-slate-700 mt-1">
                      {room.room_type}
                    </p>
                  </div><div>
                    <p className="text-xs text-slate-400">
                      Floor
                    </p>

                    <p className="text-sm font-medium text-slate-700 mt-1">
                      {room.floor}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Capacity
                    </p>

                    <p className="text-sm font-medium text-slate-700 mt-1">
                      {room.capacity}
                    </p>
                  </div>

                </div>

                {/* View Details */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <a
                    href={`/rooms/${room.id}`}
                    className="block w-full text-center px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition"
                  >
                    View Details
                  </a>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </main>
  );
}