"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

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
  const { showGlobalError } = useGlobalError();

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadTimeline = useCallback(async () => {
    try {
      const data: TimelineResponse = await apiFetch("/timeline/");

      setEvents(data.results);
      setHasMore(Boolean(data.next));
      setNextPage(2);
    } catch (error) {
      showGlobalError(
        error instanceof Error
          ? error.message
          : "Failed to load timeline."
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadTimeline();
  }, [loadTimeline]);

  const loadMore = async () => {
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
      showGlobalError(
        error instanceof Error
          ? error.message
          : "Failed to load more timeline events."
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <main className="p-6 lg:p-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-8">
          <p className="mb-1 text-sm text-slate-500">
            Hotel Operations
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            Timeline
          </h1>

          <p className="mt-2 text-slate-500">
            Track recent activities and operational events across the hotel.
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-slate-500">
            Loading timeline...
          </div>
        )}

        {/* Empty */}
        {!loading && events.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
            <div className="mb-3 text-4xl">
              ◷
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              No activity yet
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Hotel activities will appear here as they happen.
            </p>
          </div>
        )}

        {/* Timeline */}
        {!loading && events.length > 0 && (
          <>
            <div className="rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="divide-y divide-slate-100">
                {events.map((event) => (
                  <div
                    key={event.id}
                    className="flex gap-4 p-6"
                  >
                    {/* Icon */}
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      ◷
                    </div>

                    {/* Content */}<div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="font-semibold text-slate-800">
                          {event.title}
                        </h2>

                        <span className="text-xs text-slate-400">
                          {new Date(event.created_at).toLocaleString()}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-slate-500">
                        {event.description}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                          {event.event_type}
                        </span>

                        {event.room_number && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                            Room {event.room_number}
                          </span>
                        )}

                        {event.actor_name && (
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-600">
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
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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