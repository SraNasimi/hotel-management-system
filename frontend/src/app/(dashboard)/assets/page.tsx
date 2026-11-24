"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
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
  can_delete: boolean;
  purchase_date: string | null;
  purchase_price: number;
  description: string;
  maintenance_skill: number | null;
}
type AssetTab = "ACTIVE" | "HISTORY";

interface Room {
  id: number;
  number: string;
}

interface MaintenanceSkill {
  id: number;
  name: string;
  description?: string;
}

interface AssetHistory {
  id: number;
  asset: number;
  asset_code: string;
  action: string;
  from_room: number | null;
  to_room: number | null;
  description: string;
  performed_by: number | null;
  created_at: string;
}

interface AssetForm {
  code: string;
  name: string;
  asset_type: string;
  room: string;
  location: string;
  status: string;
  purchase_date: string;
  purchase_price: string;
  description: string;
  maintenance_skill: string;
}

interface TokenPayload {
  role?: string;
}

interface ConfirmAction {
  type: "delete" | "status";
  asset: Asset;
  newStatus?: string;
}

const ASSET_TYPES = [
  ["AIR_CONDITIONER", "Air Conditioner"],
  ["TV", "TV"],
  ["REFRIGERATOR", "Refrigerator"],
  ["HAIR_DRYER", "Hair Dryer"],
  ["SAFE", "Safe"],
  ["ELECTRIC_KETTLE", "Electric Kettle"],
  ["IRON", "Iron"],
  ["TELEPHONE", "Telephone"],
  ["MIRROR", "Mirror"],
  ["BED", "Bed"],
  ["VACUUM_CLEANER", "Vacuum Cleaner"],
  ["WASHING_MACHINE", "Washing Machine"],
  ["DRYER", "Dryer"],
  ["OTHER", "Other"],
];

const ASSET_STATUSES = [
  ["ACTIVE", "Active"],
  ["UNDER_MAINTENANCE", "Under Maintenance"],
  ["DAMAGED", "Damaged"],
  ["RETIRED", "Retired"],
  ["LOST", "Lost"],
];

const EMPTY_FORM: AssetForm = {
  code: "",
  name: "",
  asset_type: "OTHER",
  room: "",
  location: "",
  status: "ACTIVE",
  purchase_date: "",
  purchase_price: "0",
  description: "",
  maintenance_skill: "",
};

function getList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (
    data &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results as T[];
  }

  return [];
}

function formatLabel(value: string | null | undefined) {
  if (!value) return "-";

  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString();
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function formatMoney(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) return "0";

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount);
}

function getStatusClass(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-green-100 text-green-700";
    case "UNDER_MAINTENANCE":
      return "bg-yellow-100 text-yellow-800";
    case "DAMAGED":
      return "bg-red-100 text-red-700";
    case "RETIRED":
      return "bg-slate-200 text-slate-700";
    case "LOST":
      return "bg-purple-100 text-purple-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function getInitialForm(asset?: Asset): AssetForm {
  if (!asset) {
    return { ...EMPTY_FORM };
  }

  return {
    code: asset.code ?? "",
    name: asset.name ?? "",
    asset_type: asset.asset_type ?? "OTHER",
    room: asset.room == null ? "" : String(asset.room),
    location: asset.location ?? "",
    status: asset.status ?? "ACTIVE",
    purchase_date: asset.purchase_date?.slice(0, 10) ?? "",
    purchase_price: String(asset.purchase_price ?? 0),
    description: asset.description ?? "",
    maintenance_skill:
      asset.maintenance_skill == null ? "" : String(asset.maintenance_skill),
  };
}

