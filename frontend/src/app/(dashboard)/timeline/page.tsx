"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface TimelineEvent {
  id: number;
  title: string;
  description: string;
  event_type: string;
  room_number: string | number | null;
  actor: number | null;
  actor_name: string | null;
  created_at: string;
}

interface TimelineResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: TimelineEvent[];
}

export default function TimelinePage() {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTimeline() {
      try {
        const data: TimelineResponse = await apiFetch("/timeline/");

        setEvents(data.results);
        setHasMore(Boolean(data.next));
      } catch (error) {
        console.error(error);
        setError("Failed to load timeline.");
      } finally {
        setLoading(false);
      }
    }

    loadTimeline();
  }, []);

  async function loadMore() {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);

      const data: TimelineResponse = await apiFetch(
        `/timeline/?page=${nextPage}`
      );

      setEvents((prev) => [...prev, ...data.results]);
      setHasMore(Boolean(data.next));
      setNextPage((prev) => prev + 1);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main className="p-6 lg:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <p className="text-sm text-slate-500 mb-1">
            Hotel Operations
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            Timeline
          </h1>

          <p className="text-slate-500 mt-2">
            Track recent activities and operational events across the hotel.
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">
            Loading timeline...
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-red-600">
            {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && events.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center">
            <div className="text-4xl mb-3">
              ◷
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              No activity yet
            </h2>

            <p className="text-sm text-slate-500 mt-2">
              Hotel activities will appear here as they happen.
            </p>
          </div>
        )}

        {/* Timeline */}
        {!loading && !error && events.length > 0 && (
          <>
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
              <div className="divide-y divide-slate-100">
                {events.map((event) => (
                  <div
                    key={event.id}
                    className="p-6 flex gap-4"
                  >
                    {/* Icon */}
                    <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                      ◷
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="font-semibold text-slate-800">
                          {event.title}
                        </h2><span className="text-xs text-slate-400">
                          {new Date(event.created_at).toLocaleString()}
                        </span>
                      </div>

                      <p className="text-sm text-slate-500 mt-2">
                        {event.description}
                      </p>

                      <div className="flex flex-wrap gap-2 mt-3">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs text-slate-600">
                          {event.event_type}
                        </span>

                        {event.room_number && (
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs text-slate-600">
                            Room {event.room_number}
                          </span>
                        )}

                        {event.actor_name && (
                          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-xs text-blue-600">
                            By {event.actor_name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* View More */}
            {hasMore && (
              <div className="flex justify-center mt-6">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {loadingMore ? "Loading..." : "View more"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}