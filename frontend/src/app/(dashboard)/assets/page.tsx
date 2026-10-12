"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

interface Asset {
  id: number;
  code: string;
  name: string;
  asset_type: string;
  room: number | null;
  room_number: string | null;
  location: string;
  status: string;
  purchase_date: string | null;
  purchase_price: number;
  description: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

function getAssetList(
  data: Asset[] | PaginatedResponse<Asset>
): Asset[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (
    data &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results;
  }

  return [];
}

export default function AssetsPage() {
  const { showGlobalError } = useGlobalError();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");

  const loadAssets = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/assets/");

      setAssets(
        getAssetList(data as Asset[] | PaginatedResponse<Asset>)
      );
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load assets."
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const statusOptions = useMemo(() => {
    return Array.from(
      new Set(
        assets
          .map((asset) => asset.status)
          .filter(Boolean)
      )
    ).sort();
  }, [assets]);

  const roomOptions = useMemo(() => {
    const rooms = Array.from(
      new Set(
        assets
          .map((asset) => asset.room_number)
          .filter(
            (room): room is string =>
              typeof room === "string" && Boolean(room)
          )
      )
    ).sort((a, b) =>
      String(a).localeCompare(String(b), undefined, {
        numeric: true,
      })
    );

    const hasGeneralHotel = assets.some(
      (asset) => !asset.room_number
    );

    return {
      rooms,
      hasGeneralHotel,
    };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesSearch =
        !normalizedSearch ||
        (asset.name || "").toLowerCase().includes(normalizedSearch)||
        (asset.code || "").toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        !statusFilter ||
        asset.status === statusFilter;

      const matchesRoom =
        !roomFilter ||
        (roomFilter === "GENERAL_HOTEL"
          ? !asset.room_number
          : asset.room_number === roomFilter);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesRoom
      );
    });
  }, [
    assets,
    search,
    statusFilter,
    roomFilter,
  ]);

  const hasFilters = Boolean(
    search.trim() ||
    statusFilter ||
    roomFilter
  );

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setRoomFilter("");
  }

  return (
    <main className="p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <p className="mb-1 text-sm text-slate-500">
            Hotel Operations
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            Assets
          </h1>

          <p className="mt-2 text-slate-500">
            Manage hotel assets and equipment.
          </p>
        </div>{/* Search & Filter */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">
                🔍 Search & Filter
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  Active
                </span>
              )}
            </div>

            <span className="text-sm text-slate-400">
              {showFilters ? "⌃" : "⌄"}
            </span>
          </button>

          {showFilters && (
            <div className="border-t border-slate-100 px-5 py-5">
              <div className="grid gap-4 md:grid-cols-3">
                {/* Search */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Search Asset
                  </label>

                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Asset name or code..."
                    aria-label="Search assets"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Status
                  </label>

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter assets by status"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">All Statuses</option>

                    {statusOptions.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Room */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Room
                  </label>

                  <select
                    value={roomFilter}
                    onChange={(event) => setRoomFilter(event.target.value)}
                    aria-label="Filter assets by room"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                  >
                    <option value="">All Rooms</option>

                    {roomOptions.hasGeneralHotel && (
                      <option value="GENERAL_HOTEL">
                        General Hotel
                      </option>
                    )}

                    {roomOptions.rooms.map((room) => (
                      <option key={room} value={room}>
                        Room {room}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Loading */}
        {loading && (
          <p className="mt-6 text-sm text-slate-500">
            Loading...
          </p>
        )}

        {/* No Assets */}
        {!loading && assets.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
            <div className="mb-3 text-4xl">🧰</div>

            <h2 className="text-lg font-semibold text-slate-800">
              No assets found
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              There are no assets registered in the system yet.
            </p>

            <button
              type="button"
              onClick={() => void loadAssets()}
              className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* No Filter Results */}
        {!loading &&
          assets.length > 0 &&
          filteredAssets.length === 0 && (
            <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
              <div className="mb-3 text-4xl">🔍</div>

              <h2 className="text-lg font-semibold text-slate-800">
                No assets match your filters
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Try changing or clearing the selected filters.
              </p>

              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Clear Filters
              </button>
            </div>
          )}

        {/* Results */}
        {!loading && filteredAssets.length > 0 && (
          <>
            <div className="mb-4 text-sm text-slate-500">
              Showing{" "}
              <span className="font-medium text-slate-700">
                {filteredAssets.length}
              </span>{" "}
              asset{filteredAssets.length !== 1 ? "s" : ""}
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Code
                      </th>

                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Name
                      </th>

                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Type
                      </th>

                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Room
                      </th>

                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Status
                      </th>

                      <th className="px-4 py-3 text-sm font-medium text-slate-600">
                        Location
                      </th>
                    </tr>
                  </thead>

                  <tbody>{filteredAssets.map((asset) => (
                      <tr
                        key={asset.id}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-4 py-4 text-sm font-medium text-slate-900">
                          {asset.code}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-900">
                          {asset.name}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {asset.asset_type}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {asset.room_number
                            ? `Room ${asset.room_number}`
                            : "General Hotel"}
                        </td>

                        <td className="px-4 py-4 text-sm">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              asset.status === "ACTIVE"
                                ? "bg-green-100 text-green-700"
                                : asset.status === "UNDER_MAINTENANCE"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : asset.status === "DAMAGED"
                                    ? "bg-red-100 text-red-700"
                                    : asset.status === "RETIRED"
                                      ? "bg-slate-200 text-slate-700"
                                      : asset.status === "LOST"
                                        ? "bg-purple-100 text-purple-700"
                                        : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {asset.status.replaceAll("_", " ")}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {asset.location || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}