export default function AssetsPage() {
  const { showGlobalError } = useGlobalError();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [maintenanceSkills, setMaintenanceSkills] = useState<
    MaintenanceSkill[]
  >([]);
  const [history, setHistory] = useState<AssetHistory[]>([]);

  const [loading, setLoading] = useState(true);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [skillsLoading, setSkillsLoading] = useState(false);

  const [role, setRole] = useState("");
  const canManage = role === "MANAGER";

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [activeTab, setActiveTab] = useState<AssetTab>("ACTIVE");
  const [currentPage, setCurrentPage] = useState(1);

  const PAGE_SIZE = 10;

  const [modal, setModal] = useState<"form" | "details" | "transfer" | null>(
    null,
  );

  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );

  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [form, setForm] = useState<AssetForm>({ ...EMPTY_FORM });

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!successMessage) return;

    const timeout = window.setTimeout(() => {
      setSuccessMessage("");
    }, 4000);

    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  const loadAssets = useCallback(async () => {
    try {
      setLoading(true);

      const data: unknown = await apiFetch("/assets/");
      setAssets(getList<Asset>(data));
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load assets.",
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  const loadRooms = useCallback(async () => {
    try {
      setRoomsLoading(true);

      const data: unknown = await apiFetch("/rooms/");
      setRooms(getList<Room>(data));
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load rooms.",
      );
    } finally {
      setRoomsLoading(false);
    }
  }, [showGlobalError]);

  const loadMaintenanceSkills = useCallback(async () => {
    try {
      setSkillsLoading(true);

      const data: unknown = await apiFetch("/users/maintenance-skills/");
      setMaintenanceSkills(getList<MaintenanceSkill>(data));
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load maintenance skills.",
      );
    } finally {
      setSkillsLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (token) {
      try {
        const payload = jwtDecode<TokenPayload>(token);
        setRole(payload.role ?? "");
      } catch {
        setRole("");
      }
    }

    void loadAssets();
    void loadRooms();
    void loadMaintenanceSkills();
  }, [loadAssets, loadRooms, loadMaintenanceSkills]);

  const statusOptions = ASSET_STATUSES;

  const roomOptions = useMemo(() => {
    const roomsFromAssets = Array.from(
      new Set(
        assets
          .map((asset) => asset.room_number)
          .filter(
            (room): room is string => typeof room === "string" && Boolean(room),
          ),
      ),
    ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    return {
      rooms: roomsFromAssets,
      hasGeneralHotel: assets.some((asset) => !asset.room_number),
    };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesTab =
        activeTab === "ACTIVE"
          ? ["ACTIVE", "UNDER_MAINTENANCE", "DAMAGED"].includes(asset.status)
          : ["RETIRED", "LOST"].includes(asset.status);

      const assetTypeLabel =
        ASSET_TYPES.find(([value]) => value === asset.asset_type)?.[1] ??
        asset.asset_type;

      const matchesSearch =
        !normalizedSearch ||
        (asset.name ?? "").toLowerCase().includes(normalizedSearch) ||
        (asset.code ?? "").toLowerCase().includes(normalizedSearch) ||
        (asset.asset_type ?? "").toLowerCase().includes(normalizedSearch) ||
        (assetTypeLabel ?? "").toLowerCase().includes(normalizedSearch);

      const matchesStatus = !statusFilter || asset.status === statusFilter;

      const matchesRoom =
        !roomFilter ||
        (roomFilter === "GENERAL_HOTEL"
          ? asset.room_number == null
          : asset.room_number === roomFilter);

      return matchesTab && matchesSearch && matchesStatus && matchesRoom;
    });
  }, [assets, activeTab, search, statusFilter, roomFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));

  const paginatedAssets = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredAssets.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredAssets, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, statusFilter, roomFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);
  const hasFilters = Boolean(search.trim() || statusFilter || roomFilter);

  const selectedHistory = useMemo(() => {
    if (!selectedAsset) return [];
    return history.filter((item) => item.asset === selectedAsset.id);
  }, [history, selectedAsset]);

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setRoomFilter("");
  }

  function openCreate() {
    setSelectedAsset(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
    setModal("form");
  }

  function openEdit(asset: Asset) {
    setSelectedAsset(asset);
    setForm(getInitialForm(asset));
    setFormError("");
    setModal("form");
  }

  function openDetails(asset: Asset) {
    setSelectedAsset(asset);
    setHistory([]);
    setHistoryLoaded(false);
    setModal("details");
    void loadAssetHistory(asset.id);
  }

  function openTransfer(asset: Asset) {
    setSelectedAsset(asset);
    setForm(getInitialForm(asset));
    setFormError("");
    setModal("transfer");
  }

  async function loadAssetHistory(assetId: number) {
    try {
      setLoadingHistory(true);

      const data: unknown = await apiFetch("/asset-history/");
      const allHistory = getList<AssetHistory>(data);

      setHistory(allHistory.filter((item) => item.asset === assetId));
      setHistoryLoaded(true);
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to load asset history.",
      );
    } finally {
      setLoadingHistory(false);
    }
  }

  function updateForm<K extends keyof AssetForm>(key: K, value: AssetForm[K]) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function getMaintenanceSkillName(skillId: number | null | undefined) {
    if (skillId == null) return "Not assigned";

    const skill = maintenanceSkills.find((item) => item.id === skillId);

    return skill?.name ?? `Skill #${skillId}`;
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManage || saving) return;

    setFormError("");
    setSuccessMessage("");

    if (!form.code.trim() || !form.name.trim()) {
      setFormError("Asset code and name are required.");
      return;
    }

    if (!form.asset_type || !form.status) {
      setFormError("Asset type and status are required.");
      return;
    }
    const price = Number(form.purchase_price);

    if (!Number.isFinite(price) || !Number.isInteger(price) || price < 0) {
      setFormError("Purchase price must be a non-negative whole number.");
      return;
    }

    const isEditing = Boolean(selectedAsset);

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      asset_type: form.asset_type,
      room: form.room ? Number(form.room) : null,
      location: form.location.trim(),
      status: form.status,
      purchase_date: form.purchase_date || null,
      purchase_price: price,
      description: form.description.trim(),
      maintenance_skill: form.maintenance_skill
        ? Number(form.maintenance_skill)
        : null,
    };

    try {
      setSaving(true);

      if (selectedAsset) {
        await apiFetch(`/assets/${selectedAsset.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/assets/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setModal(null);
      setSelectedAsset(null);
      await loadAssets();

      setSuccessMessage(
        isEditing
          ? "Asset updated successfully."
          : "Asset created successfully.",
      );
    } catch (error) {
      setFormError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to save asset.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManage || !selectedAsset || saving) return;

    setFormError("");
    setSuccessMessage("");

    try {
      setSaving(true);

      await apiFetch(`/assets/${selectedAsset.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          room: form.room ? Number(form.room) : null,
          location: form.location.trim(),
        }),
      });

      setModal(null);
      setSelectedAsset(null);
      await loadAssets();

      setSuccessMessage("Asset transferred successfully.");
    } catch (error) {
      setFormError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to transfer asset.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(asset: Asset, status: string) {
    if (!canManage || asset.status === status) return;

    setConfirmAction({
      type: "status",
      asset,
      newStatus: status,
    });
  }

  async function handleDelete(asset: Asset) {
    if (!canManage || asset.status !== "RETIRED" || deleting) return;

    setSelectedAsset(asset);
    setConfirmAction({
      type: "delete",
      asset,
    });
  }

  async function handleConfirmAction() {
    if (!confirmAction || deleting) return;

    const { type, asset, newStatus } = confirmAction;

    try {
      setDeleting(true);
      setSuccessMessage("");

      if (type === "delete") {
        await apiFetch(`/assets/${asset.id}/`, {
          method: "DELETE",
        });

        if (selectedAsset?.id === asset.id) {
          setModal(null);
          setSelectedAsset(null);
        }
      } else if (type === "status" && newStatus) {
        await apiFetch(`/assets/${asset.id}/`, {
          method: "PATCH",
          body: JSON.stringify({ status: newStatus }),
        });
      }

      setConfirmAction(null);
      await loadAssets();

      if (type === "delete") {
        setSuccessMessage("Asset deleted successfully.");
      } else {
        setSuccessMessage("Asset status updated successfully.");
      }
    } catch (error) {
      showGlobalError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "The operation failed.",
      );
    } finally {
      setDeleting(false);
    }
  }

  function getRoomName(roomId: number | null) {
    if (roomId == null) return "General Hotel";

    const room = rooms.find((item) => item.id === roomId);

    return room ? `Room ${room.number}` : `Room #${roomId}`;
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-600";

  const secondaryButtonClass =
    "rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <main className="p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            <span className="font-semibold">✓</span>
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss message"
              className="ml-auto text-green-700 hover:text-green-900"
            >
              ×
            </button>
          </div>
        )}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-1 text-sm text-slate-500">Hotel Operations</p>

            <h1 className="text-3xl font-bold text-slate-800">Assets</h1>

            <p className="mt-2 text-slate-500">
              Manage hotel assets, equipment, locations and status.
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700"
            >
              + Add Asset
            </button>
          )}
        </div>

        {/* Active / History Tabs */}
        <div className="mb-5 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setActiveTab("ACTIVE");
              setStatusFilter("");
            }}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "ACTIVE"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Active (
            {
              assets.filter((asset) =>
                ["ACTIVE", "UNDER_MAINTENANCE", "DAMAGED"].includes(
                  asset.status,
                ),
              ).length
            }
            )
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("HISTORY");
              setStatusFilter("");
            }}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
              activeTab === "HISTORY"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            History (
            {
              assets.filter((asset) =>
                ["RETIRED", "LOST"].includes(asset.status),
              ).length
            }
            )
          </button>
        </div>

        {/* Search & Filter */}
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
                <div>
                  <label className={labelClass}>Search Asset</label>
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Asset name, code or type..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Status</label>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">All Statuses</option>

                    {statusOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Room</label>
                  <select
                    value={roomFilter}
                    onChange={(event) => setRoomFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">All Rooms</option>

                    {roomOptions.hasGeneralHotel && (
                      <option value="GENERAL_HOTEL">General Hotel</option>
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
                    type="button"
                    onClick={clearFilters}
                    className={secondaryButtonClass}
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {loading && (
          <p className="mt-6 text-sm text-slate-500">Loading assets...</p>
        )}

        {!loading && assets.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
            <div className="mb-3 text-4xl">🧰</div>

            <h2 className="text-lg font-semibold text-slate-800">
              No assets found
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              There are no assets registered in the system yet.
            </p>

            {canManage && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Add First Asset
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadAssets()}
              className="ml-2 mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && assets.length > 0 && filteredAssets.length === 0 && (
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
              className={`mt-4 ${secondaryButtonClass}`}
            >
              Clear Filters
            </button>
          </div>
        )}

        {!loading && filteredAssets.length > 0 && (
          <>
            <div className="mb-4 text-sm text-slate-500">
              Total{" "}
              <span className="font-semibold text-slate-700">
                {filteredAssets.length}
              </span>{" "}
              matching assets
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      {[
                        "Code",
                        "Name",
                        "Type",
                        "Room",
                        "Status",
                        "Location",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-4 py-3 text-sm font-medium text-slate-600"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {paginatedAssets.map((asset) => (
                      <tr
                        key={asset.id}
                        className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-4 text-sm font-medium text-slate-900">
                          {asset.code}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-900">
                          {asset.name}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {formatLabel(asset.asset_type)}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {asset.room_number
                            ? `Room ${asset.room_number}`
                            : "General Hotel"}
                        </td>

                        <td className="px-4 py-4 text-sm">
                          <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(asset.status)}`}
                          >
                            {formatLabel(asset.status)}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {asset.location || "-"}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => openDetails(asset)}
                              className={secondaryButtonClass}
                            >
                              Details
                            </button>

                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(asset)}
                                  className={secondaryButtonClass}
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openTransfer(asset)}
                                  className={secondaryButtonClass}
                                >
                                  Transfer
                                </button>

                                {asset.can_delete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(asset)}
                                    disabled={deleting}
                                    title="Delete retired asset"
                                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    Delete
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                          {canManage && (
                            <div className="mt-2">
                              <label
                                htmlFor={`status-${asset.id}`}
                                className="sr-only"
                              >
                                Change status for {asset.name}
                              </label>

                              <select
                                id={`status-${asset.id}`}
                                value={asset.status}
                                onChange={(event) =>
                                  void handleStatusChange(
                                    asset,
                                    event.target.value,
                                  )
                                }
                                className="max-w-48 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-slate-400"
                              >
                                {ASSET_STATUSES.map(([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {totalPages > 1 && (
              <div className="flex flex-col gap-3 rounded-b-2xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredAssets.length)} of{" "}
                  {filteredAssets.length} assets
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    disabled={currentPage === 1}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  {Array.from(
                    { length: totalPages },
                    (_, index) => index + 1,
                  ).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={currentPage === page ? "page" : undefined}
                      className={`h-9 min-w-9 rounded-lg px-3 text-sm ${
                        currentPage === page
                          ? "bg-blue-600 text-white"
                          : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) => Math.min(totalPages, page + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModal(null);
              setFormError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-modal-title"
            className="flex max-h-[calc(100vh-2rem)] min-h-0 w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div>
                <h2
                  id="asset-modal-title"
                  className="text-xl font-bold text-slate-800"
                >
                  {modal === "details"
                    ? "Asset Details"
                    : modal === "transfer"
                      ? "Transfer Asset"
                      : selectedAsset
                        ? "Edit Asset"
                        : "Add Asset"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {modal === "details"
                    ? "Asset information and activity history."
                    : modal === "transfer"
                      ? "Update the asset's room and physical location."
                      : "Enter the asset information below."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  setFormError("");
                }}
                disabled={saving}
                aria-label="Close dialog"
                className="rounded-lg px-3 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {/* Asset Details */}
            {modal === "details" && selectedAsset && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-slate-500">
                        {selectedAsset.code}
                      </p>
                      <h3 className="text-lg font-semibold text-slate-900">
                        {selectedAsset.name}
                      </h3>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClass(selectedAsset.status)}`}
                    >
                      {formatLabel(selectedAsset.status)}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ["Asset Code", selectedAsset.code],
                      ["Asset Name", selectedAsset.name],
                      ["Type", formatLabel(selectedAsset.asset_type)],
                      ["Room", getRoomName(selectedAsset.room)],
                      ["Location", selectedAsset.location || "-"],
                      [
                        "Maintenance Skill",
                        getMaintenanceSkillName(
                          selectedAsset.maintenance_skill,
                        ),
                      ],
                      [
                        "Purchase Date",
                        formatDate(selectedAsset.purchase_date),
                      ],
                      [
                        "Purchase Price",
                        formatMoney(selectedAsset.purchase_price),
                      ],
                      ["Status", formatLabel(selectedAsset.status)],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                      >
                        <p className="text-xs font-medium text-slate-500">
                          {label}
                        </p>
                        <p className="mt-1 break-words text-sm font-medium text-slate-800">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-slate-800">
                      Description
                    </h3>

                    <p className="whitespace-pre-wrap rounded-xl border border-slate-100 p-4 text-sm text-slate-600">
                      {selectedAsset.description || "No description provided."}
                    </p>
                  </div>

                  {/* Activity History */}
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="text-base font-semibold text-slate-800">
                        Activity History
                      </h3>

                      <button
                        type="button"
                        onClick={() => void loadAssetHistory(selectedAsset.id)}
                        disabled={loadingHistory}
                        className={secondaryButtonClass}
                      >
                        Refresh History
                      </button>
                    </div>

                    {loadingHistory && (
                      <p className="py-4 text-sm text-slate-500">
                        Loading history...
                      </p>
                    )}

                    {!loadingHistory &&
                      historyLoaded &&
                      selectedHistory.length === 0 && (
                        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                          No activity history found for this asset.
                        </p>
                      )}

                    {!loadingHistory && selectedHistory.length > 0 && (
                      <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                        {selectedHistory.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-100 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-800">
                                {formatLabel(item.action)}
                              </span>

                              <span className="text-xs text-slate-500">
                                {formatDateTime(item.created_at)}
                              </span>
                            </div>

                            {item.description && (
                              <p className="mt-2 text-sm text-slate-600">
                                {item.description}
                              </p>
                            )}

                            {(item.from_room != null ||
                              item.to_room != null) && (
                              <p className="mt-2 text-xs text-slate-500">
                                {item.from_room != null
                                  ? getRoomName(item.from_room)
                                  : "General Hotel"}{" "}
                                →{" "}
                                {item.to_room != null
                                  ? getRoomName(item.to_room)
                                  : "General Hotel"}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Footer */}
                <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {/* Create / Edit Asset */}
            {modal === "form" && (
              <form
                onSubmit={handleSave}
                noValidate
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  {formError && (
                    <p
                      role="alert"
                      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {formError}
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="asset-code" className={labelClass}>
                        Asset Code *
                      </label>
                      <input
                        id="asset-code"
                        required
                        value={form.code}
                        onChange={(event) =>
                          updateForm("code", event.target.value)
                        }
                        className={inputClass}
                        maxLength={50}
                      />
                    </div>

                    <div>
                      <label htmlFor="asset-name" className={labelClass}>
                        Asset Name *
                      </label>
                      <input
                        id="asset-name"
                        required
                        value={form.name}
                        onChange={(event) =>
                          updateForm("name", event.target.value)
                        }
                        className={inputClass}
                        maxLength={200}
                      />
                    </div>

                    <div>
                      <label htmlFor="asset-type" className={labelClass}>
                        Asset Type *
                      </label>
                      <select
                        id="asset-type"
                        value={form.asset_type}
                        onChange={(event) =>
                          updateForm("asset_type", event.target.value)
                        }
                        className={inputClass}
                        required
                      >
                        {ASSET_TYPES.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="asset-status" className={labelClass}>
                        Status *
                      </label>
                      <select
                        id="asset-status"
                        value={form.status}
                        onChange={(event) =>
                          updateForm("status", event.target.value)
                        }
                        className={inputClass}
                        required
                      >
                        {ASSET_STATUSES.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="maintenance-skill" className={labelClass}>
                        Maintenance Skill
                      </label>
                      <select
                        id="maintenance-skill"
                        value={form.maintenance_skill}
                        onChange={(event) =>
                          updateForm("maintenance_skill", event.target.value)
                        }
                        className={inputClass}
                        disabled={skillsLoading}
                      >
                        <option value="">No skill assigned</option>

                        {maintenanceSkills.map((skill) => (
                          <option key={skill.id} value={String(skill.id)}>
                            {skill.name}
                          </option>
                        ))}
                      </select>

                      {skillsLoading && (
                        <p className="mt-1 text-xs text-slate-400">
                          Loading maintenance skills...
                        </p>
                      )}

                      {!skillsLoading && maintenanceSkills.length === 0 && (
                        <p className="mt-1 text-xs text-amber-600">
                          No maintenance skills were found. Check the skills
                          API.
                        </p>
                      )}

                      <p className="mt-1 text-xs text-slate-400">
                        Used to help assign maintenance tasks to an employee
                        with the matching skill.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="asset-room" className={labelClass}>
                        Assigned Room
                      </label>
                      <select
                        id="asset-room"
                        value={form.room}
                        onChange={(event) =>
                          updateForm("room", event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">General Hotel</option>

                        {rooms.map((room) => (
                          <option key={room.id} value={String(room.id)}>
                            Room {room.number}
                          </option>
                        ))}
                      </select>

                      {roomsLoading && (
                        <p className="mt-1 text-xs text-slate-400">
                          Loading rooms...
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="asset-location" className={labelClass}>
                        Physical Location
                      </label>
                      <input
                        id="asset-location"
                        value={form.location}
                        onChange={(event) =>
                          updateForm("location", event.target.value)
                        }
                        className={inputClass}
                        maxLength={200}
                        placeholder="e.g. Storage room"
                      />
                    </div>

                    <div>
                      <label htmlFor="purchase-date" className={labelClass}>
                        Purchase Date
                      </label>
                      <input
                        id="purchase-date"
                        type="date"
                        value={form.purchase_date}
                        onChange={(event) =>
                          updateForm("purchase_date", event.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="purchase-price" className={labelClass}>
                        Purchase Price
                      </label>
                      <input
                        id="purchase-price"
                        type="number"
                        min="0"
                        step="1"
                        value={form.purchase_price}
                        onChange={(event) =>
                          updateForm("purchase_price", event.target.value)
                        }
                        className={inputClass}
                        required
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="asset-description" className={labelClass}>
                        Description
                      </label>
                      <textarea
                        id="asset-description"
                        rows={3}
                        value={form.description}
                        onChange={(event) =>
                          updateForm("description", event.target.value)
                        }
                        className={inputClass}
                        placeholder="Additional information about this asset..."
                      />
                    </div>
                  </div>
                </div>

                {/* Form Footer */}
                <div className=" flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    disabled={saving}
                    className={secondaryButtonClass}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : selectedAsset
                        ? "Save Changes"
                        : "Create Asset"}
                  </button>
                </div>
              </form>
            )}

            {/* Transfer Asset */}
            {modal === "transfer" && selectedAsset && (
              <form
                onSubmit={handleTransfer}
                noValidate
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  {formError && (
                    <p
                      role="alert"
                      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {formError}
                    </p>
                  )}
                  <div className="mb-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">Asset</p>
                    <p className="mt-1 font-semibold text-slate-800">
                      {selectedAsset.code} — {selectedAsset.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Current room: {getRoomName(selectedAsset.room)}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label htmlFor="transfer-room" className={labelClass}>
                        Destination Room
                      </label>
                      <select
                        id="transfer-room"
                        value={form.room}
                        onChange={(event) =>
                          updateForm("room", event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">General Hotel</option>

                        {rooms.map((room) => (
                          <option key={room.id} value={String(room.id)}>
                            Room {room.number}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="transfer-location" className={labelClass}>
                        Physical Location
                      </label>
                      <input
                        id="transfer-location"
                        value={form.location}
                        onChange={(event) =>
                          updateForm("location", event.target.value)
                        }
                        className={inputClass}
                        maxLength={200}
                        placeholder="New location"
                      />
                    </div>
                  </div>
                </div>

                {/* Transfer Footer */}
                <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    disabled={saving}
                    className={secondaryButtonClass}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "Transferring..." : "Confirm Transfer"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full text-xl ${
                confirmAction.type === "delete"
                  ? "bg-red-100 text-red-600"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {confirmAction.type === "delete" ? "!" : "↻"}
            </div>

            <h2 id="confirm-title" className="text-xl font-bold text-slate-800">
              {confirmAction.type === "delete"
                ? "Delete Asset?"
                : "Change Asset Status?"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              {confirmAction.type === "delete" ? (
                <>
                  Are you sure you want to delete{" "}
                  <strong>
                    {confirmAction.asset.code} - {confirmAction.asset.name}
                  </strong>
                  ? This action cannot be undone.
                </>
              ) : (
                <>
                  Change the status of{" "}
                  <strong>{confirmAction.asset.name}</strong> from{" "}
                  <strong>{formatLabel(confirmAction.asset.status)}</strong> to{" "}
                  <strong>{formatLabel(confirmAction.newStatus)}</strong>?
                </>
              )}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmAction()}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  confirmAction.type === "delete"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-slate-800 hover:bg-slate-700"
                }`}
              >
                {deleting
                  ? "Please wait..."
                  : confirmAction.type === "delete"
                    ? "Delete Asset"
                    : "Confirm Change"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
