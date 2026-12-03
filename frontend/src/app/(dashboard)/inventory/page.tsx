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
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import { formatDate as formatLocalizedDate } from "@/i18n/date";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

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
  const { language, direction } = useLanguage();
  const isFa = language === "fa";
  const t = useCallback(
    (english: string, persian: string) => (isFa ? persian : english),
    [isFa],
  );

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
      showError(
        error,
        t(
          "Could not load inventory items.",
          "بارگذاری اقلام انبار ناموفق بود.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [showError, t]);

  const loadFoods = useCallback(async () => {
    try {
      setFoodsLoading(true);

      const data = await apiFetch("/foods/");

      setFoods(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(
        error,
        t("Could not load foods.", "بارگذاری فهرست مواد غذایی ناموفق بود."),
      );
    } finally {
      setFoodsLoading(false);
    }
  }, [showError, t]);

  const loadFoodItems = useCallback(async () => {
    try {
      const data = await apiFetch("/food-items/");

      setFoodItems(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(
        error,
        t("Could not load food items.", "بارگذاری اقلام غذایی ناموفق بود."),
      );
    }
  }, [showError, t]);

  const loadFoodStocks = useCallback(async () => {
    try {
      const data = await apiFetch("/food-stocks/");

      setFoodStocks(Array.isArray(data) ? data : (data?.results ?? []));
    } catch (error) {
      showError(
        error,
        t(
          "Could not load food stock.",
          "بارگذاری موجودی مواد غذایی ناموفق بود.",
        ),
      );
    }
  }, [showError, t]);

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
      showError(
        error,
        t(
          "Could not load inventory tasks.",
          "بارگذاری وظایف انبار ناموفق بود.",
        ),
      );
    } finally {
      setTasksLoading(false);
    }
  }, [userRole, showError, t]);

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
      showError(
        error,
        t("Could not start the task.", "شروع وظیفه ناموفق بود."),
      );
    }
  };

  const handleCompleteTask = async (id: number) => {
    try {
      await apiFetch(`/tasks/${id}/complete/`, {
        method: "POST",
      });

      await loadTasks();
    } catch (error) {
      showError(
        error,
        t("Could not complete the task.", "تکمیل وظیفه ناموفق بود."),
      );
    }
  };

  // ==================== Validation helpers ====================

  const parseNonNegativeNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new ValidationError(
        isFa ? `${fieldName} الزامی است.` : `${fieldName} is required.`,
      );
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < 0) {
      throw new ValidationError(
        isFa
          ? `${fieldName} باید یک عدد معتبر و غیرمنفی باشد.`
          : `${fieldName} must be a valid non-negative number.`,
      );
    }

    return number;
  };

  const parsePositiveNumber = (value: string, fieldName: string) => {
    if (value.trim() === "") {
      throw new ValidationError(
        isFa ? `${fieldName} الزامی است.` : `${fieldName} is required.`,
      );
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number <= 0) {
      throw new ValidationError(
        isFa
          ? `${fieldName} باید بیشتر از صفر باشد.`
          : `${fieldName} must be greater than zero.`,
      );
    }

    return number;
  };

  const validateRequiredText = (value: string, fieldName: string) => {
    if (!value.trim()) {
      throw new ValidationError(
        isFa ? `${fieldName} الزامی است.` : `${fieldName} is required.`,
      );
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
        return t("In Stock", "موجود");
      case "LOW_STOCK":
        return t("Low Stock", "موجودی کم");
      case "OUT_OF_STOCK":
        return t("Out of Stock", "ناموجود");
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

  const getUnitLabel = (unit: string) => {
    switch (unit) {
      case "PIECE":
        return t("Piece", "عدد");
      case "KG":
        return t("Kilogram", "کیلوگرم");
      case "LITER":
        return t("Liter", "لیتر");
      case "BOX":
        return t("Box", "بسته");
      default:
        return unit;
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
        return t("Valid", "معتبر");
      case "EXPIRING_SOON":
        return t("Expiring Soon", "در آستانه انقضا");
      case "EXPIRED":
        return t("Expired", "منقضی‌شده");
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
      console.error(
        t("Could not decode the access token:", "رمز دسترسی قابل پردازش نبود:"),
        error,
      );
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
      const name = validateRequiredText(inventoryForm.name, t("Name", "نام"));

      const category = validateRequiredText(
        inventoryForm.category,
        t("Category", "دسته‌بندی"),
      );

      const unit = validateRequiredText(inventoryForm.unit, t("Unit", "واحد"));

      const quantity = parseNonNegativeNumber(
        inventoryForm.quantity,
        t("Quantity", "مقدار"),
      );

      const minimum_quantity = parseNonNegativeNumber(
        inventoryForm.minimum_quantity,
        t("Minimum quantity", "حداقل موجودی"),
      );

      const unit_price = parseNonNegativeNumber(
        inventoryForm.unit_price,
        t("Unit price", "قیمت واحد"),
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
          ? t(
              "Inventory item updated successfully.",
              "قلم انبار با موفقیت به‌روزرسانی شد.",
            )
          : t(
              "Inventory item added successfully.",
              "قلم انبار با موفقیت اضافه شد.",
            ),
      );
    } catch (error) {
      handleFormError(
        error,
        t("Could not save the inventory item.", "ذخیره قلم انبار ناموفق بود."),
      );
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
      setSuccessMessage(
        t(
          "Inventory item deleted successfully.",
          "قلم انبار با موفقیت حذف شد.",
        ),
      );
    } catch (error) {
      showError(
        error,
        t("Could not delete the inventory item.", "حذف قلم انبار ناموفق بود."),
      );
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
      setErrorMessage(
        t(
          "Please enter a quantity greater than zero.",
          "لطفاً مقداری بیشتر از صفر وارد کنید.",
        ),
      );
      return;
    }

    try {
      const quantity = parsePositiveNumber(
        stockMovementQuantity,
        t("Quantity", "مقدار"),
      );

      if (
        stockMovementType === "OUT" &&
        quantity > Number(stockMovementItem.quantity)
      ) {
        throw new ValidationError(
          t(
            "Stock Out quantity cannot be greater than available stock.",
            "مقدار خروج نمی‌تواند از موجودی قابل دسترس بیشتر باشد.",
          ),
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
          ? t(
              "Stock In completed successfully.",
              "ورود موجودی با موفقیت ثبت شد.",
            )
          : t(
              "Stock Out completed successfully.",
              "خروج موجودی با موفقیت ثبت شد.",
            ),
      );
    } catch (error) {
      handleFormError(
        error,
        t(
          "Could not record the stock movement.",
          "ثبت گردش موجودی ناموفق بود.",
        ),
      );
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
        throw new ValidationError(
          t("Please select a food item.", "لطفاً یک قلم غذایی انتخاب کنید."),
        );
      }

      if (!isEditing && !foodForm.quantity.trim()) {
        throw new ValidationError(
          t(
            "Please enter a quantity greater than zero.",
            "لطفاً مقداری بیشتر از صفر وارد کنید.",
          ),
        );
      }
      const item = parsePositiveNumber(
        foodForm.item,
        t("Food item", "قلم غذایی"),
      );

      if (!foodForm.expiration_date.trim()) {
        throw new ValidationError(
          t("Expiration date is required.", "تاریخ انقضا الزامی است."),
        );
      }

      const expirationDate = new Date(`${foodForm.expiration_date}T00:00:00`);

      if (Number.isNaN(expirationDate.getTime())) {
        throw new ValidationError(
          t("Expiration date must be valid.", "تاریخ انقضا معتبر نیست."),
        );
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
        payload.quantity = parsePositiveNumber(
          foodForm.quantity,
          t("Quantity", "مقدار"),
        );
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
          ? t(
              "Food stock updated successfully.",
              "موجودی ماده غذایی با موفقیت به‌روزرسانی شد.",
            )
          : t(
              "Food stock added successfully.",
              "موجودی ماده غذایی با موفقیت ثبت شد.",
            ),
      );
    } catch (error) {
      handleFormError(
        error,
        t(
          "Could not save the food stock.",
          "ذخیره موجودی ماده غذایی ناموفق بود.",
        ),
      );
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
      setSuccessMessage(
        t(
          "Food stock deleted successfully.",
          "موجودی ماده غذایی با موفقیت حذف شد.",
        ),
      );
    } catch (error) {
      showError(
        error,
        t(
          "Could not delete the food stock.",
          "حذف موجودی ماده غذایی ناموفق بود.",
        ),
      );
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
      setErrorMessage(
        t(
          "Please enter a quantity greater than zero.",
          "لطفاً مقداری بیشتر از صفر وارد کنید.",
        ),
      );
      return;
    }

    try {
      const quantity = parsePositiveNumber(
        foodMovementQuantity,
        t("Quantity", "مقدار"),
      );

      if (
        foodMovementType === "OUT" &&
        quantity > Number(foodMovementItem.quantity)
      ) {
        throw new ValidationError(
          t(
            "Stock Out quantity cannot be greater than available stock.",
            "مقدار خروج نمی‌تواند از موجودی قابل دسترس بیشتر باشد.",
          ),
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
          ? t(
              "Food stock In completed successfully.",
              "ورود موجودی ماده غذایی با موفقیت ثبت شد.",
            )
          : t(
              "Food stock Out completed successfully.",
              "خروج موجودی ماده غذایی با موفقیت ثبت شد.",
            ),
      );
    } catch (error) {
      handleFormError(
        error,
        t(
          "Could not record the food stock movement.",
          "ثبت گردش موجودی ماده غذایی ناموفق بود.",
        ),
      );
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

    return stock?.food_name ?? t("Unknown food", "ماده غذایی نامشخص");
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

    return formatLocalizedDate(date, language);
  };

  const formatCurrency = (amount: number | string) => {
    const value = Number(amount);

    if (!Number.isFinite(value)) return formatNumber(0, language);

    return formatNumber(value, language, { maximumFractionDigits: 2 });
  };

  // ==================== Task helpers ====================

  const getTaskStatusLabel = (status: string) => {
    switch (status) {
      case "PENDING":
        return t("Pending", "در انتظار");
      case "IN_PROGRESS":
        return t("In Progress", "در حال انجام");
      case "COMPLETED":
        return t("Completed", "تکمیل‌شده");
      case "CANCELLED":
        return t("Cancelled", "لغوشده");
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

  const getTaskPriorityLabel = (priority: string) => {
    switch (priority) {
      case "URGENT":
        return t("Urgent", "فوری");
      case "HIGH":
        return t("High", "زیاد");
      case "MEDIUM":
        return t("Medium", "متوسط");
      case "LOW":
        return t("Low", "کم");
      default:
        return priority.replaceAll("_", " ");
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
            {t("Loading inventory...", "در حال بارگذاری انبار...")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={direction}
      className="min-h-screen bg-slate-100 p-4 sm:p-6 lg:p-8"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ==================== Page Header ==================== */}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {t("Inventory Management", "مدیریت انبار")}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {t(
                "Manage supplies, food stock, and inventory tasks.",
                "مدیریت ملزومات، موجودی مواد غذایی و وظایف انبار.",
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {isManager && (
              <button
                type="button"
                onClick={openAddInventoryForm}
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                {t("+ Add Inventory Item", "+ افزودن قلم انبار")}
              </button>
            )}

            <button
              type="button"
              onClick={openAddFoodForm}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              {t("+ Add Food Stock", "+ ثبت موجودی غذایی")}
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
              {t("Inventory Items", "اقلام انبار")}
            </p>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {formatNumber(totalInventoryItems, language)}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {t("Registered supply items", "اقلام ملزومات ثبت‌شده")}
            </p>
          </div>

          <div className="rounded-2xl border border-yellow-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-yellow-700">
              {t("Low Stock", "موجودی کم")}
            </p>

            <p className="mt-3 text-3xl font-bold text-yellow-700">
              {formatNumber(lowStockItemsCount, language)}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {t(
                "Items with quantity above zero and at or below minimum quantity",
                "اقلامی که موجودی آن‌ها بیشتر از صفر و برابر یا کمتر از حداقل موجودی است",
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-red-700">
              {t("Out of Stock", "ناموجود")}
            </p>

            <p className="mt-3 text-3xl font-bold text-red-700">
              {formatNumber(outOfStockItemsCount, language)}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {t("Items requiring replenishment", "اقلام نیازمند تأمین مجدد")}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-emerald-700">
              {t("Food Stock Records", "سوابق موجودی مواد غذایی")}
            </p>

            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {formatNumber(totalFoodStockRecords, language)}
            </p>

            <p className="mt-2 text-xs text-slate-400">
              {t("Food batches registered", "بچ‌های مواد غذایی ثبت‌شده")}
            </p>
          </div>
        </section>

        {/* ==================== Food Alerts ==================== */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4">
            <p className="text-sm font-medium text-yellow-800">
              {t("Low Food Stock", "موجودی کم مواد غذایی")}
            </p>

            <p className="mt-2 text-2xl font-bold text-yellow-900">
              {formatNumber(lowFoodStockCount, language)}
            </p>
          </div>

          <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm font-medium text-orange-800">
              {t("Expiring Soon", "در آستانه انقضا")}
            </p>

            <p className="mt-2 text-2xl font-bold text-orange-900">
              {formatNumber(expiringFoodCount, language)}
            </p>
            <p className="mt-1 text-xs text-orange-700">
              {t(
                "Expiring within the next three days",
                "موادی که طی سه روز آینده منقضی می‌شوند",
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800">
              {t("Expired Food", "مواد غذایی منقضی‌شده")}
            </p>

            <p className="mt-2 text-2xl font-bold text-red-900">
              {formatNumber(expiredFoodCount, language)}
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
                  {t("My Inventory Tasks", "وظایف انبار من")}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "Tasks assigned to the inventory team.",
                    "وظایف محول‌شده به تیم انبار.",
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadTasks()}
                disabled={tasksLoading}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tasksLoading
                  ? t("Refreshing...", "در حال تازه‌سازی...")
                  : t("Refresh Tasks", "تازه‌سازی وظایف")}
              </button>
            </div>

            {/* Active / History Tabs */}
            <div className="mb-6 border-b border-slate-200">
              <div
                className="flex gap-6"
                role="tablist"
                aria-label={t(
                  "Inventory task categories",
                  "دسته‌بندی وظایف انبار",
                )}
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
                  {t("Active", "فعال")}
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
                  {t("History", "سوابق")}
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
                    {t("🔍 Search & Filter", "🔍 جست‌وجو و فیلتر")}
                  </span>

                  {(taskSearch || taskStatusFilter || taskPriorityFilter) && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {t("Active", "فعال")}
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
                        {t("Search", "جست‌وجو")}
                      </label>
                      <input
                        id="inventory-task-search"
                        type="search"
                        value={taskSearch}
                        onChange={(event) => setTaskSearch(event.target.value)}
                        placeholder={t("Search tasks...", "جست‌وجوی وظایف...")}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inventory-task-status"
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        {t("Status", "وضعیت")}
                      </label>
                      <select
                        id="inventory-task-status"
                        value={taskStatusFilter}
                        onChange={(event) =>
                          setTaskStatusFilter(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">
                          {t("All Statuses", "همه وضعیت‌ها")}
                        </option>
                        <option value="PENDING">
                          {t("Pending", "در انتظار")}
                        </option>
                        <option value="IN_PROGRESS">
                          {t("In Progress", "در حال انجام")}
                        </option>
                        <option value="COMPLETED">
                          {t("Completed", "تکمیل‌شده")}
                        </option>
                        <option value="CANCELLED">
                          {t("Cancelled", "لغوشده")}
                        </option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="inventory-task-priority"
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        {t("Priority", "اولویت")}
                      </label>
                      <select
                        id="inventory-task-priority"
                        value={taskPriorityFilter}
                        onChange={(event) =>
                          setTaskPriorityFilter(event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">
                          {t("All Priorities", "همه اولویت‌ها")}
                        </option>
                        <option value="LOW">{t("Low", "کم")}</option>
                        <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                        <option value="HIGH">{t("High", "زیاد")}</option>
                        <option value="URGENT">{t("Urgent", "فوری")}</option>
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
                        {t("Clear Filters", "پاک کردن فیلترها")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {tasksLoading && generalTasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {t("Loading tasks...", "در حال بارگذاری وظایف...")}
                </div>
              ) : filteredGeneralTasks.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="font-medium text-slate-700">
                    {t(
                      "No inventory tasks found.",
                      "وظیفه‌ای برای انبار پیدا نشد.",
                    )}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {t(
                      "Assigned tasks will appear here.",
                      "وظایف محول‌شده در اینجا نمایش داده می‌شوند.",
                    )}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">
                          {t("Task", "وظیفه")}
                        </th>

                        <th className="px-5 py-4 font-semibold">
                          {t("Priority", "اولویت")}
                        </th>

                        <th className="px-5 py-4 font-semibold">
                          {t("Status", "وضعیت")}
                        </th>

                        <th className="px-5 py-4 font-semibold">
                          {t("Assigned To", "مسئول")}
                        </th>

                        <th className="px-5 py-4 text-right font-semibold">
                          {t("Actions", "عملیات")}
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {filteredGeneralTasks.map((task) => (
                        <tr
                          key={formatNumber(task.id, language)}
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
                                {t("Room", "اتاق")}: {task.room_number}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getTaskPriorityClass(
                                task.priority,
                              )}`}
                            >
                              {getTaskPriorityLabel(task.priority)}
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
                            {task.assigned_to_name ||
                              t("Unassigned", "تخصیص‌نیافته")}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              {task.status === "PENDING" && (
                                <button
                                  type="button"
                                  onClick={() => void handleStartTask(task.id)}
                                  className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                >
                                  {t("Start", "شروع")}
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
                                  {t("Complete", "تکمیل")}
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
                {t("General Inventory", "موجودی عمومی")}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {t(
                  "Track supplies, equipment, and consumable items.",
                  "ملزومات، تجهیزات و اقلام مصرفی را پیگیری کنید.",
                )}
              </p>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => void loadInventory()}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                {t("Refresh", "تازه‌سازی")}
              </button>
            </div>
          </div>
          {/* Inventory Tabs */}
          <div className="mb-6 border-b border-slate-200">
            <div
              className="flex gap-6"
              role="tablist"
              aria-label={t("Inventory status", "وضعیت موجودی انبار")}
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
                {t("Active", "فعال")}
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
                {t("History", "سوابق")}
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
                  {t("🔍 Search & Filter", "🔍 جست‌وجو و فیلتر")}
                </span>

                {(inventorySearch || inventoryCategory || inventoryStatus) && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    {t("Active", "فعال")}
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
                      {t("Search", "جست‌وجو")}
                    </label>
                    <input
                      id="inventory-search"
                      type="search"
                      value={inventorySearch}
                      onChange={(event) =>
                        setInventorySearch(event.target.value)
                      }
                      placeholder={t(
                        "Search inventory...",
                        "جست‌وجوی اقلام انبار...",
                      )}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inventory-category"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      {t("Category", "دسته‌بندی")}
                    </label>
                    <select
                      id="inventory-category"
                      value={inventoryCategory}
                      onChange={(event) =>
                        setInventoryCategory(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">
                        {t("All categories", "همه دسته‌بندی‌ها")}
                      </option>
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
                      {t("Stock Status", "وضعیت موجودی")}
                    </label>
                    <select
                      id="inventory-status"
                      value={inventoryStatus}
                      onChange={(event) =>
                        setInventoryStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">
                        {t("All statuses", "همه وضعیت‌ها")}
                      </option>
                      <option value="IN_STOCK">{t("In Stock", "موجود")}</option>
                      <option value="LOW_STOCK">
                        {t("Low Stock", "موجودی کم")}
                      </option>
                      <option value="OUT_OF_STOCK">
                        {t("Out of Stock", "ناموجود")}
                      </option>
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
                      {t("Clear Filters", "پاک کردن فیلترها")}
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
                {t("Showing", "نمایش")}{" "}
                <span className="font-semibold text-slate-700">
                  {formatNumber(filteredInventoryItems.length, language)}
                </span>{" "}
                {isFa
                  ? `از ${formatNumber(inventoryItems.length, language)} قلم`
                  : `of ${formatNumber(inventoryItems.length, language)} items`}
              </p>
            </div>

            {/* Inventory table */}
            {filteredInventoryItems.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-semibold text-slate-700">
                  {t("No inventory items found.", "قلمی در انبار پیدا نشد.")}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "Try changing your search or filters.",
                    "عبارت جست‌وجو یا فیلترها را تغییر دهید.",
                  )}
                </p>

                {isManager && (
                  <button
                    type="button"
                    onClick={openAddInventoryForm}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    {t("Add Inventory Item", "افزودن قلم انبار")}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">
                        {t("Item", "قلم")}
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        {t("Category", "دسته‌بندی")}
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        {t("Quantity", "مقدار")}
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        {t("Minimum", "حداقل")}
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        {t("Unit Price", "قیمت واحد")}
                      </th>
                      <th className="px-5 py-4 font-semibold">
                        {t("Status", "وضعیت")}
                      </th>
                      <th className="px-5 py-4 text-right font-semibold">
                        {t("Actions", "عملیات")}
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
                              {formatNumber(item.quantity, language)}
                            </span>{" "}
                            <span className="text-xs text-slate-500">
                              {getUnitLabel(item.unit)}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {formatNumber(item.minimum_quantity, language)}{" "}
                            {getUnitLabel(item.unit)}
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
                                {t("Stock", "موجودی")}
                              </button>

                              {isManager && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditInventoryForm(item)}
                                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                  >
                                    {t("Edit", "ویرایش")}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setInventoryItemToDelete(item)
                                    }
                                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                  >
                                    {t("Delete", "حذف")}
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
                {t("Food Inventory", "انبار مواد غذایی")}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {t(
                  "Monitor food quantities, expiration dates, and stock movements.",
                  "مقدار مواد غذایی، تاریخ انقضا و گردش موجودی را مدیریت کنید.",
                )}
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
                {t("Refresh", "تازه‌سازی")}
              </button>
            </div>
          </div>

          {/* Food Inventory Tabs */}
          <div className="mb-6 border-b border-slate-200">
            <div
              className="flex gap-6"
              role="tablist"
              aria-label={t("Food inventory status", "وضعیت انبار مواد غذایی")}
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
                {t("Active", "فعال")}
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
                {t("History", "سوابق")}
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
                  {t("🔍 Search & Filter", "🔍 جست‌وجو و فیلتر")}
                </span>
                {(foodSearch ||
                  foodCategory ||
                  foodStockStatus ||
                  foodExpiryStatus) && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    {t("Active", "فعال")}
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
                      {t("Search", "جست‌وجو")}
                    </label>
                    <input
                      type="search"
                      value={foodSearch}
                      onChange={(event) => setFoodSearch(event.target.value)}
                      placeholder={t(
                        "Search food...",
                        "جست‌وجوی مواد غذایی...",
                      )}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Category", "دسته‌بندی")}
                    </label>
                    <select
                      value={foodCategory}
                      onChange={(event) => setFoodCategory(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">
                        {t("All categories", "همه دسته‌بندی‌ها")}
                      </option>
                      {foodCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Stock Status", "وضعیت موجودی")}
                    </label>
                    <select
                      value={foodStockStatus}
                      onChange={(event) =>
                        setFoodStockStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">
                        {t("All statuses", "همه وضعیت‌ها")}
                      </option>
                      <option value="IN_STOCK">{t("In Stock", "موجود")}</option>
                      <option value="LOW_STOCK">
                        {t("Low Stock", "موجودی کم")}
                      </option>
                      <option value="OUT_OF_STOCK">
                        {t("Out of Stock", "ناموجود")}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Expiration Status", "وضعیت انقضا")}
                    </label>
                    <select
                      value={foodExpiryStatus}
                      onChange={(event) =>
                        setFoodExpiryStatus(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">
                        {t("All expiration statuses", "همه وضعیت‌های انقضا")}
                      </option>
                      <option value="VALID">{t("Valid", "معتبر")}</option>
                      <option value="EXPIRING_SOON">
                        {t("Expiring Soon", "در آستانه انقضا")}
                      </option>
                      <option value="EXPIRED">
                        {t("Expired", "منقضی‌شده")}
                      </option>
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
                      {t("Clear Filters", "پاک کردن فیلترها")}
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
                {t("Showing", "نمایش")}{" "}
                <span className="font-semibold text-slate-700">
                  {formatNumber(filteredFoodStocks.length, language)}
                </span>{" "}
                {isFa
                  ? `از ${formatNumber(foodStocks.length, language)} رکورد موجودی مواد غذایی`
                  : `of ${formatNumber(foodStocks.length, language)} food stock records`}
              </p>
            </div>

            {/* Food inventory table */}

            {filteredFoodStocks.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-semibold text-slate-700">
                  {t(
                    "No food stock records found.",
                    "رکوردی از موجودی مواد غذایی پیدا نشد.",
                  )}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "Try changing your search or filters.",
                    "عبارت جست‌وجو یا فیلترها را تغییر دهید.",
                  )}
                </p>

                <button
                  type="button"
                  onClick={openAddFoodForm}
                  className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  {t("Add Food Stock", "ثبت موجودی مواد غذایی")}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">
                        {t("Food", "ماده غذایی")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Category", "دسته‌بندی")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Batch Quantity", "مقدار بچ")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Total Quantity", "مقدار کل")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Expiration Date", "تاریخ انقضا")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Stock Status", "وضعیت موجودی")}
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        {t("Expiry Status", "وضعیت انقضا")}
                      </th>
                      <th className="px-5 py-4 text-right font-semibold">
                        {t("Actions", "عملیات")}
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
                            {formatNumber(stock.quantity, language)}{" "}
                            {getUnitLabel(stock.food_unit)}
                          </td>

                          <td className="px-5 py-4 font-semibold text-slate-900">
                            {formatNumber(stock.quantity, language)}{" "}
                            {getUnitLabel(stock.food_unit)}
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
                                {t("Stock", "موجودی")}
                              </button>

                              {isManager && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditFoodForm(stock)}
                                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                                  >
                                    {t("Edit", "ویرایش")}
                                  </button>

                                  {!stock.has_movements && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFoodStockToDelete(stock)
                                      }
                                      className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                    >
                                      {t("Delete", "حذف")}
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
                      ? t("Edit Inventory Item", "ویرایش قلم انبار")
                      : t("Add Inventory Item", "افزودن قلم انبار")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {t(
                      "Enter the inventory item details.",
                      "اطلاعات قلم انبار را وارد کنید.",
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeInventoryForm}
                  disabled={saving}
                  aria-label={t("Close form", "بستن فرم")}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleInventorySubmit} className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Name *", "نام *")}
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
                    placeholder={t("e.g. Shampoo", "مثلاً شامپو")}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Category *", "دسته‌بندی *")}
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
                      placeholder={t("e.g. Cleaning", "مثلاً نظافت")}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Unit *", "واحد *")}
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
                      <option value="PIECE">{t("Piece", "عدد")}</option>
                      <option value="KG">{t("Kilogram", "کیلوگرم")}</option>
                      <option value="LITER">{t("Liter", "لیتر")}</option>
                      <option value="BOX">{t("Box", "بسته")}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Quantity *", "مقدار *")}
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
                        {t(
                          "Stock quantity can only be changed through Stock In or Stock Out.",
                          "مقدار موجودی فقط از طریق ورود یا خروج موجودی قابل تغییر است.",
                        )}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Minimum *", "حداقل *")}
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
                      {t("Unit Price *", "قیمت واحد *")}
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
                    {t("Description", "توضیحات")}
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
                    placeholder={t("Optional details...", "توضیحات اختیاری...")}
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
                    {t("Cancel", "انصراف")}
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? t("Saving...", "در حال ذخیره...")
                      : editingInventoryItem
                        ? t("Save Changes", "ذخیره تغییرات")
                        : t("Add Item", "افزودن قلم")}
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
                    {editingFoodStock
                      ? t("Edit Food Stock", "ویرایش موجودی مواد غذایی")
                      : t("Add Food Stock", "ثبت موجودی مواد غذایی")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {t(
                      "Record a food batch and its expiration date.",
                      "یک بچ مواد غذایی و تاریخ انقضای آن را ثبت کنید.",
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeFoodForm}
                  disabled={saving}
                  aria-label={t("Close form", "بستن فرم")}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleFoodSubmit} className="space-y-4 p-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Food Item *", "قلم غذایی *")}
                  </label>

                  <select
                    required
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
                        ? t("Loading foods...", "در حال بارگذاری مواد غذایی...")
                        : foodItems.length === 0
                          ? t(
                              "No food items available",
                              "ماده غذایی‌ای در دسترس نیست",
                            )
                          : t(
                              "Select a food item",
                              "یک ماده غذایی انتخاب کنید",
                            )}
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
                      {t(
                        "No food items are available. Create a food item first.",
                        "هیچ ماده غذایی‌ای در دسترس نیست. ابتدا یک ماده غذایی ایجاد کنید.",
                      )}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Quantity *", "مقدار *")}
                    </label>

                    <input
                      required={!editingFoodStock}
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
                        {t(
                          "Stock quantity can only be changed through Stock In or Stock Out.",
                          "مقدار موجودی فقط از طریق ورود یا خروج موجودی قابل تغییر است.",
                        )}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      {t("Expiration Date *", "تاریخ انقضا *")}
                    </label>

                    <LocalizedDatePicker
                      value={foodForm.expiration_date}
                      onChange={(value) =>
                        setFoodForm((previous) => ({
                          ...previous,
                          expiration_date: value,
                        }))
                      }
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Description", "توضیحات")}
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
                    placeholder={t(
                      "Optional batch details...",
                      "توضیحات اختیاری بچ...",
                    )}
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
                    {t("Cancel", "انصراف")}
                  </button>

                  <button
                    type="submit"
                    disabled={saving || foodsLoading || foodItems.length === 0}
                    className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? t("Saving...", "در حال ذخیره...")
                      : editingFoodStock
                        ? t("Save Changes", "ذخیره تغییرات")
                        : t("Add Food Stock", "ثبت موجودی مواد غذایی")}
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
                  {t("Stock Movement", "گردش موجودی")}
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
                    {t("Stock In", "ورود موجودی")}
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
                    {t("Stock Out", "خروج موجودی")}
                  </button>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  {t("Item", "قلم")}: {stockMovementItem.name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t("Available", "موجودی قابل دسترس")}:{" "}
                  {formatNumber(stockMovementItem.quantity, language)}{" "}
                  {getUnitLabel(stockMovementItem.unit)}
                </p>
              </div>

              <form
                onSubmit={handleStockMovementSubmit}
                className="space-y-4 p-5"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Quantity *", "مقدار *")}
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
                    {t("Description", "توضیحات")}
                  </label>

                  <textarea
                    rows={3}
                    value={stockMovementDescription}
                    onChange={(event) =>
                      setStockMovementDescription(event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    placeholder={t(
                      "Optional reason for this movement...",
                      "دلیل اختیاری این گردش...",
                    )}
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
                    {t("Cancel", "انصراف")}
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
                      ? t("Processing...", "در حال پردازش...")
                      : stockMovementType === "IN"
                        ? t("Confirm Stock In", "تأیید ورود موجودی")
                        : t("Confirm Stock Out", "تأیید خروج موجودی")}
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
                  {t("Food Stock Movement", "گردش موجودی مواد غذایی")}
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
                    {t("Stock In", "ورود موجودی")}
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
                    {t("Stock Out", "خروج موجودی")}
                  </button>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  {t("Food", "ماده غذایی")}: {foodMovementItem.food_name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t("Batch quantity", "مقدار بچ")}:{" "}
                  {formatNumber(foodMovementItem.quantity, language)}{" "}
                  {getUnitLabel(foodMovementItem.food_unit)}
                </p>
              </div>

              <form
                onSubmit={handleFoodMovementSubmit}
                className="space-y-4 p-5"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t("Quantity *", "مقدار *")}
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
                    {t("Description", "توضیحات")}
                  </label>

                  <textarea
                    rows={3}
                    value={foodMovementDescription}
                    onChange={(event) =>
                      setFoodMovementDescription(event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                    placeholder={t(
                      "Optional reason for this movement...",
                      "دلیل اختیاری این گردش...",
                    )}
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
                    {t("Cancel", "انصراف")}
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
                      ? t("Processing...", "در حال پردازش...")
                      : foodMovementType === "IN"
                        ? t("Confirm Stock In", "تأیید ورود موجودی")
                        : t("Confirm Stock Out", "تأیید خروج موجودی")}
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
                {t("Delete Inventory Item?", "حذف قلم انبار؟")}
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                {t(
                  "Are you sure you want to delete",
                  "آیا مطمئن هستید که می‌خواهید حذف کنید",
                )}{" "}
                <span className="font-semibold text-slate-900">
                  {inventoryItemToDelete.name}
                </span>
                {t(
                  "? This action cannot be undone.",
                  "؟ این عملیات قابل بازگشت نیست.",
                )}
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setInventoryItemToDelete(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel", "انصراف")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteInventoryItem()}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  {t("Delete", "حذف")}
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
                {t("Delete Food Stock?", "حذف موجودی ماده غذایی؟")}
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                {t(
                  "Are you sure you want to delete the stock record for",
                  "آیا مطمئن هستید که می‌خواهید رکورد موجودی این ماده غذایی را حذف کنید:",
                )}{" "}
                <span className="font-semibold text-slate-900">
                  {foodStockToDelete.food_name}
                </span>
                {t(
                  "? This action cannot be undone.",
                  "؟ این عملیات قابل بازگشت نیست.",
                )}
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFoodStockToDelete(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteFoodStock()}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  {t("Delete", "حذف")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== Page Footer ==================== */}

        <footer className="pb-2 text-center text-xs text-slate-400">
          {t(
            "Hotel Management System · Inventory Management",
            "سیستم مدیریت هتل · مدیریت انبار",
          )}
        </footer>
      </div>
    </div>
  );
}
