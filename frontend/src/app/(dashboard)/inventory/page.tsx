"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { apiFetch } from "@/lib/api";
import { jwtDecode } from "jwt-decode";
import { useGlobalError } from "@/components/GlobalErrorProvider";

// ==================== Types ====================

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
  has_movements: boolean;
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

// Separate validation errors from API/server errors.
class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";
// ==================== Component ====================

export default function InventoryPage() {
  const { showGlobalError } = useGlobalError();

  // ==================== Data ====================

  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [foodStocks, setFoodStocks] = useState<FoodStock[]>([]);
  const [foods, setFoods] = useState<FoodMaster[]>([]);

  // ==================== Loading and saving ====================

  const [loading, setLoading] = useState(true);
  const [foodsLoading, setFoodsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tasksLoading, setTasksLoading] = useState(false);

  // ==================== Filters ====================

  const [inventoryFiltersOpen, setInventoryFiltersOpen] = useState(false);
  const [foodFiltersOpen, setFoodFiltersOpen] = useState(false);

  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategory, setInventoryCategory] = useState("");
  const [inventoryStatus, setInventoryStatus] = useState("");

  const [foodSearch, setFoodSearch] = useState("");
  const [foodCategory, setFoodCategory] = useState("");
  const [foodStockStatus, setFoodStockStatus] = useState("");
  const [foodExpiryStatus, setFoodExpiryStatus] = useState("");
  const [inventoryTab, setInventoryTab] = useState<"ACTIVE" | "HISTORY">(
    "ACTIVE",
  );
  const [foodTab, setFoodTab] = useState<"ACTIVE" | "HISTORY">("ACTIVE");

  // اعمال فیلتر موجودی کم هنگام ورود از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedStatus = params.get("inventory_status");

    if (requestedStatus === "LOW_STOCK") {
      setInventoryStatus("LOW_STOCK");
      setInventoryFiltersOpen(true);

      setFoodStockStatus("LOW_STOCK");
      setFoodFiltersOpen(true);
    }
  }, []);

  // ==================== User and tasks ====================

  const [userRole, setUserRole] = useState("");
  const [generalTasks, setGeneralTasks] = useState<GeneralTask[]>([]);
  const [taskSearch, setTaskSearch] = useState("");
  const [taskPriorityFilter, setTaskPriorityFilter] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("");
  const [taskTab, setTaskTab] = useState<"ACTIVE" | "HISTORY">("ACTIVE");
  const [taskFiltersOpen, setTaskFiltersOpen] = useState(false);

  // ==================== General inventory form ====================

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

  // ==================== Food stock form ====================

  const [showFoodForm, setShowFoodForm] = useState(false);

  const [editingFoodStock, setEditingFoodStock] = useState<FoodStock | null>(
    null,
  );

  const [foodForm, setFoodForm] = useState({
    item: "",
    quantity: "",
    expiration_date: "",
    description: "",
  });

  const [foodStockToDelete, setFoodStockToDelete] = useState<FoodStock | null>(
    null,
  );

  // ==================== General stock movement ====================

  const [stockMovementItem, setStockMovementItem] =
    useState<StockMovementItem | null>(null);

  const [stockMovementType, setStockMovementType] = useState<"IN" | "OUT">(
    "IN",
  );

  const [stockMovementQuantity, setStockMovementQuantity] = useState("");
  const [stockMovementDescription, setStockMovementDescription] = useState("");

  // ==================== Food stock movement ====================

  const [foodMovementItem, setFoodMovementItem] =
    useState<FoodMovementItem | null>(null);

  const [foodMovementType, setFoodMovementType] = useState<"IN" | "OUT">("IN");

  const [foodMovementQuantity, setFoodMovementQuantity] = useState("");
  const [foodMovementDescription, setFoodMovementDescription] = useState("");

  // Local modal is reserved for form validation errors.
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ==================== Error handling ====================

  const showError = useCallback(
    (error: unknown, fallback: string) => {
      console.error(error);

      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : fallback;

      showGlobalError(message);
    },
    [showGlobalError],
  );

  const handleFormError = useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ValidationError) {
        setErrorMessage(error.message);
        return;
      }

      showError(error, fallback);
    },
    [showError],
  );

  // ==================== Data loading ====================

  const loadInventory = useCallback(async () => {
    try {
      const data = await apiFetch("/inventory-items/");

      setInventoryItems(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(error, "Could not load inventory items.");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const loadFoods = useCallback(async () => {
    try {
      setFoodsLoading(true);

      const data = await apiFetch("/foods/");

      setFoods(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(error, "Could not load foods.");
    } finally {
      setFoodsLoading(false);
    }
  }, [showError]);

  const loadFoodItems = useCallback(async () => {
    try {
      const data = await apiFetch("/food-items/");

      setFoodItems(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(error, "Could not load food items.");
    }
  }, [showError]);

  const loadFoodStocks = useCallback(async () => {
    try {
      const data = await apiFetch("/food-stocks/");

      setFoodStocks(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(error, "Could not load food stock.");
    }
  }, [showError]);

  useEffect(() => {
    void loadInventory();
    void loadFoodItems();
    void loadFoodStocks();
    void loadFoods();
  }, [loadInventory, loadFoodItems, loadFoodStocks, loadFoods]);

  // ==================== Task loading ====================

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
            task.status === "CANCELLED",
        ),
      );
    } catch (error) {
      showError(error, "Could not load inventory tasks.");
    } finally {
      setTasksLoading(false);
    }
  }, [userRole, showError]);

  const filteredGeneralTasks = generalTasks.filter((task) => {
    const matchesTab =
      taskTab === "ACTIVE"
        ? task.status === "PENDING" || task.status === "IN_PROGRESS"
        : task.status === "COMPLETED" || task.status === "CANCELLED";

    const searchTerm = taskSearch.trim().toLowerCase();

    const matchesSearch =
      !searchTerm ||
      [
        task.title,
        task.description,
        task.room_number ?? "",
        task.assigned_to_name ?? "",
      ].some((value) => value.toLowerCase().includes(searchTerm));

    const matchesPriority =
      !taskPriorityFilter || task.priority === taskPriorityFilter;

    const matchesStatus = !taskStatusFilter || task.status === taskStatusFilter;

    return matchesTab && matchesSearch && matchesPriority && matchesStatus;
  });

  const handleStartTask = async (id: number) => {
    try {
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
      await apiFetch(`/tasks/${id}/complete/`, {
        method: "POST",
      });

      await loadTasks();
    } catch (error) {
      showError(error, "Could not complete the task.");
    }
  };

  // ==================== Validation helpers ====================

  const parseNonNegativeNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new ValidationError(`${fieldName} is required.`);
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < 0) {
      throw new ValidationError(
        `${fieldName} must be a valid non-negative number.`,
      );
    }

    return number;
  };

  const parsePositiveNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new ValidationError(`${fieldName} is required.`);
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number <= 0) {
      throw new ValidationError(`${fieldName} must be greater than zero.`);
    }

    return number;
  };

  const validateRequiredText = (value: string, fieldName: string) => {
    if (!value.trim()) {
      throw new ValidationError(`${fieldName} is required.`);
    }

    return value.trim();
  };

  // ==================== Inventory status helpers ====================

  const getStockStatus = (
    quantity: number,
    minimumQuantity: number,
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

  // ==================== Food expiry helpers ====================

  const getExpiryStatus = (expirationDate: string): ExpiryStatus => {
    if (!expirationDate) return "VALID";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiryDate = new Date(`${expirationDate}T00:00:00`);

    if (Number.isNaN(expiryDate.getTime())) {
      return "VALID";
    }

    expiryDate.setHours(0, 0, 0, 0);

    if (expiryDate < today) return "EXPIRED";

    const daysRemaining = Math.ceil(
      (expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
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
  }; // ==================== User role ====================

  useEffect(() => {
    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        setUserRole("");
        return;
      }

      const decoded = jwtDecode<{ role?: string }>(token);
      setUserRole(decoded.role ?? "");
    } catch (error) {
      console.error("Could not decode the access token:", error);
      setUserRole("");
    }
  }, []);

  useEffect(() => {
    if (userRole) {
      void loadTasks();
    }
  }, [userRole, loadTasks]);

  // ==================== Categories ====================

  const inventoryCategories = useMemo(() => {
    return Array.from(
      new Set(inventoryItems.map((item) => item.category).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
  }, [inventoryItems]);

  const foodCategories = useMemo(() => {
    return Array.from(
      new Set(foodStocks.map((stock) => stock.food_category).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
  }, [foodStocks]);

  // ==================== Filtered inventory ====================

  const filteredInventoryItems = useMemo(() => {
    const search = inventorySearch.trim().toLowerCase();

    return inventoryItems.filter((item) => {
      const matchesSearch =
        !search ||
        [item.name, item.category, item.description ?? ""].some((value) =>
          value.toLowerCase().includes(search),
        );

      const matchesCategory =
        !inventoryCategory || item.category === inventoryCategory;

      const status = getStockStatus(
        Number(item.quantity),
        Number(item.minimum_quantity),
      );

      const matchesStatus = !inventoryStatus || status === inventoryStatus;

      const quantity = Number(item.quantity);
      const matchesTab =
        inventoryTab === "ACTIVE" ? quantity > 0 : quantity <= 0;

      return matchesSearch && matchesCategory && matchesStatus && matchesTab;
    });
  }, [
    inventoryItems,
    inventorySearch,
    inventoryCategory,
    inventoryStatus,
    inventoryTab,
  ]);
  // ==================== Filtered food stock ====================

  const filteredFoodStocks = useMemo(() => {
    const search = foodSearch.trim().toLowerCase();

    const lowFoodItemIds = new Set(
      foodItems
        .filter(
          (item) =>
            getStockStatus(
              getFoodTotalQuantity(item.id),
              Number(item.minimum_quantity),
            ) === "LOW_STOCK",
        )
        .map((item) => item.id),
    );

    return foodStocks.filter((stock) => {
      const matchesSearch =
        !search ||
        [stock.food_name, stock.food_category, stock.description ?? ""].some(
          (value) => value.toLowerCase().includes(search),
        );

      const matchesCategory =
        !foodCategory || stock.food_category === foodCategory;

      const stockStatus = getStockStatus(
        Number(stock.quantity),
        Number(stock.minimum_quantity),
      );

      const matchesStockStatus =
        !foodStockStatus ||
        (foodStockStatus === "LOW_STOCK"
          ? lowFoodItemIds.has(stock.item)
          : stockStatus === foodStockStatus);

      const expiryStatus = getExpiryStatus(stock.expiration_date);

      const matchesExpiryStatus =
        !foodExpiryStatus || expiryStatus === foodExpiryStatus;

      const quantity = Number(stock.quantity);
      const isExpired = expiryStatus === "EXPIRED";

      const matchesTab =
        foodTab === "ACTIVE"
          ? quantity > 0 && !isExpired
          : quantity <= 0 || isExpired;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStockStatus &&
        matchesExpiryStatus &&
        matchesTab
      );
    });
  }, [
    foodStocks,
    foodItems,
    foodSearch,
    foodCategory,
    foodStockStatus,
    foodExpiryStatus,
    foodTab,
  ]);
  // ==================== Summary values ====================

  const totalInventoryItems = inventoryItems.length;

  const lowStockItemsCount = inventoryItems.filter((item) => {
    return (
      getStockStatus(Number(item.quantity), Number(item.minimum_quantity)) ===
      "LOW_STOCK"
    );
  }).length;

  const outOfStockItemsCount = inventoryItems.filter((item) => {
    return (
      getStockStatus(Number(item.quantity), Number(item.minimum_quantity)) ===
      "OUT_OF_STOCK"
    );
  }).length;

  const totalFoodStockRecords = foodStocks.length;

  const lowFoodStockCount = foodItems.filter((item) => {
    return (
      getStockStatus(
        getFoodTotalQuantity(item.id),
        Number(item.minimum_quantity),
      ) === "LOW_STOCK"
    );
  }).length;
  const expiringFoodCount = foodStocks.filter((stock) => {
    return getExpiryStatus(stock.expiration_date) === "EXPIRING_SOON";
  }).length;

  const expiredFoodCount = foodStocks.filter((stock) => {
    return getExpiryStatus(stock.expiration_date) === "EXPIRED";
  }).length;

  // ==================== Inventory form helpers ====================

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
    resetInventoryForm();
    setErrorMessage("");
    setShowInventoryForm(true);
  };

  const openEditInventoryForm = (item: InventoryItem) => {
    setErrorMessage("");
    setEditingInventoryItem(item);

    setInventoryForm({
      name: item.name ?? "",
      category: item.category ?? "",
      quantity: String(item.quantity ?? 0),
      minimum_quantity: String(item.minimum_quantity ?? 0),
      unit: item.unit ?? "PIECE",
      unit_price: String(item.unit_price ?? 0),
      description: item.description ?? "",
    });

    setShowInventoryForm(true);
  };

  const closeInventoryForm = () => {
    if (saving) return;

    setShowInventoryForm(false);
    setErrorMessage("");
    resetInventoryForm();
  };

  // ==================== Save inventory item ====================

  const handleInventorySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    const wasEditing = Boolean(editingInventoryItem);

    try {
      const name = validateRequiredText(inventoryForm.name, "Name");

      const category = validateRequiredText(inventoryForm.category, "Category");

      const unit = validateRequiredText(inventoryForm.unit, "Unit");

      const quantity = parseNonNegativeNumber(
        inventoryForm.quantity,
        "Quantity",
      );

      const minimum_quantity = parseNonNegativeNumber(
        inventoryForm.minimum_quantity,
        "Minimum quantity",
      );

      const unit_price = parseNonNegativeNumber(
        inventoryForm.unit_price,
        "Unit price",
      );

      const payload = {
        name,
        category,
        ...(!editingInventoryItem && { quantity }),
        minimum_quantity,
        unit,
        unit_price,
        description: inventoryForm.description.trim(),
      };

      setSaving(true);

      if (editingInventoryItem) {
        await apiFetch(`/inventory-items/${editingInventoryItem.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/inventory-items/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowInventoryForm(false);
      resetInventoryForm();

      await loadInventory();
      setSuccessMessage(
        wasEditing
          ? "Inventory item updated successfully."
          : "Inventory item added successfully.",
      );
    } catch (error) {
      handleFormError(error, "Could not save the inventory item.");
    } finally {
      setSaving(false);
    }
  };

  // ==================== Delete inventory item ====================

  const handleDeleteInventoryItem = async () => {
    if (!inventoryItemToDelete) return;

    setSuccessMessage("");
    try {
      await apiFetch(`/inventory-items/${inventoryItemToDelete.id}/`, {
        method: "DELETE",
      });

      setInventoryItemToDelete(null);
      await loadInventory();
      setSuccessMessage("Inventory item deleted successfully.");
    } catch (error) {
      showError(error, "Could not delete the inventory item.");
    }
  };

  // ==================== Stock movement modal ====================

  const openStockMovement = (item: InventoryItem, type: "IN" | "OUT") => {
    setErrorMessage("");

    setStockMovementItem({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
    });

    setStockMovementType(type);
    setStockMovementQuantity("");
    setStockMovementDescription("");
  };

  const closeStockMovement = () => {
    if (saving) return;
    setStockMovementItem(null);
    setStockMovementQuantity("");
    setStockMovementDescription("");
    setErrorMessage("");
  };

  // ==================== Submit stock movement ====================

  const handleStockMovementSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!stockMovementItem) return;
    if (!stockMovementQuantity.trim()) {
      setErrorMessage("Please enter a quantity greater than zero.");
      return;
    }

    try {
      const quantity = parsePositiveNumber(stockMovementQuantity, "Quantity");

      if (
        stockMovementType === "OUT" &&
        quantity > Number(stockMovementItem.quantity)
      ) {
        throw new ValidationError(
          "Stock Out quantity cannot be greater than available stock.",
        );
      }

      const payload = {
        item: stockMovementItem.id,
        movement_type: stockMovementType,
        quantity,
        description: stockMovementDescription.trim(),
      };

      setSaving(true);

      await apiFetch("/stock-movements/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setStockMovementItem(null);
      setStockMovementQuantity("");
      setStockMovementDescription("");

      await loadInventory();
      setSuccessMessage(
        stockMovementType === "IN"
          ? "Stock In completed successfully."
          : "Stock Out completed successfully.",
      );
    } catch (error) {
      handleFormError(error, "Could not record the stock movement.");
    } finally {
      setSaving(false);
    }
  }; // ==================== Food form helpers ====================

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
      quantity: String(stock.quantity ?? ""),
      expiration_date: stock.expiration_date ?? "",
      description: stock.description ?? "",
    });

    setShowFoodForm(true);
  };

  const closeFoodForm = () => {
    if (saving) return;

    setShowFoodForm(false);
    setErrorMessage("");
    resetFoodForm();
  };

  // ==================== Save food stock ====================

  const handleFoodSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const isEditing = Boolean(editingFoodStock);

    try {
      if (!foodForm.item.trim()) {
        throw new ValidationError("Please select a food item.");
      }

      if (!isEditing && !foodForm.quantity.trim()) {
        throw new ValidationError("Please enter a quantity greater than zero.");
      }
      const item = parsePositiveNumber(foodForm.item, "Food item");

      if (!foodForm.expiration_date.trim()) {
        throw new ValidationError("Expiration date is required.");
      }

      const expirationDate = new Date(`${foodForm.expiration_date}T00:00:00`);

      if (Number.isNaN(expirationDate.getTime())) {
        throw new ValidationError("Expiration date must be valid.");
      }

      const payload: {
        item: number;
        expiration_date: string;
        description: string;
        quantity?: number;
      } = {
        item,
        expiration_date: foodForm.expiration_date,
        description: foodForm.description.trim(),
      };

      // مقدار اولیه فقط هنگام ایجاد Batch جدید ثبت می‌شود.
      // در ویرایش، Quantity فقط از طریق Stock In/Out تغییر می‌کند.
      if (!isEditing) {
        payload.quantity = parsePositiveNumber(foodForm.quantity, "Quantity");
      }

      setSaving(true);

      if (editingFoodStock) {
        await apiFetch(`/food-stocks/${editingFoodStock.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/food-stocks/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowFoodForm(false);
      resetFoodForm();

      await Promise.all([loadFoodStocks(), loadFoodItems()]);

      setSuccessMessage(
        isEditing
          ? "Food stock updated successfully."
          : "Food stock added successfully.",
      );
    } catch (error) {
      handleFormError(error, "Could not save the food stock.");
    } finally {
      setSaving(false);
    }
  };

  // ==================== Delete food stock ====================

  const handleDeleteFoodStock = async () => {
    if (!foodStockToDelete) return;

    setSuccessMessage("");
    try {
      await apiFetch(`/food-stocks/${foodStockToDelete.id}/`, {
        method: "DELETE",
      });

      setFoodStockToDelete(null);

      await Promise.all([loadFoodStocks(), loadFoodItems()]);
      setSuccessMessage("Food stock deleted successfully.");
    } catch (error) {
      showError(error, "Could not delete the food stock.");
    }
  };

  // ==================== Food stock movement modal ====================

  const openFoodMovement = (stock: FoodStock, type: "IN" | "OUT") => {
    setErrorMessage("");

    setFoodMovementItem({
      id: stock.item,
      stockId: stock.id,
      food_name: stock.food_name,
      quantity: Number(stock.quantity),
      food_unit: stock.food_unit,
    });

    setFoodMovementType(type);
    setFoodMovementQuantity("");
    setFoodMovementDescription("");
  };

  const closeFoodMovement = () => {
    if (saving) return;

    setFoodMovementItem(null);
    setFoodMovementQuantity("");
    setFoodMovementDescription("");
    setErrorMessage("");
  };

  // ==================== Submit food stock movement ====================

  const handleFoodMovementSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!foodMovementItem) return;
    if (!foodMovementQuantity.trim()) {
      setErrorMessage("Please enter a quantity greater than zero.");
      return;
    }

    try {
      const quantity = parsePositiveNumber(foodMovementQuantity, "Quantity");

      if (
        foodMovementType === "OUT" &&
        quantity > Number(foodMovementItem.quantity)
      ) {
        throw new ValidationError(
          "Stock Out quantity cannot be greater than available stock.",
        );
      }

      const payload = {
        stock: foodMovementItem.stockId,
        movement_type: foodMovementType,
        quantity,
        description: foodMovementDescription.trim(),
      };

      setSaving(true);

      await apiFetch("/food-stock-movements/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setFoodMovementItem(null);
      setFoodMovementQuantity("");
      setFoodMovementDescription("");

      await Promise.all([loadFoodStocks(), loadFoodItems()]);
      setSuccessMessage(
        foodMovementType === "IN"
          ? "Food stock In completed successfully."
          : "Food stock Out completed successfully.",
      );
    } catch (error) {
      handleFormError(error, "Could not record the food stock movement.");
    } finally {
      setSaving(false);
    }
  };

  // ==================== Food stock helpers ====================

  const getFoodItemName = (foodItemId: number) => {
    const foodItem = foodItems.find((item) => item.id === foodItemId);

    if (foodItem) {
      return foodItem.food_name;
    }

    const stock = foodStocks.find((item) => item.item === foodItemId);

    return stock?.food_name ?? "Unknown food";
  };

  const getFoodItemUnit = (foodItemId: number) => {
    const foodItem = foodItems.find((item) => item.id === foodItemId);

    if (foodItem) {
      return foodItem.food_unit;
    }

    const stock = foodStocks.find((item) => item.item === foodItemId);

    return stock?.food_unit ?? "";
  };

  const getFoodItemCategory = (foodItemId: number) => {
    const foodItem = foodItems.find((item) => item.id === foodItemId);

    if (foodItem) {
      return foodItem.food_category;
    }

    const stock = foodStocks.find((item) => item.item === foodItemId);

    return stock?.food_category ?? "";
  };

  const formatDate = (date: string) => {
    if (!date) return "—";

    const parsedDate = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleDateString();
  };

  const formatCurrency = (amount: number | string) => {
    const value = Number(amount);

    if (!Number.isFinite(value)) return "0";

    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 2,
    }).format(value);
  };

  // ==================== Task helpers ====================

  const getTaskStatusLabel = (status: string) => {
    switch (status) {
      case "PENDING":
        return "Pending";
      case "IN_PROGRESS":
        return "In Progress";
      case "COMPLETED":
        return "Completed";
      case "CANCELLED":
        return "Cancelled";
      default:
        return status.replaceAll("_", " ");
    }
  };

  const getTaskStatusClass = (status: string) => {
    switch (status) {
      case "PENDING":
        return "bg-yellow-100 text-yellow-700";
      case "IN_PROGRESS":
        return "bg-blue-100 text-blue-700";
      case "COMPLETED":
        return "bg-green-100 text-green-700";
      case "CANCELLED":
        return "bg-red-100 text-red-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const getTaskPriorityClass = (priority: string) => {
    switch (priority) {
      case "URGENT":
        return "bg-red-100 text-red-700";
      case "HIGH":
        return "bg-orange-100 text-orange-700";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-700";
      case "LOW":
        return "bg-green-100 text-green-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const isManager = userRole === "MANAGER";
  const isInventoryStaff = userRole === "INVENTORY";

  // ==================== Reset filters ====================

  const resetInventoryFilters = () => {
    setInventorySearch("");
    setInventoryCategory("");
    setInventoryStatus("");
    window.history.replaceState({}, "", window.location.pathname);
  };

  const resetFoodFilters = () => {
    setFoodSearch("");
    setFoodCategory("");
    setFoodStockStatus("");
    setFoodExpiryStatus("");
  };

  // ==================== Loading screen ====================

  if (loading && foodsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading inventory...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ==================== Page Header ==================== */}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Inventory Management
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage supplies, food stock, and inventory tasks.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {isManager && (
              <button
                type="button"
                onClick={openAddInventoryForm}
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                + Add Inventory Item
              </button>
            )}

            <button
              type="button"
              onClick={openAddFoodForm}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              + Add Food Stock
            </button>
          </div>
        </div>

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
          >
            {successMessage}
          </div>
        )}

        {/* ==================== Summary Cards ==================== */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Inventory Items
            </p>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {totalInventoryItems}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Registered supply items
            </p>
          </div>

          <div className="rounded-2xl border border-yellow-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-yellow-700">Low Stock</p>

            <p className="mt-3 text-3xl font-bold text-yellow-700">
              {lowStockItemsCount}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Items with quantity above zero and at or below minimum quantity
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-red-700">Out of Stock</p>

            <p className="mt-3 text-3xl font-bold text-red-700">
              {outOfStockItemsCount}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Items requiring replenishment
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-emerald-700">
              Food Stock Records
            </p>

            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {totalFoodStockRecords}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Food batches registered
            </p>
          </div>
        </section>

        {/* ==================== Food Alerts ==================== */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4">
            <p className="text-sm font-medium text-yellow-800">
              Low Food Stock
            </p>

            <p className="mt-2 text-2xl font-bold text-yellow-900">
              {lowFoodStockCount}
            </p>
          </div>

          <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm font-medium text-orange-800">Expiring Soon</p>

            <p className="mt-2 text-2xl font-bold text-orange-900">
              {expiringFoodCount}
            </p>
            <p className="mt-1 text-xs text-orange-700">
              Expiring within the next three days
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800">Expired Food</p>

            <p className="mt-2 text-2xl font-bold text-red-900">
              {expiredFoodCount}
            </p>
          </div>
        </section>

        {/* ==================== Inventory Tasks ==================== */}

        {isInventoryStaff && (
          <>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {" "}
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  My Inventory Tasks
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Tasks assigned to the inventory team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadTasks()}
                disabled={tasksLoading}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tasksLoading ? "Refreshing..." : "Refresh Tasks"}
              </button>
            </div>

            {/* Active / History Tabs */}
            <div className="mb-6 border-b border-slate-200">
              <div
                className="flex gap-6"
                role="tablist"
                aria-label="Inventory task categories"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={taskTab === "ACTIVE"}
                  onClick={() => setTaskTab("ACTIVE")}
                  className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                    taskTab === "ACTIVE"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Active
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                    {
                      generalTasks.filter(
                        (task) =>
                          task.status === "PENDING" ||
                          task.status === "IN_PROGRESS",
                      ).length
                    }
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={taskTab === "HISTORY"}
                  onClick={() => setTaskTab("HISTORY")}
                  className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                    taskTab === "HISTORY"
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  History
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                    {
                      generalTasks.filter(
                        (task) =>
                          task.status === "COMPLETED" ||
                          task.status === "CANCELLED",
                      ).length
                    }
                  </span>
                </button>
              </div>
            </div>

            {/* Search & Filter */}
            <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setTaskFiltersOpen((previous) => !previous)}
                aria-expanded={taskFiltersOpen}
                className="flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">
                    🔍 Search & Filter
                  </span>

                  {(taskSearch || taskStatusFilter || taskPriorityFilter) && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      Active
                    </span>
                  )}
                </div>

                <span className="text-sm text-slate-400">
                  {taskFiltersOpen ? "⌃" : "⌄"}
                </span>
              </button>

              {taskFiltersOpen && (
                <div className="border-t border-slate-100 px-5 py-5">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div>
                      <label
                        htmlFor="inventory-task-search"
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        Search
                      </label>
                      <input
                        id="inventory-task-search"
                        type="search"
                        value={taskSearch}
                        onChange={(event) => setTaskSearch(event.target.value)}
                        placeholder="Search tasks..."
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inventory-task-status"
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        Status
                      </label>
                      <select
                        id="inventory-task-status"
                        value={taskStatusFilter}
                        onChange={(event) =>
                          setTaskStatusFilter(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">All Statuses</option>
                        <option value="PENDING">Pending</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="inventory-task-priority"
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        Priority
                      </label>
                      <select
                        id="inventory-task-priority"
                        value={taskPriorityFilter}
                        onChange={(event) =>
                          setTaskPriorityFilter(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">All Priorities</option>
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </div>
                  </div>

                  {(taskSearch || taskStatusFilter || taskPriorityFilter) && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setTaskSearch("");
                          setTaskStatusFilter("");
                          setTaskPriorityFilter("");
                        }}
                        className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        Clear Filters
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {tasksLoading && generalTasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Loading tasks...
                </div>
              ) : filteredGeneralTasks.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="font-medium text-slate-700">
                    No inventory tasks found.
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Assigned tasks will appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Task</th>

                        <th className="px-5 py-4 font-semibold">Priority</th>

                        <th className="px-5 py-4 font-semibold">Status</th>

                        <th className="px-5 py-4 font-semibold">Assigned To</th>

                        <th className="px-5 py-4 text-right font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {filteredGeneralTasks.map((task) => (
                        <tr
                          key={task.id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {task.title}
                            </p>

                            {task.description && (
                              <p className="mt-1 max-w-sm whitespace-normal text-xs text-slate-500">
                                {task.description}
                              </p>
                            )}

                            {task.room_number && (
                              <p className="mt-1 text-xs text-slate-400">
                                Room: {task.room_number}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getTaskPriorityClass(
                                task.priority,
                              )}`}
                            >
                              {task.priority.replaceAll("_", " ")}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getTaskStatusClass(
                                task.status,
                              )}`}
                            >
                              {getTaskStatusLabel(task.status)}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {task.assigned_to_name || "Unassigned"}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              {task.status === "PENDING" && (
                                <button
                                  type="button"
                                  onClick={() => void handleStartTask(task.id)}
                                  className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                >
                                  Start
                                </button>
                              )}

                              {task.status === "IN_PROGRESS" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCompleteTask(task.id)
                                  }
                                  className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                >
                                  Complete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== General Inventory ==================== */}

        <>
          {/* Header */}
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                General Inventory
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Track supplies, equipment, and consumable items.
              </p>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => void loadInventory()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Refresh
              </button>
            </div>
          </div>
          {/* Inventory Tabs */}
          <div className="mb-6 border-b border-slate-200">
            <div
              className="flex gap-6"
              role="tablist"
              aria-label="Inventory status"
            >
              <button
                type="button"
                role="tab"
                id="inventory-active-tab"
                aria-selected={inventoryTab === "ACTIVE"}
                aria-controls="inventory-tab-panel"
                onClick={() => setInventoryTab("ACTIVE")}
                className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                  inventoryTab === "ACTIVE"
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Active
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {
                    inventoryItems.filter((item) => Number(item.quantity) > 0)
                      .length
                  }
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="inventory-history-tab"
                aria-selected={inventoryTab === "HISTORY"}
                aria-controls="inventory-tab-panel"
                onClick={() => setInventoryTab("HISTORY")}
                className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                  inventoryTab === "HISTORY"
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                History
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {
                    inventoryItems.filter((item) => Number(item.quantity) <= 0)
                      .length
                  }
                </span>
              </button>
            </div>
          </div>

          {/* Search & Filter */}
          <section className="mx-5 my-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setInventoryFiltersOpen((previous) => !previous)}
              aria-expanded={inventoryFiltersOpen}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">
                  🔍 Search & Filter
                </span>

                {(inventorySearch || inventoryCategory || inventoryStatus) && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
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
                    <label
                      htmlFor="inventory-search"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      Search
                    </label>
                    <input
                      id="inventory-search"
                      type="search"
                      value={inventorySearch}
                      onChange={(event) =>
                        setInventorySearch(event.target.value)
                      }
                      placeholder="Search inventory..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inventory-category"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      Category
                    </label>
                    <select
                      id="inventory-category"
                      value={inventoryCategory}
                      onChange={(event) =>
                        setInventoryCategory(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">All categories</option>
                      {inventoryCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="inventory-status"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      Stock Status
                    </label>
                    <select
                      id="inventory-status"
                      value={inventoryStatus}
                      onChange={(event) =>
                        setInventoryStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">All statuses</option>
                      <option value="IN_STOCK">In Stock</option>
                      <option value="LOW_STOCK">Low Stock</option>
                      <option value="OUT_OF_STOCK">Out of Stock</option>
                    </select>
                  </div>
                </div>

                {(inventorySearch || inventoryCategory || inventoryStatus) && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={resetInventoryFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Result count */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {filteredInventoryItems.length}
                </span>{" "}
                of {inventoryItems.length} items
              </p>
            </div>

            {/* Inventory table */}
            {filteredInventoryItems.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-semibold text-slate-700">
                  No inventory items found.
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Try changing your search or filters.
                </p>

                {isManager && (
                  <button
                    type="button"
                    onClick={openAddInventoryForm}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    Add Inventory Item
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Item</th>
                      <th className="px-5 py-4 font-semibold">Category</th>
                      <th className="px-5 py-4 font-semibold">Quantity</th>
                      <th className="px-5 py-4 font-semibold">Minimum</th>
                      <th className="px-5 py-4 font-semibold">Unit Price</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredInventoryItems.map((item) => {
                      const status = getStockStatus(
                        Number(item.quantity),
                        Number(item.minimum_quantity),
                      );

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {item.name}
                            </p>

                            {item.description && (
                              <p className="mt-1 max-w-xs whitespace-normal text-xs text-slate-500">
                                {item.description}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {item.category || "—"}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`font-semibold ${
                                status === "OUT_OF_STOCK"
                                  ? "text-red-600"
                                  : status === "LOW_STOCK"
                                    ? "text-yellow-700"
                                    : "text-slate-900"
                              }`}
                            >
                              {item.quantity}
                            </span>{" "}
                            <span className="text-xs text-slate-500">
                              {item.unit}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {item.minimum_quantity} {item.unit}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {formatCurrency(item.unit_price)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStockStatusClass(
                                status,
                              )}`}
                            >
                              {getStockStatusLabel(status)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openStockMovement(item, "IN")}
                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                              >
                                Stock
                              </button>

                              {isManager && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditInventoryForm(item)}
                                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setInventoryItemToDelete(item)
                                    }
                                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
        {/* ==================== Food Inventory ==================== */}

        <>
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Food Inventory
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Monitor food quantities, expiration dates, and stock movements.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void Promise.all([loadFoodStocks(), loadFoodItems()]);
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Refresh
              </button>
            </div>
          </div>

          {/* Food Inventory Tabs */}
          <div className="mb-6 border-b border-slate-200">
            <div
              className="flex gap-6"
              role="tablist"
              aria-label="Food inventory status"
            >
              <button
                type="button"
                role="tab"
                id="food-inventory-active-tab"
                aria-selected={foodTab === "ACTIVE"}
                aria-controls="food-inventory-tab-panel"
                onClick={() => setFoodTab("ACTIVE")}
                className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                  foodTab === "ACTIVE"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Active
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {
                    foodStocks.filter(
                      (stock) =>
                        Number(stock.quantity) > 0 &&
                        getExpiryStatus(stock.expiration_date) !== "EXPIRED",
                    ).length
                  }
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="food-inventory-history-tab"
                aria-selected={foodTab === "HISTORY"}
                aria-controls="food-inventory-tab-panel"
                onClick={() => setFoodTab("HISTORY")}
                className={`relative -mb-px border-b-2 px-1 py-3 text-sm font-semibold transition ${
                  foodTab === "HISTORY"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                History
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                  {
                    foodStocks.filter(
                      (stock) =>
                        Number(stock.quantity) <= 0 ||
                        getExpiryStatus(stock.expiration_date) === "EXPIRED",
                    ).length
                  }
                </span>
              </button>
            </div>
          </div>

          {/* Food Search & Filter */}
          <section className="mx-5 my-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setFoodFiltersOpen((previous) => !previous)}
              aria-expanded={foodFiltersOpen}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">
                  🔍 Search & Filter
                </span>
                {(foodSearch ||
                  foodCategory ||
                  foodStockStatus ||
                  foodExpiryStatus) && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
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
                <div className="grid gap-4 md:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Search
                    </label>
                    <input
                      type="search"
                      value={foodSearch}
                      onChange={(event) => setFoodSearch(event.target.value)}
                      placeholder="Search food..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Category
                    </label>
                    <select
                      value={foodCategory}
                      onChange={(event) => setFoodCategory(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">All categories</option>
                      {foodCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Stock Status
                    </label>
                    <select
                      value={foodStockStatus}
                      onChange={(event) =>
                        setFoodStockStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">All statuses</option>
                      <option value="IN_STOCK">In Stock</option>
                      <option value="LOW_STOCK">Low Stock</option>
                      <option value="OUT_OF_STOCK">Out of Stock</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Expiration Status
                    </label>
                    <select
                      value={foodExpiryStatus}
                      onChange={(event) =>
                        setFoodExpiryStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">All expiration statuses</option>
                      <option value="VALID">Valid</option>
                      <option value="EXPIRING_SOON">Expiring Soon</option>
                      <option value="EXPIRED">Expired</option>
                    </select>
                  </div>
                </div>

                {(foodSearch ||
                  foodCategory ||
                  foodStockStatus ||
                  foodExpiryStatus) && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={resetFoodFilters}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Food inventory count */}

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {filteredFoodStocks.length}
                </span>{" "}
                of {foodStocks.length} food stock records
              </p>
            </div>

            {/* Food inventory table */}

            {filteredFoodStocks.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-semibold text-slate-700">
                  No food stock records found.
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Try changing your search or filters.
                </p>

                <button
                  type="button"
                  onClick={openAddFoodForm}
                  className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  Add Food Stock
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Food</th>

                      <th className="px-5 py-4 font-semibold">Category</th>

                      <th className="px-5 py-4 font-semibold">
                        Batch Quantity
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Total Quantity
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Expiration Date
                      </th>

                      <th className="px-5 py-4 font-semibold">Stock Status</th>

                      <th className="px-5 py-4 font-semibold">Expiry Status</th>
                      <th className="px-5 py-4 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredFoodStocks.map((stock) => {
                      const stockStatus = getStockStatus(
                        Number(stock.quantity),
                        Number(stock.minimum_quantity),
                      );

                      const expiryStatus = getExpiryStatus(
                        stock.expiration_date,
                      );

                      return (
                        <tr
                          key={stock.id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {stock.food_name}
                            </p>

                            {stock.description && (
                              <p className="mt-1 max-w-xs whitespace-normal text-xs text-slate-500">
                                {stock.description}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {stock.food_category || "—"}
                          </td>

                          <td className="px-5 py-4 font-medium text-slate-800">
                            {stock.quantity} {stock.food_unit}
                          </td>

                          <td className="px-5 py-4 font-semibold text-slate-900">
                            {stock.quantity} {stock.food_unit}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {formatDate(stock.expiration_date)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStockStatusClass(
                                stockStatus,
                              )}`}
                            >
                              {getStockStatusLabel(stockStatus)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getExpiryStatusClass(
                                expiryStatus,
                              )}`}
                            >
                              {getExpiryStatusLabel(expiryStatus)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openFoodMovement(stock, "IN")}
                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                              >
                                Stock
                              </button>

                              {isManager && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditFoodForm(stock)}
                                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                  >
                                    Edit
                                  </button>

                                  {!stock.has_movements && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFoodStockToDelete(stock)
                                      }
                                      className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
        {/* ==================== General Inventory Form ==================== */}
        {showInventoryForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 p-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {editingInventoryItem
                      ? "Edit Inventory Item"
                      : "Add Inventory Item"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Enter the inventory item details.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeInventoryForm}
                  disabled={saving}
                  aria-label="Close form"
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleInventorySubmit} className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Name *
                  </label>

                  <input
                    required
                    value={inventoryForm.name}
                    onChange={(event) =>
                      setInventoryForm((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="e.g. Shampoo"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Category *
                    </label>

                    <input
                      required
                      value={inventoryForm.category}
                      onChange={(event) =>
                        setInventoryForm((previous) => ({
                          ...previous,
                          category: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                      placeholder="e.g. Cleaning"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Unit *
                    </label>

                    <select
                      required
                      value={inventoryForm.unit}
                      onChange={(event) =>
                        setInventoryForm((previous) => ({
                          ...previous,
                          unit: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    >
                      <option value="PIECE">Piece</option>
                      <option value="KG">Kilogram</option>
                      <option value="LITER">Liter</option>
                      <option value="BOX">Box</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Quantity *
                    </label>

                    <input
                      required={!editingInventoryItem}
                      type="number"
                      min="0"
                      step="any"
                      value={inventoryForm.quantity}
                      readOnly={Boolean(editingInventoryItem)}
                      onChange={(event) =>
                        setInventoryForm((previous) => ({
                          ...previous,
                          quantity: event.target.value,
                        }))
                      }
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none ${
                        editingInventoryItem
                          ? "cursor-not-allowed bg-slate-100 text-slate-500"
                          : "focus:border-blue-500"
                      }`}
                    />

                    {editingInventoryItem && (
                      <p className="mt-2 text-xs text-slate-500">
                        Stock quantity can only be changed through Stock In or
                        Stock Out.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Minimum *
                    </label>

                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      value={inventoryForm.minimum_quantity}
                      onChange={(event) =>
                        setInventoryForm((previous) => ({
                          ...previous,
                          minimum_quantity: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Unit Price *
                    </label>

                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      value={inventoryForm.unit_price}
                      onChange={(event) =>
                        setInventoryForm((previous) => ({
                          ...previous,
                          unit_price: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    value={inventoryForm.description}
                    onChange={(event) =>
                      setInventoryForm((previous) => ({
                        ...previous,
                        description: event.target.value,
                      }))
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    placeholder="Optional details..."
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={closeInventoryForm}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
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

        {/* ==================== Food Stock Form ==================== */}
        {/* ==================== Food Form Modal ==================== */}

        {showFoodForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 p-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {editingFoodStock ? "Edit Food Stock" : "Add Food Stock"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Record a food batch and its expiration date.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeFoodForm}
                  disabled={saving}
                  aria-label="Close form"
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleFoodSubmit} className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Food Item *
                  </label>

                  <select
                    value={foodForm.item}
                    onChange={(event) =>
                      setFoodForm((previous) => ({
                        ...previous,
                        item: event.target.value,
                      }))
                    }
                    disabled={saving || foodsLoading || foodItems.length === 0}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="">
                      {foodsLoading
                        ? "Loading foods..."
                        : foodItems.length === 0
                          ? "No food items available"
                          : "Select a food item"}
                    </option>

                    {foodItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.food_name}
                        {item.food_category ? `— ${item.food_category}` : ""}
                      </option>
                    ))}
                  </select>

                  {foodItems.length === 0 && !foodsLoading && (
                    <p className="mt-2 text-xs text-amber-700">
                      No food items are available. Create a food item first.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Quantity *
                    </label>

                    <input
                      type="number"
                      step="any"
                      value={foodForm.quantity}
                      readOnly={Boolean(editingFoodStock)}
                      onChange={(event) =>
                        setFoodForm((previous) => ({
                          ...previous,
                          quantity: event.target.value,
                        }))
                      }
                      className={`w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none ${
                        editingFoodStock
                          ? "cursor-not-allowed bg-slate-100 text-slate-500"
                          : "focus:border-emerald-500"
                      }`}
                    />

                    {editingFoodStock && (
                      <p className="mt-2 text-xs text-slate-500">
                        Stock quantity can only be changed through Stock In or
                        Stock Out.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Expiration Date *
                    </label>

                    <input
                      type="date"
                      value={foodForm.expiration_date}
                      onChange={(event) =>
                        setFoodForm((previous) => ({
                          ...previous,
                          expiration_date: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    value={foodForm.description}
                    onChange={(event) =>
                      setFoodForm((previous) => ({
                        ...previous,
                        description: event.target.value,
                      }))
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                    placeholder="Optional batch details..."
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={closeFoodForm}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving || foodsLoading || foodItems.length === 0}
                    className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingFoodStock
                        ? "Save Changes"
                        : "Add Food Stock"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== General Stock Movement Modal ==================== */}

        {stockMovementItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div className="my-auto w-full max-w-md rounded-2xl bg-white shadow-2xl">
              <div className="border-b border-slate-200 p-5">
                <h2 className="text-lg font-bold text-slate-900">
                  Stock Movement
                </h2>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStockMovementType("IN");
                      setErrorMessage("");
                    }}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                      stockMovementType === "IN"
                        ? "bg-emerald-600 text-white"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    Stock In
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStockMovementType("OUT");
                      setErrorMessage("");
                    }}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                      stockMovementType === "OUT"
                        ? "bg-orange-600 text-white"
                        : "bg-orange-50 text-orange-700 hover:bg-orange-100"
                    }`}
                  >
                    Stock Out
                  </button>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Item: {stockMovementItem.name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Available: {stockMovementItem.quantity}{" "}
                  {stockMovementItem.unit}
                </p>
              </div>

              <form
                onSubmit={handleStockMovementSubmit}
                className="space-y-4 p-5"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Quantity *
                  </label>

                  <input
                    type="number"
                    step="any"
                    value={stockMovementQuantity}
                    onChange={(event) =>
                      setStockMovementQuantity(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    value={stockMovementDescription}
                    onChange={(event) =>
                      setStockMovementDescription(event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    placeholder="Optional reason for this movement..."
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={closeStockMovement}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                      stockMovementType === "IN"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-orange-600 hover:bg-orange-700"
                    }`}
                  >
                    {saving
                      ? "Processing..."
                      : stockMovementType === "IN"
                        ? "Confirm Stock In"
                        : "Confirm Stock Out"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== Food Stock Movement Modal ==================== */}

        {foodMovementItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div className="my-auto w-full max-w-md rounded-2xl bg-white shadow-2xl">
              <div className="border-b border-slate-200 p-5">
                <h2 className="text-lg font-bold text-slate-900">
                  Food Stock Movement
                </h2>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFoodMovementType("IN");
                      setErrorMessage("");
                    }}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                      foodMovementType === "IN"
                        ? "bg-emerald-600 text-white"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    Stock In
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFoodMovementType("OUT");
                      setErrorMessage("");
                    }}
                    disabled={Number(foodMovementItem.quantity) <= 0}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      foodMovementType === "OUT"
                        ? "bg-orange-600 text-white"
                        : "bg-orange-50 text-orange-700 hover:bg-orange-100"
                    }`}
                  >
                    Stock Out
                  </button>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Food: {foodMovementItem.food_name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Batch quantity: {foodMovementItem.quantity}{" "}
                  {foodMovementItem.food_unit}
                </p>
              </div>

              <form
                onSubmit={handleFoodMovementSubmit}
                className="space-y-4 p-5"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Quantity *
                  </label>

                  <input
                    type="number"
                    step="any"
                    value={foodMovementQuantity}
                    onChange={(event) =>
                      setFoodMovementQuantity(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    value={foodMovementDescription}
                    onChange={(event) =>
                      setFoodMovementDescription(event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                    placeholder="Optional reason for this movement..."
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={closeFoodMovement}
                    disabled={saving}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className={`rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                      foodMovementType === "IN"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-orange-600 hover:bg-orange-700"
                    }`}
                  >
                    {saving
                      ? "Processing..."
                      : foodMovementType === "IN"
                        ? "Confirm Stock In"
                        : "Confirm Stock Out"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== Delete Inventory Confirmation ==================== */}

        {inventoryItemToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-xl text-red-600">
                !
              </div>

              <h2 className="text-lg font-bold text-slate-900">
                Delete Inventory Item?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-slate-900">
                  {inventoryItemToDelete.name}
                </span>
                ? This action cannot be undone.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setInventoryItemToDelete(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteInventoryItem()}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== Delete Food Stock Confirmation ==================== */}

        {foodStockToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-xl text-red-600">
                !
              </div>

              <h2 className="text-lg font-bold text-slate-900">
                Delete Food Stock?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Are you sure you want to delete the stock record for{" "}
                <span className="font-semibold text-slate-900">
                  {foodStockToDelete.food_name}
                </span>
                ? This action cannot be undone.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFoodStockToDelete(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteFoodStock()}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== Page Footer ==================== */}

        <footer className="pb-2 text-center text-xs text-slate-400">
          Hotel Management System · Inventory Management
        </footer>
      </div>
    </div>
  );
}
