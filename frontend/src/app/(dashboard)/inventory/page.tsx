"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

interface InventoryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  minimum_quantity: number;
  unit: string;
  description: string;
  created_at: string;
  updated_at: string;
}

interface FoodMaster {
  id: number;
  name: string;
  category: string;
  unit: string;
}

interface FoodItem {
  id: number;
  food: number;
  food_name: string;
  food_category: string;
  food_unit: string;
  minimum_quantity: number;
  total_quantity: number;
  created_at: string;
  updated_at: string;
}

interface FoodStock {
  id: number;
  item: number;
  food_name: string;
  food_category: string;
  food_unit: string;
  quantity: number;
  minimum_quantity: number;
  expiration_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

interface StockMovementItem {
  id: number;
  name: string;
  quantity: number;
  unit: string;
}

interface FoodMovementItem {
  id: number;
  stockId: number;
  food_name: string;
  quantity: number;
  food_unit: string;
}

type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
type ExpiryStatus = "VALID" | "EXPIRING_SOON" | "EXPIRED";

export default function InventoryPage() {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [foodStocks, setFoodStocks] = useState<FoodStock[]>([]);
  const [foods, setFoods] = useState<FoodMaster[]>([]);

  const [loading, setLoading] = useState(true);
  const [foodsLoading, setFoodsLoading] = useState(true);

  const [inventoryFiltersOpen, setInventoryFiltersOpen] =
    useState(false);

  const [foodFiltersOpen, setFoodFiltersOpen] =
    useState(false);

  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategory, setInventoryCategory] = useState("");
  const [inventoryStatus, setInventoryStatus] = useState("");

  const [foodSearch, setFoodSearch] = useState("");
  const [foodCategory, setFoodCategory] = useState("");
  const [foodStockStatus, setFoodStockStatus] = useState("");
  const [foodExpiryStatus, setFoodExpiryStatus] = useState("");

  const [showInventoryForm, setShowInventoryForm] =
    useState(false);

  const [showFoodForm, setShowFoodForm] =
    useState(false);

  const [editingInventory, setEditingInventory] =
    useState<InventoryItem | null>(null);

  const [editingFoodStock, setEditingFoodStock] =
    useState<FoodStock | null>(null);

  const [inventoryForm, setInventoryForm] = useState({
    name: "",
    category: "",
    quantity: "",
    unit: "PIECE",
    minimum_quantity: "",
    description: "",
  });

  const [foodForm, setFoodForm] = useState({
    item: "",
    quantity: "",
    expiration_date: "",
    description: "",
  });

  const [stockMovementItem, setStockMovementItem] =
    useState<StockMovementItem | null>(null);

  const [foodMovementItem, setFoodMovementItem] =
    useState<FoodMovementItem | null>(null);

  const [stockMovementType, setStockMovementType] =
    useState<"IN" | "OUT">("IN");

  const [foodMovementType, setFoodMovementType] =
    useState<"IN" | "OUT">("IN");

  const [stockMovementQuantity, setStockMovementQuantity] =
    useState("");

  const [foodMovementQuantity, setFoodMovementQuantity] =
    useState("");

  const [stockMovementDescription, setStockMovementDescription] =
    useState("");

  const [foodMovementDescription, setFoodMovementDescription] =
    useState("");

  const [inventoryItemToDelete, setInventoryItemToDelete] =
    useState<InventoryItem | null>(null);

