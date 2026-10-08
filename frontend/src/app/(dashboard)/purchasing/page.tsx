"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  quantity: number;
}

interface Purchase {
  id: number;
  item: number;
  quantity: number;
  requested_by: number | null;
  priority: string;
  status: string;
  reason: string;
  created_at: string;
  approved_at: string | null;
  completed_at: string | null;
}

export default function PurchasingPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);

  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [reason, setReason] = useState("");
  const [rejectPurchaseId, setRejectPurchaseId] = useState<number | null>(
    null
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  function getItemName(itemId: number) {
    const item = inventoryItems.find((item) => item.id === itemId);
    return item ? item.name : `Item #${itemId}`;
  }

  function getPriorityLabel(priority: string) {
    switch (priority) {
      case "LOW":
        return "Low";
      case "MEDIUM":
        return "Medium";
      case "HIGH":
        return "High";
      case "URGENT":
        return "Urgent";
      default:
        return priority;
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "PENDING":
        return "Pending";
      case "APPROVED":
        return "Approved";
      case "REJECTED":
        return "Rejected";
      case "COMPLETED":
        return "Completed";
      default:
        return status;
    }
  }

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [purchaseData, inventoryData] = await Promise.all([
        apiFetch("/purchases/"),
        apiFetch("/inventory-items/"),
      ]);

      setPurchases(purchaseData.results ?? purchaseData);
      setInventoryItems(inventoryData.results ?? inventoryData);
    } catch (error) {
      console.error(error);
      setError("Failed to load purchasing data.");
    } finally {
      setLoading(false);
    }
  }

  async function createPurchase() {
    try {
      setError("");

      if (!itemId) {
        setError("Please select an item.");
        return;
      }

      if (!quantity || Number(quantity) <= 0) {
        setError("Please enter a valid quantity.");
        return;
      }

      await apiFetch("/purchases/", {
        method: "POST",
        body: JSON.stringify({
          item: Number(itemId),
          quantity: Number(quantity),
          priority,
          reason,
        }),
      });

      setItemId("");
      setQuantity("");
      setPriority("MEDIUM");
      setReason("");
      setShowForm(false);

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to create purchase request.");
      }
    }
  }

  async function handlePurchaseAction(
    purchaseId: number,
    action: "approve" | "reject" | "complete"
  ) {
    try {
      setError("");
      setActionLoading(purchaseId);

      await apiFetch(`/purchases/${purchaseId}/${action}/`, {
        method: "POST",
      });

      await loadData();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Failed to update purchase request.");
      }
    } finally {
      setActionLoading(null);
    }
  }const filteredPurchases = purchases.filter((purchase) => {
    const itemName = getItemName(purchase.item).toLowerCase();
    const reasonText = purchase.reason?.toLowerCase() || "";
    const searchText = search.toLowerCase();

    const matchesSearch =
      itemName.includes(searchText) ||
      reasonText.includes(searchText);

    const matchesStatus =
      statusFilter === "ALL" ||
      purchase.status === statusFilter;

    const matchesPriority =
      priorityFilter === "ALL" ||
      purchase.priority === priorityFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesPriority
    );
  });

  useEffect(() => {
    loadData();
  }, []);

  return (
    <main className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Purchasing
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage hotel purchase requests.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError("");
            setShowForm(true);
          }}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New Purchase Request
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {rejectPurchaseId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Reject Purchase Request
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to reject this purchase request?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectPurchaseId(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading === rejectPurchaseId}
                onClick={async () => {
                  await handlePurchaseAction(
                    rejectPurchaseId,
                    "reject"
                  );
                  setRejectPurchaseId(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            New Purchase Request
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Item
              </label>

              <select
                value={itemId}
                onChange={(event) => setItemId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select an item</option>

                {inventoryItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Quantity
              </label><input
                type="number"
                min="0.01"
                step="0.01"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="Enter quantity"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Priority
              </label>

              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Reason
              </label>

              <input
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Why is this purchase needed?"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setError("");
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={createPurchase}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Create Request
            </button>
          </div>
        </div>
      )}

      {loading && (
        <p className="mt-6 text-sm text-slate-500">
          Loading...
        </p>
      )}

      {!loading && !error && (
        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">

          {/* Search & Filters */}
          <div className="border-b border-slate-200 p-4">
            <div className="grid gap-3 md:grid-cols-3">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by item or reason..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="COMPLETED">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ALL">All Priorities</option><option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Item
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Quantity
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Priority
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Status
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Reason
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Created
                  </th>

                  <th className="px-4 py-3 text-sm font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredPurchases.map((purchase) => (
                  <tr
                    key={purchase.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-4 text-sm font-medium text-slate-900">
                      {getItemName(purchase.item)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {purchase.quantity}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {getPriorityLabel(purchase.priority)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {getStatusLabel(purchase.status)}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {purchase.reason || "-"}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {new Date(
                        purchase.created_at
                      ).toLocaleDateString()}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {purchase.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              disabled={
                                actionLoading === purchase.id
                              }
                              onClick={() =>
                                handlePurchaseAction(
                                  purchase.id,
                                  "approve"
                                )
                              }
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                            >
                              Approve
                            </button>

                            <button
                              type="button"
                              disabled={
                                actionLoading === purchase.id
                              }
                              onClick={() =>setRejectPurchaseId(purchase.id)
                              }
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {purchase.status === "APPROVED" && (
                          <button
                            type="button"
                            disabled={
                              actionLoading === purchase.id
                            }
                            onClick={() =>
                              handlePurchaseAction(
                                purchase.id,
                                "complete"
                              )
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}

                        {purchase.status === "COMPLETED" && (
                          <span className="text-xs font-medium text-emerald-600">
                            Completed
                          </span>
                        )}

                        {purchase.status === "REJECTED" && (
                          <span className="text-xs font-medium text-red-600">
                            Rejected
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredPurchases.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No purchase requests found.
            </div>
          )}
        </div>
      )}
    </main>
  );
}