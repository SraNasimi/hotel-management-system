"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface InventoryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  minimum_quantity: number;
  unit: string;
  unit_price: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export default function InventoryPage() {
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showMovementForm, setShowMovementForm] = useState(false);

    const [movementItem, setMovementItem] = useState("");
    const [movementType, setMovementType] = useState("IN");
    const [movementQuantity, setMovementQuantity] = useState("");
    const [movementDescription, setMovementDescription] = useState("");

  async function loadItems() {
    try {
      setLoading(true);
      setError("");

      const data = await apiFetch("/inventory-items/");

      setItems(data.results ?? data);
    } catch (error) {
      console.error(error);
      setError("Failed to load inventory items.");
    } finally {
      setLoading(false);
    }
  }

async function saveMovement() {
  try {
    setError("");

    if (!movementItem) {
      setError("Please select an item.");
      return;
    }

    if (!movementQuantity || Number(movementQuantity) <= 0) {
      setError("Please enter a valid quantity.");
      return;
    }

    await apiFetch("/stock-movements/", {
      method: "POST",
      body: JSON.stringify({
        item: Number(movementItem),
        movement_type: movementType,
        quantity: Number(movementQuantity),
        description: movementDescription,
      }),
    });

    setMovementItem("");
    setMovementType("IN");
    setMovementQuantity("");
    setMovementDescription("");
    setShowMovementForm(false);

    await loadItems();
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      setError(error.message);
    } else {
      setError("Failed to save stock movement.");
    }
  }
}

  useEffect(() => {
    loadItems();
  }, []);

  return (
    <main className="p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Inventory
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage hotel inventory and stock levels.
        </p>

        <div className="mt-4">
            <button
                type="button"
                onClick={() => setShowMovementForm(true)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
                Add Stock Movement
            </button>
            </div>
      </div>

    {showMovementForm && (
  <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
    <h2 className="text-lg font-semibold text-slate-900">
      Add Stock Movement
    </h2>

    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <div>
        <label className="text-sm font-medium text-slate-700">
          Item
        </label>

        <select
          value={movementItem}
          onChange={(e) => setMovementItem(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">Select an item</option>

          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-700">
          Movement Type
        </label>

        <select
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="IN">Stock In</option>
          <option value="OUT">Stock Out</option>
        </select>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-700">
          Quantity
        </label>

        <input
          type="number"
          min="0.01"
          step="0.01"
          value={movementQuantity}
          onChange={(e) => setMovementQuantity(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Enter quantity"
        />
      </div>

      <div>
        <label className="text-sm font-medium text-slate-700">
          Description
        </label>

        <input
          type="text"
          value={movementDescription}
          onChange={(e) => setMovementDescription(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Optional description"
        />
      </div>
    </div>

    <div className="mt-6 flex gap-3">
      <button
        type="button"
        onClick={saveMovement}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Save Movement
      </button>

      <button
        type="button"
        onClick={() => setShowMovementForm(false)}
        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        Cancel
      </button>
    </div>
  </div>
)}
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
          <table className="w-full text-left">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Name
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Category
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Quantity
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Minimum
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Unit
                </th>

                <th className="px-4 py-3 text-sm font-medium text-slate-600">
                  Unit Price
                </th>
              </tr>
            </thead>

            <tbody>
              {items.map((item) => {
                const isLowStock =
                  Number(item.quantity) <= Number(item.minimum_quantity);

                return (
                  <tr
                    key={item.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="px-4 py-4 text-sm font-medium text-slate-900">
                      {item.name}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {item.category}
                    </td>

                    <td
                      className={`px-4 py-4 text-sm font-medium ${
                        isLowStock
                          ? "text-red-600"
                          : "text-slate-900"
                      }`}
                    >
                      {item.quantity}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {item.minimum_quantity}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {item.unit}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {item.unit_price}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {items.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No inventory items found.
            </div>
          )}
        </div>
      )}
    </main>
  );
}