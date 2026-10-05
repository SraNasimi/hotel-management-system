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

interface FoodItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiration_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [foodLoading, setFoodLoading] = useState(true);

  const [error, setError] = useState("");
  const [foodError, setFoodError] = useState("");

  const [showMovementForm, setShowMovementForm] = useState(false);
  const [showFoodForm, setShowFoodForm] = useState(false);

  const [editingFoodId, setEditingFoodId] = useState<number | null>(null);

  const [movementItem, setMovementItem] = useState("");
  const [movementType, setMovementType] = useState("IN");
  const [movementQuantity, setMovementQuantity] = useState("");
  const [movementDescription, setMovementDescription] = useState("");

  const [showDeleteFoodModal, setShowDeleteFoodModal] = useState(false);
  const [foodItemToDelete, setFoodItemToDelete] = useState<FoodItem | null>(null);

  const [foodForm, setFoodForm] = useState({
    name: "",
    category: "",
    quantity: "",
    unit: "PIECE",
    expiration_date: "",
    description: "",
  });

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

  async function loadFoodItems() {
  try {
    setFoodLoading(true);
    setFoodError("");

    const data = await apiFetch("/food-items/");

    const foodData = data.results ?? data;

    setFoodItems(
      [...foodData].sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      )
    );
  } catch (error) {
    console.error(error);
    setFoodError("Failed to load food items.");
  } finally {
    setFoodLoading(false);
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

  function resetFoodForm() {
    setFoodForm({
      name: "",
      category: "",
      quantity: "",
      unit: "PIECE",
      expiration_date: "",
      description: "",
    });

    setEditingFoodId(null);
  }

  function openAddFoodForm() {
    resetFoodForm();
    setShowFoodForm(true);
  }

  function openEditFoodForm(food: FoodItem) {
    setFoodForm({
      name: food.name,
      category: food.category,
      quantity: String(food.quantity),
      unit: food.unit,
      expiration_date: food.expiration_date,
      description: food.description || "",
    });

    setEditingFoodId(food.id);
    setShowFoodForm(true);
  }

  async function saveFoodItem() {
    try {
      setFoodError("");

      if (!foodForm.name.trim()) {
        setFoodError("Food name is required.");
        return;
      }if (!foodForm.category.trim()) {
        setFoodError("Category is required.");
        return;
      }

      if (!foodForm.quantity || Number(foodForm.quantity) < 0) {
        setFoodError("Please enter a valid quantity.");
        return;
      }

      if (!foodForm.expiration_date) {
        setFoodError("Expiration date is required.");
        return;
      }

      const payload = {
        name: foodForm.name.trim(),
        category: foodForm.category.trim(),
        quantity: Number(foodForm.quantity),
        unit: foodForm.unit,
        expiration_date: foodForm.expiration_date,
        description: foodForm.description.trim(),
      };

      if (editingFoodId) {
        await apiFetch(`/food-items/${editingFoodId}/`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/food-items/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetFoodForm();
      setShowFoodForm(false);

      await loadFoodItems();
    } catch (error) {
      console.error(error);

      if (error instanceof Error) {
        setFoodError(error.message);
      } else {
        setFoodError("Failed to save food item.");
      }
    }
  }

 async function deleteFoodItem(id: number) {
  try {
    setFoodError("");

    await apiFetch(`/food-items/${id}/`, {
      method: "DELETE",
    });

    await loadFoodItems();
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      setFoodError(error.message);
    } else {
      setFoodError("Failed to delete food item.");
    }
  }
}
async function confirmDeleteFoodItem() {
  if (!foodItemToDelete) {
    return;
  }

  try {
    setFoodError("");

    await apiFetch(`/food-items/${foodItemToDelete.id}/`, {
      method: "DELETE",
    });

    setShowDeleteFoodModal(false);
    setFoodItemToDelete(null);

    await loadFoodItems();
  } catch (error) {
    console.error(error);

    if (error instanceof Error) {
      setFoodError(error.message);
    } else {
      setFoodError("Failed to delete food item.");
    }
  }
}

  function getExpiryStatus(expirationDate: string) {
    const today = new Date();
    const expiration = new Date(expirationDate);

    today.setHours(0, 0, 0, 0);
    expiration.setHours(0, 0, 0, 0);

    const difference =
      Math.ceil(
        (expiration.getTime() - today.getTime()) /
          (1000 * 60 * 60 * 24)
      );

    if (difference < 0) {
      return {
        label: "Expired",
        className: "bg-red-100 text-red-700",
      };
    }

    if (difference <= 3) {
      return {
        label: "Expiring Soon",
        className: "bg-amber-100 text-amber-700",
      };
    }

    return {
      label: "Valid",
      className: "bg-green-100 text-green-700",
    };
  }

  useEffect(() => {
    loadItems();
    loadFoodItems();
  }, []);

  return (
    <main className="p-6 space-y-10">
      {/* General Inventory */}

      <section>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Inventory
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage hotel inventory and stock levels.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowMovementForm(true)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Add Stock Movement
          </button>
        </div>

        {showMovementForm && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Add Stock Movement
            </h2><div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">
                  Item
                </label>

                <select
                  value={movementItem}
                  onChange={(e) =>
                    setMovementItem(e.target.value)
                  }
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
                  onChange={(e) =>
                    setMovementType(e.target.value)
                  }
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
                  onChange={(e) =>
                    setMovementQuantity(e.target.value)
                  }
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
                  onChange={(e) =>
                    setMovementDescription(e.target.value)
                  }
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
                onClick={() =>
                  setShowMovementForm(false)
                }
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
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Name
                    </th>

                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Category
                    </th><th className="px-4 py-3 text-sm font-medium text-slate-600">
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
                      Number(item.quantity) <=
                      Number(item.minimum_quantity);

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

                        <td className="px-4 py-4 text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                isLowStock
                                  ? "font-medium text-red-600"
                                  : "text-slate-900"
                              }
                            >
                              {item.quantity}
                            </span>

                            {isLowStock && (
                              <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                                Low Stock
                              </span>
                            )}
                          </div>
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
            </div>

            {items.length === 0 && (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No inventory items found.
              </div>
            )}
          </div>
        )}
      </section>

      {/* Food Inventory */}

      <section>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Food Inventory
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Manage food items and expiration dates.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">

            <button
              type="button"
              onClick={openAddFoodForm}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Add Food Item
            </button>
          </div>
        </div>

        {showFoodForm && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-lg font-semibold text-slate-900">
              {editingFoodId
                ? "Edit Food Item"
                : "Add Food Item"}
            </h3>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">
                  Food Name
                </label><input
                  type="text"
                  value={foodForm.name}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. Milk"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Category
                </label>

                <input
                  type="text"
                  value={foodForm.category}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      category: e.target.value,
                    })
                  }
                  placeholder="e.g. Dairy"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Quantity
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={foodForm.quantity}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      quantity: e.target.value,
                    })
                  }
                  placeholder="Enter quantity"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Unit
                </label>

                <select
                  value={foodForm.unit}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      unit: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="PIECE">Piece</option>
                  <option value="KG">Kilogram</option>
                  <option value="LITER">Liter</option>
                  <option value="BOX">Box</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Expiration Date
                </label>

                <input
                  type="date"
                  value={foodForm.expiration_date}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      expiration_date: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Description
                </label>

                <input
                  type="text"
                  value={foodForm.description}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Optional description"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {foodError && (
              <p className="mt-4 text-sm text-red-600">
                {foodError}
              </p>
            )}<div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={saveFoodItem}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {editingFoodId
                  ? "Save Changes"
                  : "Add Food Item"}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetFoodForm();
                  setShowFoodForm(false);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {foodLoading && (
          <p className="mt-6 text-sm text-slate-500">
            Loading food inventory...
          </p>
        )}

        {!foodLoading && (
          <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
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
                      Unit
                    </th>

                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Expiration Date
                    </th>

                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Status
                    </th>

                    <th className="px-4 py-3 text-sm font-medium text-slate-600">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {foodItems.map((food) => {
                    const expiryStatus =
                      getExpiryStatus(
                        food.expiration_date
                      );

                    return (
                      <tr
                        key={food.id}
                        className="border-b border-slate-100 last:border-b-0"
                      >
                        <td className="px-4 py-4 text-sm font-medium text-slate-900">
                          {food.name}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {food.category}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {food.quantity}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {food.unit}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {food.expiration_date}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${expiryStatus.className}`}
                          >
                            {expiryStatus.label}
                          </span>
                        </td>

                        <td className="px-4 py-4"><div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openEditFoodForm(food)
                              }
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setFoodItemToDelete(food)
                                setShowDeleteFoodModal(true)
                              }}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                    
                  })}
                </tbody>
              </table>
            </div>

            {foodItems.length === 0 && (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No food items found.
              </div>
            )}
          </div>
        )}
      </section>
      {showDeleteFoodModal && foodItemToDelete && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-xl">
          🗑️
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Delete Food Item
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-slate-700">
              {foodItemToDelete.name}
            </span>
            ?
          </p>

          <p className="mt-1 text-xs text-slate-400">
            This action cannot be undone.
          </p>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            setShowDeleteFoodModal(false);
            setFoodItemToDelete(null);
          }}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={confirmDeleteFoodItem}
          className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
        >
          Delete
        </button>
      </div>
    </div>
  </div>
)}
    </main>
  );
}