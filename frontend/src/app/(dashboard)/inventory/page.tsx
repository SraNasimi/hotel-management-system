"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { jwtDecode } from "jwt-decode";

interface InventoryItem {
  id: number;
  name: string;
  category: string;
  quantity: number;
  minimum_quantity: number;
  unit: string;
  unit_price:number;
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
interface GeneralTask {
  id: number;
  title: string;
  description: string;
  room_number: string | null;
  asset: number | null;
  asset_name: string | null;
  skill: number | null;
  skill_name: string | null;
  assigned_to: number | null;
  assigned_to_name: string | null;
  priority: string;
  status: string;
  created_at: string;
  completed_at: string | null;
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
  const [saving, setSaving] = useState(false);

  const [inventoryFiltersOpen, setInventoryFiltersOpen] = useState(false);
  const [foodFiltersOpen, setFoodFiltersOpen] = useState(false);

  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategory, setInventoryCategory] = useState("");
  const [inventoryStatus, setInventoryStatus] = useState("");

  const [foodSearch, setFoodSearch] = useState("");
  const [foodCategory, setFoodCategory] = useState("");
  const [foodStockStatus, setFoodStockStatus] = useState("");
  const [foodExpiryStatus, setFoodExpiryStatus] = useState("");

   const [userRole, setUserRole] = useState("");
  const [generalTasks, setGeneralTasks] = useState<GeneralTask[]>([]);
const [tasksLoading, setTasksLoading] = useState(false);

  const [showFoodForm, setShowFoodForm] = useState(false);
// General inventory form states
const [showInventoryForm, setShowInventoryForm] = useState(false);

const [editingInventoryItem, setEditingInventoryItem] =
  useState<InventoryItem | null>(null);

const [inventoryItemToDelete, setInventoryItemToDelete] =
  useState<InventoryItem | null>(null);

const [inventoryForm, setInventoryForm] = useState({
  name: "",
  category: "",
  quantity: "0",
  minimum_quantity: "0",
  unit: "PIECE",
  unit_price: "0",
  description: "",
});
  const [editingFoodStock, setEditingFoodStock] = useState<FoodStock | null>(null);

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

  const [stockMovementType, setStockMovementType] = useState<"IN" | "OUT">("IN");
  const [foodMovementType, setFoodMovementType] = useState<"IN" | "OUT">("IN");

  const [stockMovementQuantity, setStockMovementQuantity] = useState("");
  const [foodMovementQuantity, setFoodMovementQuantity] = useState("");

  const [stockMovementDescription, setStockMovementDescription] = useState("");
  const [foodMovementDescription, setFoodMovementDescription] = useState("");


  const [foodStockToDelete, setFoodStockToDelete] = useState<FoodStock | null>(null);

  const [errorMessage, setErrorMessage] = useState("");

  const showError = (error: unknown, fallback: string) => {
    console.error(error);

    setErrorMessage(
      error instanceof Error && error.message.trim()
        ? error.message
        : fallback
    );

  };

  const loadInventory = useCallback(async () => {
    try {
      const data = await apiFetch("/inventory-items/");
      setInventoryItems(data.results ?? data);
    } catch (error) {
      showError(error, "Could not load inventory items.");
    } finally {
      setLoading(false);
    }
  }, []); 
  const loadFoods = useCallback(async () => {
    try {
      setFoodsLoading(true);
      const data = await apiFetch("/foods/");
      setFoods(data.results ?? data);
    } catch (error) {
      showError(error, "Could not load foods.");
    } finally {
      setFoodsLoading(false);
    }
  }, []);

  const loadFoodItems = useCallback(async () => {
    try {
      const data = await apiFetch("/food-items/");
      setFoodItems(data.results ?? data);
    } catch (error) {
      showError(error, "Could not load food items.");
    }
  }, []);

  const loadFoodStocks = useCallback(async () => {
    try {
      const data = await apiFetch("/food-stocks/");
      setFoodStocks(data.results ?? data);
    } catch (error) {
      showError(error, "Could not load food stock.");
    }
  }, []);

  useEffect(() => {
    void loadInventory();
    void loadFoodItems();
    void loadFoodStocks();
    void loadFoods();
  }, [loadInventory, loadFoodItems, loadFoodStocks, loadFoods]);


