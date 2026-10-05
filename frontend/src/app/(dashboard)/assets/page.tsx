"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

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

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAssets() {
    try {
      setLoading(true);
      setError("");

      const data = await apiFetch("/assets/");

      setAssets(data.results ?? data);
    } catch (error) {
      console.error(error);
      setError("Failed to load assets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssets();
  }, []);

  return (
    <main className="p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Assets
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage hotel assets and equipment.
        </p>
      </div>

      {loading && (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      )}

      {error && (
        <p className="mt-6 text-sm text-red-600">
          {error}
        </p>
      )}

      {!loading && !error && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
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

              <tbody>
                {assets.map((asset) => (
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
                            ? "bg-yellow-100 text-yellow-700": asset.status === "DAMAGED"
                            ? "bg-red-100 text-red-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {asset.status}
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

          {assets.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No assets found.
            </div>
          )}
        </div>
      )}
    </main>
  );
}