  const [foodStockToDelete, setFoodStockToDelete] =
    useState<FoodStock | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    loadInventory();
    loadFoodItems();
    loadFoodStocks();
    loadFoods();
  }, []);async function loadInventory() {
    try {
      const data = await apiFetch("/inventory-items/");
      setInventoryItems(data.results ?? data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  async function loadFoods() {
    try {
      setFoodsLoading(true);

      const data = await apiFetch("/foods/");
      setFoods(data.results ?? data);
    } catch (error) {
      console.error(error);
    } finally {
      setFoodsLoading(false);
    }
  }

  async function loadFoodItems() {
    try {
      const data = await apiFetch("/food-items/");
      setFoodItems(data.results ?? data);
    } catch (error) {
      console.error(error);
    }
  }

  async function loadFoodStocks() {
    try {
      const data = await apiFetch("/food-stocks/");
      setFoodStocks(data.results ?? data);
    } catch (error) {
      console.error(error);
    }
  }

  function resetInventoryForm() {
    setInventoryForm({
      name: "",
      category: "",
      quantity: "",
      unit: "PIECE",
      minimum_quantity: "",
      description: "",
    });

    setEditingInventory(null);
  }

  function resetFoodForm() {
    setFoodForm({
      item: "",
      quantity: "",
      expiration_date: "",
      description: "",
    });

    setEditingFoodStock(null);
  }

  function openAddInventoryForm() {
    resetInventoryForm();
    setShowInventoryForm(true);
  }

  function openAddFoodForm() {
    resetFoodForm();
    setShowFoodForm(true);
  }

  function openEditInventoryForm(item: InventoryItem) {
    setEditingInventory(item);

    setInventoryForm({
      name: item.name,
      category: item.category,
      quantity: "",
      unit: item.unit,
      minimum_quantity: String(item.minimum_quantity),
      description: item.description || "",
    });

    setShowInventoryForm(true);
  }

  function openEditFoodStockForm(stock: FoodStock) {
    setEditingFoodStock(stock);

    setFoodForm({
      item: String(stock.item),
      quantity: "",
      expiration_date: stock.expiration_date,
      description: stock.description || "",
    });

    setShowFoodForm(true);
  }

  function getSelectedFoodItem() {
    return foodItems.find(
      (item) => item.id === Number(foodForm.item)
    );
  }

  async function saveInventoryItem() {
    try {
      if (!inventoryForm.name.trim()) {
        alert("Name is required.");
        return;
      }

      if (!inventoryForm.category.trim()) {
        alert("Category is required.");
        return;
      }

      if (!inventoryForm.minimum_quantity) {
        alert("Minimum quantity is required.");
        return;
      }

      const payload = {
        name: inventoryForm.name.trim(),
        category: inventoryForm.category.trim(),
        unit: inventoryForm.unit,
        minimum_quantity: Number(
          inventoryForm.minimum_quantity
        ),
        description: inventoryForm.description.trim(),
      };

      if (editingInventory) {
        await apiFetch(
          `/inventory-items/${editingInventory.id}/`,
          {
            method: "PUT",
            body: JSON.stringify(payload),
          }
        );
      } else {
        if (!inventoryForm.quantity) {
          alert("Quantity is required.");
          return;
        }

        await apiFetch("/inventory-items/", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            quantity: Number(inventoryForm.quantity),
          }),
        });
      }

      await loadInventory();

      setShowInventoryForm(false);
      resetInventoryForm();
    } catch (error) {
      console.error(error);
      alert("Could not save inventory item.");
    }
  }

  async function saveFoodStock() {
    try {
      if (!foodForm.item) {
        alert("Please select a food.");
        return;
      }

      if (!foodForm.expiration_date) {
        alert("Expiration date is required.");
        return;
      }

      if (!editingFoodStock && foodForm.quantity === "") {
        alert("Quantity is required.");
        return;
      }if (
        !editingFoodStock &&
        Number(foodForm.quantity) <= 0
      ) {
        alert("Quantity must be greater than zero.");
        return;
      }

      if (editingFoodStock) {
        await apiFetch(
          `/food-stocks/${editingFoodStock.id}/`,
          {
            method: "PUT",
            body: JSON.stringify({
              expiration_date: foodForm.expiration_date,
              description: foodForm.description.trim(),
            }),
          }
        );
      } else {
        await apiFetch("/food-stocks/", {
          method: "POST",
          body: JSON.stringify({
            item: Number(foodForm.item),
            quantity: Number(foodForm.quantity),
            expiration_date: foodForm.expiration_date,
            description: foodForm.description.trim(),
          }),
        });
      }

      await loadFoodStocks();
      await loadFoodItems();

      setShowFoodForm(false);
      resetFoodForm();
    } catch (error) {
      console.error(error);
      alert("Could not save food stock.");
    }
  }

  async function saveStockMovement() {
    try {
      if (!stockMovementItem) return;

      if (!stockMovementQuantity) {
        alert("Quantity is required.");
        return;
      }

      await apiFetch("/stock-movements/", {
        method: "POST",
        body: JSON.stringify({
          item: stockMovementItem.id,
          movement_type: stockMovementType,
          quantity: Number(stockMovementQuantity),
          description:
            stockMovementDescription.trim(),
        }),
      });

      await loadInventory();

      setStockMovementItem(null);
      setStockMovementQuantity("");
      setStockMovementDescription("");
    } catch (error) {
      console.error(error);
      alert("Could not create stock movement.");
    }
  }

 async function saveFoodMovement() {
  try {
    if (!foodMovementItem) return;

    if (!foodMovementQuantity) {
      setErrorMessage("Quantity is required.");
      return;
    }

    await apiFetch("/food-stock-movements/", {
      method: "POST",
      body: JSON.stringify({
        stock: foodMovementItem.stockId,
        movement_type: foodMovementType,
        quantity: Number(foodMovementQuantity),
        description:
          foodMovementDescription.trim(),
      }),
    });

    await loadFoodStocks();
    await loadFoodItems();

    setFoodMovementItem(null);
    setFoodMovementQuantity("");
    setFoodMovementDescription("");
  } catch (error) {
    console.error(error);

    setErrorMessage(
      error instanceof Error
        ? error.message
        : "Could not create food stock movement."
    );
  }
}
  async function deleteInventoryItem() {
    if (!inventoryItemToDelete) return;

    try {
      await apiFetch(
        `/inventory-items/${inventoryItemToDelete.id}/`,
        {
          method: "DELETE",
        }
      );

      await loadInventory();
      setInventoryItemToDelete(null);
    } catch (error) {
      console.error(error);
      alert("Could not delete inventory item.");
    }
  }

  async function deleteFoodStock() {
    if (!foodStockToDelete) return;

    try {
      await apiFetch(
        `/food-stocks/${foodStockToDelete.id}/`,
        {
          method: "DELETE",
        }
      );

      await loadFoodStocks();
      await loadFoodItems();

      setFoodStockToDelete(null);
    } catch (error) {
      console.error(error);
      alert("Could not delete food stock.");
    }
  }

  function getStockStatus(
    quantity: number,
    minimumQuantity: number
  ): StockStatus {
    if (Number(quantity) <= 0) {
      return "OUT_OF_STOCK";
    }

    if (Number(quantity) <= Number(minimumQuantity)) {
      return "LOW_STOCK";
    }

    return "IN_STOCK";
  }

  function getExpiryStatus(
    expirationDate: string
  ): ExpiryStatus {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiration = new Date(
      `${expirationDate}T00:00:00`
    );

    if (expiration < today) {
      return "EXPIRED";
    }const diff = Math.ceil(
      (expiration.getTime() - today.getTime()) /
        (1000 * 60 * 60 * 24)
    );

    if (diff <= 3) {
      return "EXPIRING_SOON";
    }

    return "VALID";
  }

  function getStockStatusLabel(
    status: StockStatus
  ) {
    switch (status) {
      case "OUT_OF_STOCK":
        return "Out of Stock";
      case "LOW_STOCK":
        return "Low Stock";
      default:
        return "In Stock";
    }
  }

  function getExpiryStatusLabel(
    status: ExpiryStatus
  ) {
    switch (status) {
      case "EXPIRED":
        return "Expired";
      case "EXPIRING_SOON":
        return "Expiring Soon";
      default:
        return "Valid";
    }
  }

  function getStockStatusStyle(
    status: StockStatus
  ) {
    switch (status) {
      case "OUT_OF_STOCK":
        return "bg-red-100 text-red-700";
      case "LOW_STOCK":
        return "bg-yellow-100 text-yellow-700";
      default:
        return "bg-green-100 text-green-700";
    }
  }

  function getExpiryStatusStyle(
    status: ExpiryStatus
  ) {
    switch (status) {
      case "EXPIRED":
        return "bg-red-100 text-red-700";
      case "EXPIRING_SOON":
        return "bg-yellow-100 text-yellow-700";
      default:
        return "bg-green-100 text-green-700";
    }
  }

  const inventoryCategories = useMemo(
    () =>
      Array.from(
        new Set(
          inventoryItems.map(
            (item) => item.category
          )
        )
      ).sort(),
    [inventoryItems]
  );

  const foodCategories = useMemo(
    () =>
      Array.from(
        new Set(
          foodStocks.map(
            (stock) => stock.food_category
          )
        )
      ).sort(),
    [foodStocks]
  );

  const filteredInventory = useMemo(() => {
    const search =
      inventorySearch.trim().toLowerCase();

    return inventoryItems.filter((item) => {
      const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search);

      const matchesCategory =
        !inventoryCategory ||
        item.category === inventoryCategory;

      const matchesStatus =
        !inventoryStatus ||
        getStockStatus(
          item.quantity,
          item.minimum_quantity
        ) === inventoryStatus;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [
    inventoryItems,
    inventorySearch,
    inventoryCategory,
    inventoryStatus,
  ]);

  const filteredFoodStocks = useMemo(() => {
    const search =
      foodSearch.trim().toLowerCase();

    return foodStocks.filter((stock) => {
      const matchesSearch =
        !search ||
        stock.food_name
          .toLowerCase()
          .includes(search) ||
        stock.food_category
          .toLowerCase()
          .includes(search);

      const matchesCategory =
        !foodCategory ||
        stock.food_category === foodCategory;

      const matchesStockStatus =
        !foodStockStatus ||
        getStockStatus(
          getFoodTotalQuantity(stock.item),
          stock.minimum_quantity
        ) === foodStockStatus;

      const matchesExpiryStatus =
        !foodExpiryStatus ||
        getExpiryStatus(
          stock.expiration_date
        ) === foodExpiryStatus;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStockStatus &&
        matchesExpiryStatus
      );
    });
  }, [
    foodStocks,
    foodSearch,
    foodCategory,
    foodStockStatus,
    foodExpiryStatus,
    foodItems,
  ]);

  function getFoodTotalQuantity(itemId: number) {
    const item = foodItems.find(
      (foodItem) => foodItem.id === itemId
    );

    return item
      ? Number(item.total_quantity)
      : 0;
  }

  const inventoryHasFilters =
    Boolean(inventorySearch) ||
    Boolean(inventoryCategory) ||
    Boolean(inventoryStatus);

  const foodHasFilters =
    Boolean(foodSearch) ||
    Boolean(foodCategory) ||
    Boolean(foodStockStatus) ||
    Boolean(foodExpiryStatus);function clearInventoryFilters() {
    setInventorySearch("");
    setInventoryCategory("");
    setInventoryStatus("");
  }

  function clearFoodFilters() {
    setFoodSearch("");
    setFoodCategory("");
    setFoodStockStatus("");
    setFoodExpiryStatus("");
  }

  if (loading) {
    return (
      <main className="p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-slate-500">
            Loading inventory...
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">

        <div className="mb-8">
          <p className="mb-1 text-sm text-slate-500">
            Hotel Operations
          </p>

          <h1 className="text-3xl font-bold text-slate-800">
            Inventory
          </h1>

          <p className="mt-2 text-slate-500">
            Manage hotel inventory, food stock and
            stock movements.
          </p>
        </div>

        {/* ================= GENERAL INVENTORY ================= */}

        <section className="mb-10">

          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-800">
                General Inventory
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage hotel supplies and monitor
                stock levels.
              </p>
            </div>

            <button
              type="button"
              onClick={openAddInventoryForm}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              + Add Inventory Item
            </button>
          </div>

          <div className="mb-6 rounded-2xl border border-slate-200 bg-white">

            <button
              type="button"
              onClick={() =>
                setInventoryFiltersOpen(
                  !inventoryFiltersOpen
                )
              }
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-700">
                  🔍 Search & Filter
                </span>

                {inventoryHasFilters && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    Active
                  </span>
                )}
              </div>

              <span className="text-sm text-slate-400">
                {inventoryFiltersOpen ? "⌃" : "⌄"}
              </span>
            </button>

            {inventoryFiltersOpen && (
              <div className="border-t border-slate-100 px-5 py-5">

                <div className="grid gap-4 md:grid-cols-3">

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Search
                    </label>

                    <input
                      value={inventorySearch}
                      onChange={(e) =>
                        setInventorySearch(
                          e.target.value
                        )
                      }
                      placeholder="Search inventory..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Category
                    </label><select
                      value={inventoryCategory}
                      onChange={(e) =>
                        setInventoryCategory(
                          e.target.value
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                    >
                      <option value="">
                        All Categories
                      </option>

                      {inventoryCategories.map(
                        (category) => (
                          <option
                            key={category}
                            value={category}
                          >
                            {category}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Stock Status
                    </label>

                    <select
                      value={inventoryStatus}
                      onChange={(e) =>
                        setInventoryStatus(
                          e.target.value
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                    >
                      <option value="">
                        All Stock Status
                      </option>

                      <option value="IN_STOCK">
                        In Stock
                      </option>

                      <option value="LOW_STOCK">
                        Low Stock
                      </option>

                      <option value="OUT_OF_STOCK">
                        Out of Stock
                      </option>
                    </select>
                  </div>

                </div>

                {inventoryHasFilters && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={clearInventoryFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}

              </div>
            )}

          </div>

          {!filteredInventory.length ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">
              <div className="mb-3 text-4xl">
                {inventoryItems.length === 0
                  ? "📦"
                  : "🔍"}
              </div>

              <h3 className="text-lg font-semibold text-slate-800">
                {inventoryItems.length === 0
                  ? "No inventory items found"
                  : "No inventory items match your filters"}
              </h3>
            </div>
          ) : (
            <>
              <div className="mb-4 text-sm text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {filteredInventory.length}
                </span>{" "}
                item
                {filteredInventory.length !== 1
                  ? "s"
                  : ""}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">

                <table className="min-w-full text-sm">

                  <thead className="border-b border-slate-100 bg-slate-50">
                    <tr>
                      {["Name",
                        "Category",
                        "Quantity",
                        "Minimum",
                        "Unit",
                        "Status",
                        "Actions",
                      ].map((header) => (
                        <th
                          key={header}
                          className="px-5 py-3 text-left font-medium text-slate-500"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredInventory.map((item) => {
                      const status =
                        getStockStatus(
                          item.quantity,
                          item.minimum_quantity
                        );

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-5 py-4 font-medium text-slate-800">
                            {item.name}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {item.category}
                          </td>

                          <td className="px-5 py-4 text-slate-700">
                            {Number(
                              item.quantity
                            ).toLocaleString()}
                          </td>

                          <td className="px-5 py-4 text-slate-700">
                            {Number(
                              item.minimum_quantity
                            ).toLocaleString()}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {item.unit}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${getStockStatusStyle(
                                status
                              )}`}
                            >
                              {getStockStatusLabel(
                                status
                              )}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-2">

                              <button
                                type="button"
                                onClick={() =>
                                  openEditInventoryForm(
                                    item
                                  )
                                }
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setStockMovementItem({
                                    id: item.id,
                                    name: item.name,
                                    quantity:
                                      Number(
                                        item.quantity
                                      ),
                                    unit: item.unit,
                                  })
                                }
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Movement
                              </button><button
                                type="button"
                                onClick={() =>
                                  setInventoryItemToDelete(
                                    item
                                  )
                                }
                                className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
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
            </>
          )}

        </section>

        {/* ================= FOOD INVENTORY ================= */}

        <section>

          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">

            <div>
              <h2 className="text-xl font-bold text-slate-800">
                Food Inventory
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage food stock, expiry dates and
                stock movements.
              </p>
            </div>

            <button
              type="button"
              onClick={openAddFoodForm}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              + Add Food Stock
            </button>

          </div>

          <div className="mb-6 rounded-2xl border border-slate-200 bg-white">

            <button
              type="button"
              onClick={() =>
                setFoodFiltersOpen(!foodFiltersOpen)
              }
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-700">
                  🔍 Search & Filter
                </span>

                {foodHasFilters && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    Active
                  </span>
                )}
              </div>

              <span className="text-sm text-slate-400">
                {foodFiltersOpen ? "⌃" : "⌄"}
              </span>
            </button>

            {foodFiltersOpen && (
              <div className="border-t border-slate-100 px-5 py-5">

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Search
                    </label>

                    <input
                      value={foodSearch}
                      onChange={(e) =>
                        setFoodSearch(e.target.value)
                      }
                      placeholder="Search food..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Category
                    </label>

                    <select
                      value={foodCategory}
                      onChange={(e) =>
                        setFoodCategory(e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                    >
                      <option value="">
                        All Categories
                      </option>{foodCategories.map(
                        (category) => (
                          <option
                            key={category}
                            value={category}
                          >
                            {category}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Stock Status
                    </label>

                    <select
                      value={foodStockStatus}
                      onChange={(e) =>
                        setFoodStockStatus(
                          e.target.value
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                    >
                      <option value="">
                        All Stock Status
                      </option>

                      <option value="IN_STOCK">
                        In Stock
                      </option>

                      <option value="LOW_STOCK">
                        Low Stock
                      </option>

                      <option value="OUT_OF_STOCK">
                        Out of Stock
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Expiry Status
                    </label>

                    <select
                      value={foodExpiryStatus}
                      onChange={(e) =>
                        setFoodExpiryStatus(
                          e.target.value
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                    >
                      <option value="">
                        All Expiry Status
                      </option>

                      <option value="VALID">
                        Valid
                      </option>

                      <option value="EXPIRING_SOON">
                        Expiring Soon
                      </option>

                      <option value="EXPIRED">
                        Expired
                      </option>
                    </select>
                  </div>

                </div>

                {foodHasFilters && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={clearFoodFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}

              </div>
            )}

          </div>

          {!filteredFoodStocks.length ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center">

              <div className="mb-3 text-4xl">
                {foodStocks.length === 0
                  ? "🍽️"
                  : "🔍"}
              </div>

              <h3 className="text-lg font-semibold text-slate-800">
                {foodStocks.length === 0
                  ? "No food stock found"
                  : "No food stock matches your filters"}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {foodStocks.length === 0
                  ? "Add food stock after configuring Food Items in Admin."
                  : "Try changing or clearing the selected filters."}
              </p></div>
          ) : (
            <>
              <div className="mb-4 text-sm text-slate-500">
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {filteredFoodStocks.length}
                </span>{" "}
                stock record
                {filteredFoodStocks.length !== 1
                  ? "s"
                  : ""}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">

                <table className="min-w-full text-sm">

                  <thead className="border-b border-slate-100 bg-slate-50">
                    <tr>
                      {[
                        "Food",
                        "Category",
                        "Quantity",
                        "Minimum",
                        "Unit",
                        "Expiration",
                        "Stock",
                        "Expiry",
                        "Actions",
                      ].map((header) => (
                        <th
                          key={header}
                          className="px-5 py-3 text-left font-medium text-slate-500"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredFoodStocks.map(
                      (stock) => {
                        const totalQuantity =
                          getFoodTotalQuantity(
                            stock.item
                          );

                        const stockStatus =
                          getStockStatus(
                            totalQuantity,
                            stock.minimum_quantity
                          );

                        const expiryStatus =
                          getExpiryStatus(
                            stock.expiration_date
                          );

                        return (
                          <tr
                            key={stock.id}
                            className="border-b border-slate-100 last:border-0"
                          >
                            <td className="px-5 py-4 font-medium text-slate-800">
                              {stock.food_name}
                            </td>

                            <td className="px-5 py-4 text-slate-600">
                              {stock.food_category}
                            </td>

                            <td className="px-5 py-4 text-slate-700">
                              {Number(
                                stock.quantity
                              ).toLocaleString()}
                            </td>

                            <td className="px-5 py-4 text-slate-700">
                              {Number(
                                stock.minimum_quantity
                              ).toLocaleString()}
                            </td>

                            <td className="px-5 py-4 text-slate-600">
                              {stock.food_unit}
                            </td>

                            <td className="px-5 py-4 text-slate-600">
                              {stock.expiration_date}
                            </td>

                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${getStockStatusStyle(
                                  stockStatus
                                )}`}
                              >
                                {getStockStatusLabel(
                                  stockStatus
                                )}
                              </span>
                            </td><td className="px-5 py-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${getExpiryStatusStyle(
                                  expiryStatus
                                )}`}
                              >
                                {getExpiryStatusLabel(
                                  expiryStatus
                                )}
                              </span>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex flex-wrap gap-2">

                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditFoodStockForm(
                                      stock
                                    )
                                  }
                                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setFoodMovementItem({
                                      id: stock.id,
                                      stockId: stock.id,
                                      food_name:
                                        stock.food_name,
                                      quantity:
                                        Number(
                                          stock.quantity
                                        ),
                                      food_unit:
                                        stock.food_unit,
                                    })
                                  }
                                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                  Movement
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setFoodStockToDelete(
                                      stock
                                    )
                                  }
                                  className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                                >
                                  Delete
                                </button>

                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>

                </table>

              </div>
            </>
          )}

        </section>
      </div>

      {/* ================= GENERAL INVENTORY FORM ================= */}

      {showInventoryForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">

            <h2 className="mb-1 text-xl font-bold text-slate-800">
              {editingInventory
                ? "Edit Inventory Item"
                : "Add Inventory Item"}
            </h2>

            <p className="mb-6 text-sm text-slate-500">
              Manage hotel inventory settings.
            </p>

            <div className="space-y-4"><input
                value={inventoryForm.name}
                onChange={(e) =>
                  setInventoryForm({
                    ...inventoryForm,
                    name: e.target.value,
                  })
                }
                placeholder="Item name"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <input
                value={inventoryForm.category}
                onChange={(e) =>
                  setInventoryForm({
                    ...inventoryForm,
                    category: e.target.value,
                  })
                }
                placeholder="Category"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <select
                value={inventoryForm.unit}
                onChange={(e) =>
                  setInventoryForm({
                    ...inventoryForm,
                    unit: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="PIECE">Piece</option>
                <option value="KG">Kilogram</option>
                <option value="LITER">Liter</option>
                <option value="BOX">Box</option>
              </select>

              {!editingInventory && (
                <input
                  type="number"
                  min="0"
                  value={inventoryForm.quantity}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      quantity: e.target.value,
                    })
                  }
                  placeholder="Initial Quantity"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              )}

              <input
                type="number"
                min="0"
                value={
                  inventoryForm.minimum_quantity
                }
                onChange={(e) =>
                  setInventoryForm({
                    ...inventoryForm,
                    minimum_quantity:
                      e.target.value,
                  })
                }
                placeholder="Minimum Quantity"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <textarea
                value={inventoryForm.description}
                onChange={(e) =>
                  setInventoryForm({
                    ...inventoryForm,
                    description: e.target.value,
                  })
                }
                placeholder="Description"
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <div className="flex justify-end gap-2">

                <button
                  type="button"
                  onClick={() => {
                    setShowInventoryForm(false);
                    resetInventoryForm();
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveInventoryItem}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
                >
                  Save
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* ================= FOOD STOCK FORM ================= */}

      {showFoodForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"><h2 className="mb-1 text-xl font-bold text-slate-800">
              {editingFoodStock
                ? "Edit Food Stock"
                : "Add Food Stock"}
            </h2>

            <p className="mb-6 text-sm text-slate-500">
              Add stock for a food item configured by Admin.
            </p>

            <div className="space-y-4">

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Food
                </label>

                <select
                  value={foodForm.item}
                  disabled={!!editingFoodStock}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      item: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:bg-slate-50"
                >
                  <option value="">
                    Select a food
                  </option>

                  {foodItems.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                    >
                      {item.food_name}
                    </option>
                  ))}
                </select>

                {!foodsLoading &&
                  foodItems.length === 0 && (
                    <p className="mt-1.5 text-xs text-red-500">
                      No Food Items configured by Admin.
                    </p>
                  )}
              </div>

              {getSelectedFoodItem() && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Category
                    </label>

                    <input
                      value={
                        getSelectedFoodItem()
                          ?.food_category ?? ""
                      }
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Unit
                    </label>

                    <input
                      value={
                        getSelectedFoodItem()
                          ?.food_unit ?? ""
                      }
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600">
                      Minimum Quantity
                    </label>

                    <input
                      value={Number(
                        getSelectedFoodItem()
                          ?.minimum_quantity ?? 0
                      ).toLocaleString()}
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600"
                    />
                  </div>
                </>
              )}

              {!editingFoodStock && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    Quantity
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    value={foodForm.quantity}
                    onChange={(e) =>
                      setFoodForm({
                        ...foodForm,quantity: e.target.value,
                      })
                    }
                    placeholder="Quantity"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  Expiration Date
                </label>

                <input
                  type="date"
                  value={foodForm.expiration_date}
                  onChange={(e) =>
                    setFoodForm({
                      ...foodForm,
                      expiration_date:
                        e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>

              <textarea
                value={foodForm.description}
                onChange={(e) =>
                  setFoodForm({
                    ...foodForm,
                    description: e.target.value,
                  })
                }
                placeholder="Description"
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <div className="flex justify-end gap-2">

                <button
                  type="button"
                  onClick={() => {
                    setShowFoodForm(false);
                    resetFoodForm();
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveFoodStock}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
                >
                  Save
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* ================= GENERAL MOVEMENT ================= */}

      {stockMovementItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

            <h2 className="mb-1 text-xl font-bold text-slate-800">
              Stock Movement
            </h2>

            <p className="mb-6 text-sm text-slate-500">
              {stockMovementItem.name} — Current stock:{" "}
              {stockMovementItem.quantity}{" "}
              {stockMovementItem.unit}
            </p>

            <div className="space-y-4">

              <select
                value={stockMovementType}
                onChange={(e) =>
                  setStockMovementType(
                    e.target.value as "IN" | "OUT"
                  )
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="IN">
                  Stock In
                </option>

                <option value="OUT">
                  Stock Out
                </option>
              </select>

              <input
                type="number"
                min="0.01"
                value={stockMovementQuantity}
                onChange={(e) =>
                  setStockMovementQuantity(
                    e.target.value
                  )
                }
                placeholder="Quantity"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <textarea
                value={stockMovementDescription}
                onChange={(e) =>setStockMovementDescription(
                    e.target.value
                  )
                }
                placeholder="Description"
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <div className="flex justify-end gap-2">

                <button
                  type="button"
                  onClick={() =>
                    setStockMovementItem(null)
                  }
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveStockMovement}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
                >
                  Save
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* ================= FOOD MOVEMENT ================= */}

      {foodMovementItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

            <h2 className="mb-1 text-xl font-bold text-slate-800">
              Food Stock Movement
            </h2>

            <p className="mb-6 text-sm text-slate-500">
              {foodMovementItem.food_name} —
              Current stock:{" "}
              {foodMovementItem.quantity}{" "}
              {foodMovementItem.food_unit}
            </p>

            <div className="space-y-4">

              <select
                value={foodMovementType}
                onChange={(e) =>
                  setFoodMovementType(
                    e.target.value as "IN" | "OUT"
                  )
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="IN">
                  Stock In
                </option>

                <option value="OUT">
                  Stock Out
                </option>
              </select>

              <input
                type="number"
                min="0.01"
                value={foodMovementQuantity}
                onChange={(e) =>
                  setFoodMovementQuantity(
                    e.target.value
                  )
                }
                placeholder="Quantity"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <textarea
                value={foodMovementDescription}
                onChange={(e) =>
                  setFoodMovementDescription(
                    e.target.value
                  )
                }
                placeholder="Description"
                rows={3}
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
              />

              <div className="flex justify-end gap-2">

                <button
                  type="button"
                  onClick={() =>
                    setFoodMovementItem(null)
                  }
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveFoodMovement}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
                >
                  Save
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE GENERAL ================= */}

      {inventoryItemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"><h2 className="mb-3 text-xl font-bold text-slate-800">
              Delete Inventory Item
            </h2>

            <p className="mb-6 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <strong>
                {inventoryItemToDelete.name}
              </strong>
              ?
            </p>

            <div className="flex justify-end gap-2">

              <button
                type="button"
                onClick={() =>
                  setInventoryItemToDelete(null)
                }
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={deleteInventoryItem}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
              >
                Delete
              </button>

            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE FOOD STOCK ================= */}

      {foodStockToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

            <h2 className="mb-3 text-xl font-bold text-slate-800">
              Delete Food Stock
            </h2>

            <p className="mb-6 text-sm text-slate-600">
              Are you sure you want to delete this{" "}
              <strong>
                {foodStockToDelete.food_name}
              </strong>{" "}
              stock record?
            </p>

            <div className="flex justify-end gap-2">

              <button
                type="button"
                onClick={() =>
                  setFoodStockToDelete(null)
                }
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={deleteFoodStock}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
              >
                Delete
              </button>

            </div>
          </div>
        </div>
      )}
{/* ================= ERROR MODAL ================= */}

{errorMessage && (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-800">
          Error
        </h2>

        <button
          type="button"
          onClick={() => setErrorMessage("")}
          className="text-xl text-slate-400 hover:text-slate-600"
        >
          ×
        </button>
      </div>

      <p className="mb-6 text-sm leading-6 text-slate-600">
        {errorMessage}
      </p>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setErrorMessage("")}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
        >
          OK
        </button>
      </div>

    </div>
  </div>
)}
    </main>
  );
}