  const loadTasks = useCallback(async () => {
  if (userRole !== "INVENTORY") {
    setGeneralTasks([]);
    return;
  }

  try {
    setTasksLoading(true);

    const data = await apiFetch("/tasks/");

    const taskList: GeneralTask[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
        ? data.results
        : [];

    setGeneralTasks(
      taskList.filter(
        (task) =>
          task.status === "PENDING" ||
          task.status === "IN_PROGRESS" ||
          task.status === "COMPLETED" ||
          task.status === "CANCELLED"
      )
    );
  } catch (error) {
    showError(error, "Could not load inventory tasks.");
  } finally {
    setTasksLoading(false);
  }
}, [userRole]);

const handleStartTask = async (id: number) => {
  try {
    setErrorMessage("");

    await apiFetch(`/tasks/${id}/`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "IN_PROGRESS",
      }),
    });

    await loadTasks();
  } catch (error) {
    showError(error, "Could not start the task.");
  }
};

const handleCompleteTask = async (id: number) => {
  try {
    setErrorMessage("");

    await apiFetch(`/tasks/${id}/complete/`, {
      method: "POST",
    });

    await loadTasks();
  } catch (error) {
    showError(error, "Could not complete the task.");
  }
};
  // -------------------- Validation helpers --------------------

  const parseNonNegativeNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new Error("${fieldName} is required.");
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < 0) {
      throw new Error(`${ fieldName } must be a valid non - negative number.`);
    }

    return number;

  };

  const parsePositiveNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new Error("${fieldName} is required.");
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number <= 0) {
      throw new Error(`${ fieldName } must be greater than zero.`);
    }

    return number;

  };

  const validateRequiredText = (value: string, fieldName: string) => {
    if (!value.trim()) {
      throw new Error("${fieldName} is required.");
    }

    return value.trim();

  };

  // -------------------- Inventory status helpers --------------------

  const getStockStatus = (
    quantity: number,
    minimumQuantity: number
  ): StockStatus => {
    if (quantity <= 0) return "OUT_OF_STOCK";
    if (quantity <= minimumQuantity) return "LOW_STOCK";
    return "IN_STOCK";
  };

  const getStockStatusLabel = (status: StockStatus) => {
    switch (status) {
      case "IN_STOCK":
        return "In Stock";
      case "LOW_STOCK":
        return "Low Stock";
      case "OUT_OF_STOCK":
        return "Out of Stock";
    }
  };

  const getStockStatusClass = (status: StockStatus) => {
    switch (status) {
      case "IN_STOCK":
        return "bg-green-100 text-green-700";
      case "LOW_STOCK":
        return "bg-yellow-100 text-yellow-700";
      case "OUT_OF_STOCK":
        return "bg-red-100 text-red-700";
    }
  };

  // -------------------- Food expiry helpers --------------------

  const getExpiryStatus = (expirationDate: string): ExpiryStatus => {
    if (!expirationDate) return "VALID";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiryDate = new Date(`${ expirationDate }T00:00:00`);

    if (Number.isNaN(expiryDate.getTime())) {
      return "VALID";
    }

    expiryDate.setHours(0, 0, 0, 0);

    if (expiryDate < today) return "EXPIRED";

    const daysRemaining = Math.ceil(
      (expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysRemaining <= 3) return "EXPIRING_SOON";

    return "VALID";

  };

  const getExpiryStatusLabel = (status: ExpiryStatus) => {
    switch (status) {
      case "VALID":
        return "Valid";
      case "EXPIRING_SOON":
        return "Expiring Soon";
      case "EXPIRED":
        return "Expired";
    }
  };

  const getExpiryStatusClass = (status: ExpiryStatus) => {
    switch (status) {
      case "VALID":
        return "bg-green-100 text-green-700";
      case "EXPIRING_SOON":
        return "bg-yellow-100 text-yellow-700";
      case "EXPIRED":
        return "bg-red-100 text-red-700";
    }
  };

  const getFoodTotalQuantity = (foodItemId: number) => {
    return foodStocks
      .filter((stock) => stock.item === foodItemId)
      .reduce((total, stock) => total + Number(stock.quantity || 0), 0);
  };

// -------------------- General inventory form helpers --------------------

const resetInventoryForm = () => {
  setInventoryForm({
    name: "",
    category: "",
    quantity: "0",
    minimum_quantity: "0",
    unit: "PIECE",
    unit_price: "0",
    description: "",
  });

  setEditingInventoryItem(null);
};

const openAddInventoryForm = () => {
  setErrorMessage("");
  resetInventoryForm();
  setShowInventoryForm(true);
};

const openEditInventoryForm = (item: InventoryItem) => {
  setErrorMessage("");
  setEditingInventoryItem(item);

  setInventoryForm({
    name: item.name,
    category: item.category,
    quantity: String(item.quantity ?? 0),
    minimum_quantity: String(item.minimum_quantity ?? 0),
    unit: item.unit,
    unit_price: String(
      (item as InventoryItem & { unit_price?: number }).unit_price ?? 0
    ),
    description: item.description ?? "",
  });

  setShowInventoryForm(true);
};

const handleInventorySubmit = async (
  event: FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (saving) return;

  try {
    setErrorMessage("");

    const name = validateRequiredText(
      inventoryForm.name,
      "Item name"
    );

    const category = validateRequiredText(
      inventoryForm.category,
      "Category"
    );

    const quantity = parseNonNegativeNumber(
      inventoryForm.quantity,
      "Quantity"
    );

    const minimum_quantity = parseNonNegativeNumber(
      inventoryForm.minimum_quantity,
      "Minimum quantity"
    );

    const unit_price = parseNonNegativeNumber(
      inventoryForm.unit_price,
      "Unit price"
    );

    const payload = {
      name,
      category,
      quantity,
      minimum_quantity,
      unit: inventoryForm.unit,
      unit_price,
      description: inventoryForm.description.trim(),
    };

    setSaving(true);

    if (editingInventoryItem) {
      await apiFetch(
        `/inventory-items/${editingInventoryItem.id}/`,
        {
          method: "PUT",
          body: JSON.stringify(payload),
        }
      );
    } else {
      await apiFetch("/inventory-items/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    setShowInventoryForm(false);
    resetInventoryForm();

    await loadInventory();
  } catch (error) {
    showError(error, "Could not save the inventory item.");
  } finally {
    setSaving(false);
  }
};


  // -------------------- Food stock form helpers --------------------

  const resetFoodForm = () => {
    setFoodForm({
      item: "",
      quantity: "",
      expiration_date: "",
      description: "",
    });

    setEditingFoodStock(null);

  };

  const openAddFoodForm = () => {
    resetFoodForm();
    setErrorMessage("");
    setShowFoodForm(true);
  };

  const openEditFoodForm = (stock: FoodStock) => {
    setErrorMessage("");
    setEditingFoodStock(stock);

    setFoodForm({
      item: String(stock.item),
      quantity: String(stock.quantity ?? 0),
      expiration_date: stock.expiration_date ?? "",
      description: stock.description ?? "",
    });

    setShowFoodForm(true);

  };

  const handleFoodSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (saving) return;

    try {
      setErrorMessage("");

      const expirationDate = validateRequiredText(
        foodForm.expiration_date,
        "Expiration date"
      );

      if (!/^\d{4}-\d{2}-\d{2}$/.test(expirationDate)) {
        throw new Error("Please enter a valid expiration date.");
      }

      const payload: Record<string, unknown> = {
        expiration_date: expirationDate,
        description: foodForm.description.trim(),
      };

      if (editingFoodStock) {
        setSaving(true);

        await apiFetch(`/food-stocks/${ editingFoodStock.id } /`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        const item = parsePositiveNumber(foodForm.item, "Food item");
        const quantity = parsePositiveNumber(
          foodForm.quantity,
          "Quantity"
        );

        payload.item = item;
        payload.quantity = quantity;

        setSaving(true);

        await apiFetch("/food-stocks/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowFoodForm(false);
      resetFoodForm();

      await Promise.all([loadFoodItems(), loadFoodStocks()]);
    } catch (error) {
      showError(error, "Could not save the food stock.");
    } finally {
      setSaving(false);
    }

  };// -------------------- Stock movement helpers --------------------

  const openStockMovement = (item: InventoryItem) => {
    setErrorMessage("");
    setStockMovementItem({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
    });
    setStockMovementType("IN");
    setStockMovementQuantity("");
    setStockMovementDescription("");
  };

  const handleStockMovementSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (saving || !stockMovementItem) return;

    try {
      setErrorMessage("");

      const quantity = parsePositiveNumber(
        stockMovementQuantity,
        "Quantity"
      );

      setSaving(true);

      await apiFetch("/stock-movements/", {
        method: "POST",
        body: JSON.stringify({
          item: stockMovementItem.id,
          movement_type: stockMovementType,
          quantity,
          description: stockMovementDescription.trim(),
        }),
      });

      setStockMovementItem(null);
      setStockMovementQuantity("");
      setStockMovementDescription("");

      await loadInventory();
    } catch (error) {
      showError(error, "Could not record the stock movement.");
    } finally {
      setSaving(false);
    }
  };

  const openFoodMovement = (stock: FoodStock) => {
    setErrorMessage("");

    setFoodMovementItem({
      id: stock.id,
      stockId: stock.id,
      food_name: stock.food_name,
      quantity: stock.quantity,
      food_unit: stock.food_unit,
    });

    setFoodMovementType("IN");
    setFoodMovementQuantity("");
    setFoodMovementDescription("");
  };

  const handleFoodMovementSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (saving || !foodMovementItem) return;

    try {
      setErrorMessage("");

      const quantity = parsePositiveNumber(
        foodMovementQuantity,
        "Quantity"
      );

      setSaving(true);

      await apiFetch("/food-stock-movements/", {
        method: "POST",
        body: JSON.stringify({
          stock: foodMovementItem.stockId,
          movement_type: foodMovementType,
          quantity,
          description: foodMovementDescription.trim(),
        }),
      });

      setFoodMovementItem(null);
      setFoodMovementQuantity("");
      setFoodMovementDescription("");

      await Promise.all([loadFoodStocks(), loadFoodItems()]);
    } catch (error) {
      showError(error, "Could not record the food stock movement.");
    } finally {
      setSaving(false);
    }
  };

  // -------------------- Delete helpers --------------------
const handleDeleteInventoryItem = async () => {
  if (saving || !inventoryItemToDelete) return;

  try {
    setErrorMessage("");
    setSaving(true);

    await apiFetch(
      `/inventory-items/${inventoryItemToDelete.id}/`,
      {
        method: "DELETE",
      }
    );

    setInventoryItemToDelete(null);

    await loadInventory();
  } catch (error) {
    showError(
      error,
      "Could not delete the inventory item."
    );
  } finally {
    setSaving(false);
  }
};

  const handleDeleteFoodStock = async () => {
    if (saving || !foodStockToDelete) return;

    try {
      setErrorMessage("");
      setSaving(true);

      await apiFetch(`/food-stocks/${ foodStockToDelete.id } /`, {
        method: "DELETE",
      });

      setFoodStockToDelete(null);

      await Promise.all([loadFoodStocks(), loadFoodItems()]);
    } catch (error) {
      showError(error, "Could not delete the food stock.");
    } finally {
      setSaving(false);
    }
  };

  // -------------------- Filter helpers --------------------

  const inventoryCategories = useMemo(
    () =>
      Array.from(
        new Set(
          inventoryItems
            .map((item) => item.category)
            .filter((category) => Boolean(category))
        )
      ).sort(),
    [inventoryItems]
  );

  const filteredInventoryItems = useMemo(() => {
    return inventoryItems.filter((item) => {
      const search = inventorySearch.trim().toLowerCase(); const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search);

      const matchesCategory =
        !inventoryCategory || item.category === inventoryCategory;

      const status = getStockStatus(
        Number(item.quantity),
        Number(item.minimum_quantity)
      );

      const matchesStatus = !inventoryStatus || status === inventoryStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [
    inventoryItems,
    inventorySearch,
    inventoryCategory,
    inventoryStatus,
  ]);

  const foodCategories = useMemo(
    () =>
      Array.from(
        new Set(
          foodStocks
            .map((stock) => stock.food_category)
            .filter((category) => Boolean(category))
        )
      ).sort(),
    [foodStocks]
  );

  const filteredFoodStocks = useMemo(() => {
    return foodStocks.filter((stock) => {
      const search = foodSearch.trim().toLowerCase();

      const matchesSearch =
        !search ||
        stock.food_name.toLowerCase().includes(search) ||
        stock.food_category.toLowerCase().includes(search);

      const matchesCategory =
        !foodCategory || stock.food_category === foodCategory;

      const totalQuantity = getFoodTotalQuantity(stock.item);

      const status = getStockStatus(
        totalQuantity,
        Number(stock.minimum_quantity)
      );

      const matchesStockStatus =
        !foodStockStatus || status === foodStockStatus;

      const expiryStatus = getExpiryStatus(stock.expiration_date);

      const matchesExpiryStatus =
        !foodExpiryStatus || expiryStatus === foodExpiryStatus;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStockStatus &&
        matchesExpiryStatus
      );
    });
  }, [
    foodStocks,
    foodItems,
    foodSearch,
    foodCategory,
    foodStockStatus,
    foodExpiryStatus,
  ]);

  const clearInventoryFilters = () => {
    setInventorySearch("");
    setInventoryCategory("");
    setInventoryStatus("");
  };

  const clearFoodFilters = () => {
    setFoodSearch("");
    setFoodCategory("");
    setFoodStockStatus("");
    setFoodExpiryStatus("");
  };

  

 

useEffect(() => {
  const token = localStorage.getItem("access_token");

  if (!token) return;

  try {
    const decoded = jwtDecode<{ role?: string }>(token);
    setUserRole(decoded.role ?? "");
  } catch {
    setUserRole("");
  }
}, []);
useEffect(() => {
  if (userRole === "INVENTORY") {
    void loadTasks();
  }
}, [userRole, loadTasks]);
  // -------------------- Loading screen --------------------

  if (loading && foodsLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
          <p className="mt-4 text-sm text-gray-500">
            Loading inventory...
          </p>
        </div>
      </div>
    );
  }// -------------------- Main page --------------------

  return (
    <div className="space-y-8 p-4 sm:p-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage hotel supplies, food stock, and expiration dates.
          </p>
        </div>

      <div className="flex flex-wrap gap-2">
  {userRole === "MANAGER" && (
    <button
      type="button"
      onClick={openAddInventoryForm}
      className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
    >
      + Add Inventory Item
    </button>
  )}

  <button
    type="button"
    onClick={openAddFoodForm}
    className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
  >
    + Add Food Stock
  </button>
</div>
      </div>

      {/* Inventory summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Inventory Items</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">
            {inventoryItems.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Low Stock Items</p>
          <p className="mt-2 text-3xl font-bold text-yellow-600">
            {
              inventoryItems.filter(
                (item) =>
                  getStockStatus(
                    Number(item.quantity),
                    Number(item.minimum_quantity)
                  ) === "LOW_STOCK"
              ).length
            }
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Out of Stock</p>
          <p className="mt-2 text-3xl font-bold text-red-600">
            {
              inventoryItems.filter(
                (item) =>
                  getStockStatus(
                    Number(item.quantity),
                    Number(item.minimum_quantity)
                  ) === "OUT_OF_STOCK"
              ).length
            }
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Food Stock Batches</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {foodStocks.length}
          </p>
        </div>
      </div>

      {userRole === "INVENTORY" && (
  <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
    <div className="border-b border-gray-200 p-5">
      <h2 className="text-lg font-bold text-gray-900">
        My Tasks
      </h2>

      <p className="mt-1 text-sm text-gray-500">
        Tasks assigned to the inventory team.
      </p>
    </div>

    {tasksLoading ? (
      <p className="p-5 text-sm text-gray-500">
        Loading tasks...
      </p>
    ) : generalTasks.length === 0 ? (
      <p className="p-5 text-sm text-gray-500">
        No inventory tasks found.
      </p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-5 py-4">Task</th>
              <th className="px-5 py-4">Room</th>
              <th className="px-5 py-4">Priority</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {generalTasks.map((task) => (
              <tr key={task.id} className="hover:bg-gray-50">
                <td className="px-5 py-4">
                  <p className="font-semibold text-gray-900">
                    {task.title}
                  </p>

                  {task.description && (
                    <p className="mt-1 max-w-xs text-xs text-gray-500">
                      {task.description}
                    </p>
                  )}
                </td>

                <td className="px-5 py-4 text-gray-600">
                  {task.room_number
                    ? `Room ${task.room_number}`
                    : "-"}
                </td>
                <td className="px-5 py-4">
                  {task.priority}
                </td>

                <td className="px-5 py-4">
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                    {task.status}
                  </span>
                </td>

                <td className="px-5 py-4">
                  {task.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => void handleStartTask(task.id)}
                      className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Start
                    </button>
                  )}

                  {task.status === "IN_PROGRESS" && (
                    <button
                      type="button"
                      onClick={() => void handleCompleteTask(task.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      Complete
                    </button>
                  )}

                  {(task.status === "COMPLETED" ||
                    task.status === "CANCELLED") && (
                    <span className="text-xs text-gray-500">
                      No actions
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
)}

      {/* ==================== General inventory ==================== */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              General Inventory
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Supplies, equipment, and other hotel inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setInventoryFiltersOpen((open) => !open)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {inventoryFiltersOpen ? "Hide Filters" : "Show Filters"}
          </button>
        </div>

        {/* Inventory filters */}
        {inventoryFiltersOpen && (<div className="grid grid-cols-1 gap-3 border-b border-gray-200 bg-gray-50 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={inventorySearch}
              onChange={(event) => setInventorySearch(event.target.value)}
              placeholder="Search name or category..."
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            <select
              value={inventoryCategory}
              onChange={(event) => setInventoryCategory(event.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All Categories</option>
              {inventoryCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={inventoryStatus}
              onChange={(event) => setInventoryStatus(event.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All Stock Statuses</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>

            <button
              type="button"
              onClick={clearInventoryFilters}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white"
            >
              Clear Filters
            </button>
          </div>
        )}

        {/* Inventory table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">Item</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Quantity</th>
                <th className="px-5 py-4">Minimum</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredInventoryItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No inventory items found.
                  </td>
                </tr>
              ) : (
                filteredInventoryItems.map((item) => {
                  const status = getStockStatus(
                    Number(item.quantity),
                    Number(item.minimum_quantity)
                  );

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                            {item.description}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {item.category}
                      </td>

                      <td className="px-5 py-4 font-medium text-gray-900">
                        {item.quantity} {item.unit}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {item.minimum_quantity} {item.unit}
                      </td><td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStockStatusClass(status)}`}
                        >
                          {getStockStatusLabel(status)}
                        </span>
                      </td>

                      <td className="px-5 py-4">
  <div className="flex flex-wrap gap-2">
    <button
      type="button"
      onClick={() => openStockMovement(item)}
      className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
    >
      Stock In/Out
    </button>

    {userRole === "MANAGER" && (
      <button
        type="button"
        onClick={() => openEditInventoryForm(item)}
        className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
      >
        Edit
      </button>
    )}

    {userRole === "MANAGER" && (
      <button
        type="button"
        onClick={() => {
          setErrorMessage("");
          setInventoryItemToDelete(item);
        }}
        className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
      >
        Delete
      </button>
    )}
  </div>
</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
          Showing {filteredInventoryItems.length} of {inventoryItems.length} items
        </div>
      </section >

    {/* ==================== Food inventory ==================== */ }
    < section className = "overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm" >
      <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Food Inventory
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Monitor food quantities, stock levels, and expiration dates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFoodFiltersOpen((open) => !open)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {foodFiltersOpen ? "Hide Filters" : "Show Filters"}
        </button>
      </div>

  {/* Food filters */ }
  {
    foodFiltersOpen && (
      <div className="grid grid-cols-1 gap-3 border-b border-gray-200 bg-gray-50 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="text"
          value={foodSearch}
          onChange={(event) => setFoodSearch(event.target.value)}
          placeholder="Search food..."
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
        />

        <select
          value={foodCategory}
          onChange={(event) => setFoodCategory(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
        >
          <option value="">All Categories</option>
          {foodCategories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select><select
          value={foodStockStatus}
          onChange={(event) => setFoodStockStatus(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
        >
          <option value="">All Stock Statuses</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>

        <select
          value={foodExpiryStatus}
          onChange={(event) => setFoodExpiryStatus(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
        >
          <option value="">All Expiry Statuses</option>
          <option value="VALID">Valid</option>
          <option value="EXPIRING_SOON">Expiring Soon</option>
          <option value="EXPIRED">Expired</option>
        </select>

        <button
          type="button"
          onClick={clearFoodFilters}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white"
        >
          Clear Filters
        </button>
      </div>
    )
  }

  {/* Food stock table */ }
  <div className="overflow-x-auto">
    <table className="w-full min-w-[1050px] text-left text-sm">
      <thead className="bg-gray-50 text-xs uppercase text-gray-500">
        <tr>
          <th className="px-5 py-4">Food</th>
          <th className="px-5 py-4">Category</th>
          <th className="px-5 py-4">Batch Quantity</th>
          <th className="px-5 py-4">Total Quantity</th>
          <th className="px-5 py-4">Expiration Date</th>
          <th className="px-5 py-4">Expiry Status</th>
          <th className="px-5 py-4">Actions</th>
        </tr>
      </thead>

      <tbody className="divide-y divide-gray-100">
        {filteredFoodStocks.length === 0 ? (
          <tr>
            <td
              colSpan={7}
              className="px-5 py-10 text-center text-gray-500"
            >
              No food stock records found.
            </td>
          </tr>
        ) : (
          filteredFoodStocks.map((stock) => {
            const expiryStatus = getExpiryStatus(
              stock.expiration_date
            );

            const totalQuantity = getFoodTotalQuantity(stock.item);

            const stockStatus = getStockStatus(
              totalQuantity,
              Number(stock.minimum_quantity)
            );

            return (
                    <tr key={stock.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          {stock.food_name}
                        </p>
                        {stock.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                            {stock.description}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {stock.food_category}
                      </td>

                      <td className="px-5 py-4 text-gray-900">
                        {stock.quantity} {stock.food_unit}
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-medium text-gray-900">{totalQuantity} {stock.food_unit}
                        </div>
                        <span
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getStockStatusClass(stockStatus)}`}
                        >
                          {getStockStatusLabel(stockStatus)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {stock.expiration_date || "—"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getExpiryStatusClass(expiryStatus)}`}
                        >
                          {getExpiryStatusLabel(expiryStatus)}
                        </span>
                      </td>

      <td className="px-5 py-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openFoodMovement(stock)}
            className="rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            Stock In/Out
          </button>

         {userRole === "MANAGER" && (
  <button
    type="button"
    onClick={() => openEditFoodForm(stock)}
    className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
  >
    Edit
  </button>
)}

          {userRole === "MANAGER" && (
  <button
    type="button"
    onClick={() => {
      setErrorMessage("");
      setFoodStockToDelete(stock);
    }}
    className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
  >
    Delete
  </button>
)}
        </div>
      </td>
    </tr>
    );
                })
              )}
  </tbody>
          </table >
        </div >

    <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
      Showing {filteredFoodStocks.length} of {foodStocks.length} food stock records
    </div>
      </section >

    {/* Form and confirmation modals are added in Part 5. */ }
    {/* ==================== Inventory form modal ==================== */ }
  {showInventoryForm && userRole === "MANAGER" && (
  <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
    <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-gray-200 p-5">
        <h2 className="text-lg font-bold text-gray-900">
          {editingInventoryItem
            ? "Edit Inventory Item"
            : "Add Inventory Item"}
        </h2>

        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setShowInventoryForm(false);
            resetInventoryForm();
          }}
          className="rounded-lg px-3 py-1 text-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50"
        >
          ×
        </button>
      </div>

      <form onSubmit={handleInventorySubmit} className="space-y-4 p-5">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Item Name *
          </label>
          <input
            required
            maxLength={200}
            value={inventoryForm.name}
            onChange={(event) =>
              setInventoryForm((form) => ({
                ...form,
                name: event.target.value,
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Category *
          </label>
          <input
            required
            maxLength={100}
            value={inventoryForm.category}
            onChange={(event) =>
              setInventoryForm((form) => ({
                ...form,
                category: event.target.value,
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Quantity *
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={inventoryForm.quantity}
              onChange={(event) =>
                setInventoryForm((form) => ({
                  ...form,
                  quantity: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Minimum Quantity *
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={inventoryForm.minimum_quantity}
              onChange={(event) =>
                setInventoryForm((form) => ({
                  ...form,
                  minimum_quantity: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Unit *
          </label>
          <select
            required
            value={inventoryForm.unit}
            onChange={(event) =>
              setInventoryForm((form) => ({
                ...form,
                unit: event.target.value,
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500">
            <option value="PIECE">Piece</option>
            <option value="BOX">Box</option>
            <option value="KG">Kilogram</option>
            <option value="LITER">Liter</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Unit Price *
          </label>
          <input
            type="number"
            required
            min="0"
            step="1"
            value={inventoryForm.unit_price}
            onChange={(event) =>
              setInventoryForm((form) => ({
                ...form,
                unit_price: event.target.value,
              }))
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Description
          </label>
          <textarea
            rows={3}
            value={inventoryForm.description}
            onChange={(event) =>
              setInventoryForm((form) => ({
                ...form,
                description: event.target.value,
              }))
            }
            className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
            placeholder="Optional details..."
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setShowInventoryForm(false);
              resetInventoryForm();
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingInventoryItem
                ? "Save Changes"
                : "Add Item"}
          </button>
        </div>
      </form>
    </div>
  </div>
)}

  {/* ==================== Food stock form modal ==================== */ }
  {
    showFoodForm && (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
        <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-200 p-5">
            <h2 className="text-lg font-bold text-gray-900">
              {editingFoodStock ? "Edit Food Stock" : "Add Food Stock"}
            </h2>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowFoodForm(false);
                resetFoodForm();
              }}
              className="rounded-lg px-3 py-1 text-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50"
            >
              ×
            </button>
          </div><form onSubmit={handleFoodSubmit} className="space-y-4 p-5">
            {!editingFoodStock && (
              <>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Food Item *
                  </label>

                  <select
                    required
                    value={foodForm.item}
                    onChange={(event) =>
                      setFoodForm((form) => ({
                        ...form,
                        item: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-emerald-500"
                  >
                    <option value="">Select a food item</option>
                    {foodItems.map((item) => (
  <option key={item.id} value={item.id}>
    {item.food_name} — {item.food_category}
  </option>
))}
                  </select>

                  {foods.length === 0 && (
                    <p className="mt-1 text-xs text-amber-600">
                      No food items are available. Create a food item first.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={foodForm.quantity}
                    onChange={(event) =>
                      setFoodForm((form) => ({
                        ...form,
                        quantity: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-emerald-500"
                  />
                </div>
              </>
            )}

            {editingFoodStock && (
              <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                <p>
                  <span className="font-semibold">Food:</span>{" "}
                  {editingFoodStock.food_name}
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Batch quantity:</span>{" "}
                  {editingFoodStock.quantity} {editingFoodStock.food_unit}
                </p>
                <p className="mt-1 text-xs">
                  Food item and quantity cannot be changed in this form.
                </p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Expiration Date *
              </label>
              <input
                type="date"
                required
                value={foodForm.expiration_date}
                onChange={(event) =>
                  setFoodForm((form) => ({
                    ...form,
                    expiration_date: event.target.value,
                  }))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows={3}
                value={foodForm.description} onChange={(event) =>
                  setFoodForm((form) => ({
                    ...form,
                    description: event.target.value,
                  }))
                }
                className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-emerald-500"
                placeholder="Optional details..."
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowFoodForm(false);
                  resetFoodForm();
                }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || (!editingFoodStock && foods.length === 0)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : editingFoodStock ? "Save Changes" : "Add Food Stock"}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  {/* ==================== General stock movement modal ==================== */ }
  {
    stockMovementItem && (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
        <div className="my-auto w-full max-w-md rounded-2xl bg-white shadow-xl">
          <div className="border-b border-gray-200 p-5">
            <h2 className="text-lg font-bold text-gray-900">
              Stock In / Out
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {stockMovementItem.name} — Current quantity:{" "}
              {stockMovementItem.quantity} {stockMovementItem.unit}
            </p>
          </div>

          <form onSubmit={handleStockMovementSubmit} className="space-y-4 p-5">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Movement Type *
              </label>
              <select
                value={stockMovementType}
                onChange={(event) =>
                  setStockMovementType(event.target.value as "IN" | "OUT")
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="IN">Stock In</option>
                <option value="OUT">Stock Out</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Quantity *
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={stockMovementQuantity}
                onChange={(event) => setStockMovementQuantity(event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows={2}
                value={stockMovementDescription}
                onChange={(event) =>
                  setStockMovementDescription(event.target.value)
                }
                className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div><div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setStockMovementItem(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Processing..." : "Confirm Movement"}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  {/* ==================== Food stock movement modal ==================== */ }
  {
    foodMovementItem && (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
        <div className="my-auto w-full max-w-md rounded-2xl bg-white shadow-xl">
          <div className="border-b border-gray-200 p-5">
            <h2 className="text-lg font-bold text-gray-900">
              Food Stock In / Out
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {foodMovementItem.food_name} — Current batch quantity:{" "}
              {foodMovementItem.quantity} {foodMovementItem.food_unit}
            </p>
          </div>

          <form onSubmit={handleFoodMovementSubmit} className="space-y-4 p-5">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Movement Type *
              </label>
              <select
                value={foodMovementType}
                onChange={(event) =>
                  setFoodMovementType(event.target.value as "IN" | "OUT")
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="IN">Stock In</option>
                <option value="OUT">Stock Out</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Quantity *
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={foodMovementQuantity}
                onChange={(event) => setFoodMovementQuantity(event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows={2}
                value={foodMovementDescription}
                onChange={(event) =>
                  setFoodMovementDescription(event.target.value)
                }
                className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setFoodMovementItem(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button><button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Processing..." : "Confirm Movement"}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  {/* ==================== Delete inventory confirmation ==================== */ }
  {inventoryItemToDelete && userRole === "MANAGER" && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
      <h2 className="text-lg font-bold text-gray-900">
        Delete Inventory Item?
      </h2>

      <p className="mt-3 text-sm text-gray-600">
        Are you sure you want to delete{" "}
        <span className="font-semibold text-gray-900">
          {inventoryItemToDelete.name}
        </span>
        ?
      </p>

      <p className="mt-2 text-sm text-red-600">
        Make sure this item has no stock movement history before deleting it.
      </p>

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          disabled={saving}
          onClick={() => setInventoryItemToDelete(null)}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={handleDeleteInventoryItem}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  </div>
)}

  {/* ==================== Delete food stock confirmation ==================== */ }
  {
    foodStockToDelete && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h2 className="text-lg font-bold text-gray-900">
            Delete Food Stock?
          </h2>

          <p className="mt-3 text-sm text-gray-600">
            Are you sure you want to delete the stock record for{" "}
            <span className="font-semibold text-gray-900">
              {foodStockToDelete.food_name}
            </span>
            ?
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => setFoodStockToDelete(null)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleDeleteFoodStock}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </div>
    )
  }

  {/* ==================== Error modal ==================== */ }
  {
    errorMessage && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
        <div
          role="alertdialog" aria-modal="true"
          aria-labelledby="inventory-error-title"
          className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-xl text-red-600">
              !
            </div>

            <div className="min-w-0 flex-1">
              <h2
                id="inventory-error-title"
                className="text-lg font-bold text-gray-900"
              >
                Something went wrong
              </h2>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-600">
                {errorMessage}
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setErrorMessage("")}
              className="rounded-lg bg-gray-900 px-5 py-2 text-sm font-semibold text-white hover:bg-gray-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )
  }
    </div >
  );
}