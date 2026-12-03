"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";
import { formatDate } from "@/i18n/date";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

interface Room {
  id: number;
  number: string;
}

interface Asset {
  id: number;
  code: string;
  name: string;
  room: number | null;
  room_number: string | null;
  maintenance_skill: number | null;
}

interface Skill {
  id: number;
  name: string;
}

interface Employee {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  maintenance_skill_ids: number[];
}

interface MaintenanceTicket {
  id: number;
  room: number;
  room_number: string;
  asset: number | null;
  asset_name: string;
  skill: number | null;
  skill_name: string;
  assigned_to: number | null;
  assigned_to_name: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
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

type DisplayTask =
  | {
      kind: "MAINTENANCE";
      task: MaintenanceTicket;
    }
  | {
      kind: "GENERAL";
      task: GeneralTask;
    };

type MaintenanceTab = "ACTIVE" | "HISTORY";
type PreventiveTab = "ALL" | "UPCOMING" | "OVERDUE" | "INACTIVE" | "HISTORY";
type UserRole = string;

interface PreventivePlan {
  id: number;
  asset: number;
  asset_code: string;
  asset_name: string;
  title: string;
  description: string;
  interval_days: number;
  last_service_date: string | null;
  next_due_date: string;
  assigned_to: number | null;
  assigned_to_name: string | null;
  is_active: boolean;
  is_overdue: boolean;
  created_by: number | null;
  created_by_name: string | null;
  skill_warning: string | null;
}

interface PreventiveRecord {
  id: number;
  plan: number | null;
  plan_title: string | null;
  asset: number;
  asset_code: string;
  asset_name: string;
  serviced_on: string;
  performed_by: number | null;
  performed_by_name: string | null;
  description: string;
  cost: string | number;
  created_at: string;
}

interface DecodedToken {
  role?: string;
}

function getList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (
    data !== null &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results as T[];
  }

  return [];
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function priorityClass(priority: string) {
  switch (priority) {
    case "URGENT":
      return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200";
    case "HIGH":
      return "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200";
    case "MEDIUM":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
    case "LOW":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function statusClass(status: string) {
  switch (status) {
    case "OPEN":
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
    case "IN_PROGRESS":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200";
    case "RESOLVED":
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200";
    case "CLOSED":
    case "CANCELLED":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default function MaintenancePage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isFa = language === "fa";
  const t = useCallback((en: string, fa: string) => (isFa ? fa : en), [isFa]);
  const translateStatus = useCallback(
    (value: string) => {
      const labels: Record<string, string> = {
        OPEN: "باز",
        IN_PROGRESS: "در حال انجام",
        RESOLVED: "رفع‌شده",
        CLOSED: "بسته‌شده",
        PENDING: "در انتظار",
        COMPLETED: "تکمیل‌شده",
        CANCELLED: "لغوشده",
        ACTIVE: "فعال",
        OVERDUE: "عقب‌افتاده",
        INACTIVE: "غیرفعال",
      };
      return isFa
        ? labels[value] || value.replace(/_/g, " ")
        : value.replace(/_/g, " ");
    },
    [isFa],
  );
  const translatePriority = useCallback(
    (value: string) => {
      const labels: Record<string, string> = {
        LOW: "کم",
        MEDIUM: "متوسط",
        HIGH: "زیاد",
        URGENT: "فوری",
      };
      return isFa ? labels[value] || value : value;
    },
    [isFa],
  );
  const formatLocalizedDateTime = useCallback(
    (value: string | null) => {
      if (!value) return "—";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "—";
      return new Intl.DateTimeFormat(isFa ? "fa-IR" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    },
    [isFa],
  );

  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [generalTasks, setGeneralTasks] = useState<GeneralTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [preventivePlans, setPreventivePlans] = useState<PreventivePlan[]>([]);
  const [preventiveRecords, setPreventiveRecords] = useState<
    PreventiveRecord[]
  >([]);
  const [preventiveTab, setPreventiveTab] = useState<PreventiveTab>("ALL");
  const [preventiveSearch, setPreventiveSearch] = useState("");
  const [showPreventiveFilters, setShowPreventiveFilters] = useState(false);
  const [preventiveStatusFilter, setPreventiveStatusFilter] = useState("");
  const [preventiveDueDateFilter, setPreventiveDueDateFilter] = useState("");
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PreventivePlan | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [servicePlan, setServicePlan] = useState<PreventivePlan | null>(null);
  const [planToDeactivate, setPlanToDeactivate] =
    useState<PreventivePlan | null>(null);
  const [savingService, setSavingService] = useState(false);
  const [planAsset, setPlanAsset] = useState("");
  const [planTitle, setPlanTitle] = useState("");
  const [planDescription, setPlanDescription] = useState("");
  const [planInterval, setPlanInterval] = useState("90");
  const [planLastService, setPlanLastService] = useState("");
  const [planAssignedTo, setPlanAssignedTo] = useState("");
  const selectedPlanAsset = assets.find(
    (item) => item.id === Number(planAsset),
  );

  const selectedPlanEmployee = employees.find(
    (employee) => employee.id === Number(planAssignedTo),
  );

  const requiredSkill = skills.find(
    (item) => item.id === selectedPlanAsset?.maintenance_skill,
  );

  const hasRequiredSkill =
    !selectedPlanAsset?.maintenance_skill ||
    !selectedPlanEmployee ||
    selectedPlanEmployee.maintenance_skill_ids.includes(
      selectedPlanAsset.maintenance_skill,
    );

  const planSkillWarning =
    selectedPlanAsset?.maintenance_skill &&
    selectedPlanEmployee &&
    !hasRequiredSkill
      ? `${t("Warning: This employee does not have the required skill", "هشدار: این کارمند مهارت موردنیاز را ندارد")} (${requiredSkill?.name || t("Unknown skill", "مهارت نامشخص")}).`
      : null;
  const [serviceDate, setServiceDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [serviceDescription, setServiceDescription] = useState("");
  const [serviceCost, setServiceCost] = useState("0");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] = useState<MaintenanceTab>("ACTIVE");

  const [showFilters, setShowFilters] = useState(false);
  const [roomFilter, setRoomFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // اعمال فیلترهای ارسال‌شده از داشبورد
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const requestedPriority = params.get("priority");
    const requestedStatus = params.get("status");

    if (requestedPriority === "URGENT") {
      setPriorityFilter("URGENT");
      setActiveTab("ACTIVE");
      setShowFilters(true);
    }

    if (requestedStatus === "OPEN") {
      setStatusFilter("OPEN");
      setActiveTab("ACTIVE");
      setShowFilters(true);
    }
  }, []);

  const [room, setRoom] = useState("");
  const [asset, setAsset] = useState("");
  const [skill, setSkill] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  const isManager = currentRole === "MANAGER";
  const isMaintenance = currentRole === "MAINTENANCE";
  const hasPageAccess = isManager || isMaintenance;

  useEffect(() => {
    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        setCurrentRole("UNAUTHENTICATED");
        setLoading(false);
        return;
      }

      const decoded = jwtDecode<DecodedToken>(token);

      setCurrentRole(decoded.role ?? "UNKNOWN");
    } catch {
      setCurrentRole("UNKNOWN");
      setLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (currentRole !== "MANAGER" && currentRole !== "MAINTENANCE") {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const requests = [
        apiFetch("/maintenance/"),
        apiFetch("/rooms/"),
        apiFetch("/users/maintenance-skills/"),
        isMaintenance ? apiFetch("/tasks/") : Promise.resolve([]),
        apiFetch("/preventive-maintenance-plans/"),
        apiFetch("/preventive-maintenance-records/"),
      ] as const;

      const [
        ticketsData,
        roomsData,
        skillsData,
        tasksData,
        plansData,
        recordsData,
      ] = await Promise.all(requests);

      setPreventivePlans(getList<PreventivePlan>(plansData));
      setPreventiveRecords(getList<PreventiveRecord>(recordsData));

      setTickets(getList<MaintenanceTicket>(ticketsData));
      setRooms(getList<Room>(roomsData));
      setSkills(getList<Skill>(skillsData));

      setGeneralTasks(isMaintenance ? getList<GeneralTask>(tasksData) : []);

      if (isManager) {
        const [assetsData, employeesData] = await Promise.all([
          apiFetch("/assets/"),
          apiFetch("/users/"),
        ]);

        setAssets(getList<Asset>(assetsData));

        setEmployees(
          getList<Employee>(employeesData).filter(
            (employee) => employee.role === "MAINTENANCE" && employee.is_active,
          ),
        );
      } else {
        setAssets([]);
        setEmployees([]);
      }
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          t(
            "Failed to load maintenance data. Please try again.",
            "بارگذاری اطلاعات تعمیر و نگهداری ناموفق بود. دوباره تلاش کنید.",
          ),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [currentRole, isManager, isMaintenance, showGlobalError, t]);

  useEffect(() => {
    if (currentRole === null) return;

    void loadData();
  }, [currentRole, loadData]);

  const selectedRoomId = room ? Number(room) : null;

  const availableAssets = useMemo(
    () =>
      assets.filter(
        (item) => item.room === null || item.room === selectedRoomId,
      ),
    [assets, selectedRoomId],
  );

  const filterAssets = useMemo(() => {
    const uniqueAssets = new Map<number, string>();

    tickets.forEach((ticket) => {
      if (ticket.asset !== null) {
        uniqueAssets.set(ticket.asset, ticket.asset_name);
      }
    });

    generalTasks.forEach((task) => {
      if (task.asset !== null && task.asset_name) {
        uniqueAssets.set(task.asset, task.asset_name);
      }
    });

    return Array.from(uniqueAssets.entries()).map(([id, name]) => ({
      id,
      name,
    }));
  }, [tickets, generalTasks]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isManager) {
      showGlobalError(
        t(
          "You do not have permission to create maintenance tickets.",
          "شما مجوز ایجاد درخواست تعمیر و نگهداری را ندارید.",
        ),
      );
      return;
    }

    try {
      setCreating(true);
      setSuccess("");

      await apiFetch("/maintenance/", {
        method: "POST",
        body: JSON.stringify({
          room: Number(room),
          asset: asset ? Number(asset) : null,
          skill: skill ? Number(skill) : null,
          assigned_to: assignedTo ? Number(assignedTo) : null,
          title: title.trim(),
          description: description.trim(),
          priority,
        }),
      });

      setRoom("");
      setAsset("");
      setSkill("");
      setAssignedTo("");
      setTitle("");
      setDescription("");
      setPriority("MEDIUM");
      setShowCreateForm(false);

      setSuccess(
        t(
          "Maintenance ticket created successfully.",
          "درخواست تعمیر با موفقیت ایجاد شد.",
        ),
      );

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          t(
            "Failed to create maintenance ticket.",
            "ایجاد درخواست تعمیر ناموفق بود.",
          ),
        ),
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleTicketAction(
    id: number,
    action: "start" | "resolve" | "close",
  ) {
    if (!hasPageAccess || (action === "close" && !isManager)) {
      return;
    }

    const actionKey = `maintenance-${id}`;

    try {
      setActionLoading(actionKey);
      setSuccess("");

      await apiFetch(`/maintenance/${id}/${action}/`, {
        method: "POST",
      });

      const messages = {
        start: t(
          "Maintenance ticket started.",
          "رسیدگی به درخواست تعمیر آغاز شد.",
        ),
        resolve: t(
          "Maintenance ticket resolved.",
          "مشکل درخواست تعمیر رفع شد.",
        ),
        close: t("Maintenance ticket closed.", "درخواست تعمیر بسته شد."),
      };

      setSuccess(messages[action]);

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          action === "start"
            ? t(
                "Failed to start maintenance ticket.",
                "شروع درخواست تعمیر ناموفق بود.",
              )
            : action === "resolve"
              ? t(
                  "Failed to resolve maintenance ticket.",
                  "رفع مشکل درخواست تعمیر ناموفق بود.",
                )
              : t(
                  "Failed to close maintenance ticket.",
                  "بستن درخواست تعمیر ناموفق بود.",
                ),
        ),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleGeneralTaskAction(
    id: number,
    action: "start" | "complete",
  ) {
    if (!isMaintenance) return;

    const actionKey = `task-${id}`;

    try {
      setActionLoading(actionKey);
      setSuccess("");

      if (action === "start") {
        await apiFetch(`/tasks/${id}/`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "IN_PROGRESS",
          }),
        });
      } else {
        await apiFetch(`/tasks/${id}/complete/`, {
          method: "POST",
        });
      }

      setSuccess(
        action === "start"
          ? t("Task started successfully.", "وظیفه با موفقیت آغاز شد.")
          : t("Task completed successfully.", "وظیفه با موفقیت تکمیل شد."),
      );

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          action === "start"
            ? t("Failed to start task.", "شروع وظیفه ناموفق بود.")
            : t("Failed to complete task.", "تکمیل وظیفه ناموفق بود."),
        ),
      );
    } finally {
      setActionLoading(null);
    }
  }

  function resetPlanForm() {
    setEditingPlan(null);
    setPlanAsset("");
    setPlanTitle("");
    setPlanDescription("");
    setPlanInterval("");
    setPlanLastService("");
    setPlanAssignedTo("");
  }

  function openPlanForm(plan?: PreventivePlan) {
    if (plan) {
      setEditingPlan(plan);
      setPlanAsset(String(plan.asset));
      setPlanTitle(plan.title);
      setPlanDescription(plan.description || "");
      setPlanInterval(String(plan.interval_days));
      setPlanLastService(plan.last_service_date || "");
      setPlanAssignedTo(plan.assigned_to ? String(plan.assigned_to) : "");
    } else {
      resetPlanForm();
    }
    setShowPlanForm(true);
    setSuccess("");
  }

  async function handleSavePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isManager) return;

    try {
      setSavingPlan(true);

      const intervalDays = Number(planInterval);

      if (!Number.isInteger(intervalDays) || intervalDays < 1) {
        showGlobalError(
          t(
            "Interval must be a positive whole number of days.",
            "بازه باید یک عدد صحیح مثبت بر حسب روز باشد.",
          ),
        );
        return;
      }

      const baseDate = planLastService || new Date().toISOString().slice(0, 10);

      const [year, month, day] = baseDate.split("-").map(Number);
      const nextDate = new Date(Date.UTC(year, month - 1, day));
      nextDate.setUTCDate(nextDate.getUTCDate() + intervalDays);

      const calculatedNextDueDate = nextDate.toISOString().slice(0, 10);

      const payload = {
        asset: Number(planAsset),
        title: planTitle.trim(),
        description: planDescription.trim(),
        interval_days: intervalDays,
        last_service_date: planLastService || null,
        next_due_date: calculatedNextDueDate,
        assigned_to: planAssignedTo ? Number(planAssignedTo) : null,
      };

      await apiFetch(
        editingPlan
          ? `/preventive-maintenance-plans/${editingPlan.id}/`
          : "/preventive-maintenance-plans/",
        {
          method: editingPlan ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      setShowPlanForm(false);
      resetPlanForm();

      setSuccess(
        editingPlan
          ? t(
              "Preventive maintenance plan updated.",
              "برنامه تعمیر و نگهداری پیشگیرانه به‌روزرسانی شد.",
            )
          : t(
              "Preventive maintenance plan created.",
              "برنامه تعمیر و نگهداری پیشگیرانه ایجاد شد.",
            ),
      );

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          t(
            "Failed to save preventive maintenance plan.",
            "ذخیره برنامه تعمیر و نگهداری پیشگیرانه ناموفق بود.",
          ),
        ),
      );
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleDeactivatePlan() {
    if (!isManager || !planToDeactivate || !planToDeactivate.is_active) {
      return;
    }

    const plan = planToDeactivate;

    try {
      setActionLoading(`plan-${plan.id}`);

      await apiFetch(`/preventive-maintenance-plans/${plan.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: false }),
      });

      setPlanToDeactivate(null);
      setSuccess(
        t(
          "Preventive maintenance plan deactivated. Service history was preserved.",
          "برنامه تعمیر و نگهداری پیشگیرانه غیرفعال شد. سوابق سرویس حفظ شدند.",
        ),
      );

      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          t("Failed to deactivate plan.", "غیرفعال‌سازی برنامه ناموفق بود."),
        ),
      );
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRecordService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!servicePlan) return;
    try {
      setSavingService(true);
      await apiFetch(
        `/preventive-maintenance-plans/${servicePlan.id}/record-service/`,
        {
          method: "POST",
          body: JSON.stringify({
            serviced_on: serviceDate,
            description: serviceDescription.trim(),
            cost: Number(serviceCost),
          }),
        },
      );
      setServicePlan(null);
      setServiceDescription("");
      setServiceCost("0");
      setSuccess(
        t(
          "Service recorded. The next due date has been recalculated.",
          "سرویس ثبت شد. موعد بعدی دوباره محاسبه شد.",
        ),
      );
      setPreventiveTab("HISTORY");
      await loadData();
    } catch (error) {
      showGlobalError(
        getErrorMessage(
          error,
          t("Failed to record service.", "ثبت سرویس ناموفق بود."),
        ),
      );
    } finally {
      setSavingService(false);
    }
  }

  const activePreventivePlans = useMemo(
    () => preventivePlans.filter((plan) => plan.is_active),
    [preventivePlans],
  );
  const upcomingPreventivePlans = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const limit = new Date(today);
    limit.setDate(limit.getDate() + 30);
    return activePreventivePlans.filter((plan) => {
      const due = new Date(
        `${formatDate(plan.next_due_date, language)}T00:00:00`,
      );
      return due >= today && due <= limit;
    });
  }, [activePreventivePlans]);
  const overduePreventivePlans = useMemo(
    () => activePreventivePlans.filter((plan) => plan.is_overdue),
    [activePreventivePlans],
  );
  const displayedPreventivePlans = useMemo(() => {
    let source: PreventivePlan[];
    if (preventiveTab === "UPCOMING") source = upcomingPreventivePlans;
    else if (preventiveTab === "OVERDUE") source = overduePreventivePlans;
    else if (preventiveTab === "INACTIVE")
      source = preventivePlans.filter((plan) => !plan.is_active);
    else if (preventiveTab === "HISTORY") source = [];
    else source = preventivePlans;

    const query = preventiveSearch.trim().toLowerCase();
    return source.filter((plan) => {
      const matchesSearch =
        !query ||
        [
          plan.asset_name,
          plan.asset_code,
          plan.title,
          plan.description,
          plan.assigned_to_name || "",
          String(plan.interval_days),
          plan.last_service_date || "",
          plan.next_due_date,
        ].some((value) => value.toLowerCase().includes(query));
      const matchesStatus =
        !preventiveStatusFilter ||
        (preventiveStatusFilter === "ACTIVE" && plan.is_active) ||
        (preventiveStatusFilter === "OVERDUE" &&
          plan.is_active &&
          plan.is_overdue) ||
        (preventiveStatusFilter === "INACTIVE" && !plan.is_active);
      const matchesDueDate =
        !preventiveDueDateFilter ||
        plan.next_due_date === preventiveDueDateFilter;
      return matchesSearch && matchesStatus && matchesDueDate;
    });
  }, [
    preventiveTab,
    preventivePlans,
    upcomingPreventivePlans,
    overduePreventivePlans,
    preventiveSearch,
    preventiveStatusFilter,
    preventiveDueDateFilter,
  ]);

  const displayedPreventiveRecords = useMemo(() => {
    const query = preventiveSearch.trim().toLowerCase();
    return preventiveRecords.filter(
      (record) =>
        !query ||
        [
          record.serviced_on,
          record.asset_name,
          record.asset_code,
          record.plan_title || "",
          record.performed_by_name || "",
          record.description || "",
          String(record.cost),
        ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [preventiveRecords, preventiveSearch]);

  const hasPreventiveFilters = Boolean(
    preventiveSearch || preventiveStatusFilter || preventiveDueDateFilter,
  );

  function clearPreventiveFilters() {
    setPreventiveSearch("");
    setPreventiveStatusFilter("");
    setPreventiveDueDateFilter("");
  }

  const activeTickets = useMemo(
    () =>
      tickets.filter(
        (ticket) =>
          ticket.status === "OPEN" ||
          ticket.status === "IN_PROGRESS" ||
          ticket.status === "RESOLVED",
      ),
    [tickets],
  );

  const historyTickets = useMemo(
    () => tickets.filter((ticket) => ticket.status === "CLOSED"),
    [tickets],
  );

  const activeGeneralTasks = useMemo(
    () =>
      generalTasks.filter(
        (task) => task.status === "PENDING" || task.status === "IN_PROGRESS",
      ),
    [generalTasks],
  );

  const historyGeneralTasks = useMemo(
    () =>
      generalTasks.filter(
        (task) => task.status === "COMPLETED" || task.status === "CANCELLED",
      ),
    [generalTasks],
  );
  const activeItems = useMemo<DisplayTask[]>(
    () => [
      ...activeTickets.map((task) => ({
        kind: "MAINTENANCE" as const,
        task,
      })),
      ...activeGeneralTasks.map((task) => ({
        kind: "GENERAL" as const,
        task,
      })),
    ],
    [activeTickets, activeGeneralTasks],
  );

  const historyItems = useMemo<DisplayTask[]>(
    () => [
      ...historyTickets.map((task) => ({
        kind: "MAINTENANCE" as const,
        task,
      })),
      ...historyGeneralTasks.map((task) => ({
        kind: "GENERAL" as const,
        task,
      })),
    ],
    [historyTickets, historyGeneralTasks],
  );

  const displayedItems = useMemo(() => {
    const source = activeTab === "ACTIVE" ? activeItems : historyItems;

    return source.filter((item) => {
      const matchesRoom =
        !roomFilter ||
        (item.kind === "MAINTENANCE"
          ? String(item.task.room) === roomFilter
          : item.task.room_number ===
            rooms.find((r) => String(r.id) === roomFilter)?.number);

      const matchesAsset =
        !assetFilter || String(item.task.asset ?? "") === assetFilter;

      // جست‌وجوی تاریخ هم بر اساس زمان ایجاد و هم زمان تکمیل یا حل‌شدن
      const createdDate = item.task.created_at;

      const completionDate =
        item.kind === "MAINTENANCE"
          ? item.task.resolved_at
          : item.task.completed_at;

      const matchesDate =
        !dateFilter ||
        Boolean(createdDate?.startsWith(dateFilter)) ||
        Boolean(completionDate?.startsWith(dateFilter));
      // فیلتر اولویت برای همه وظایف و تیکت‌های نمایش‌داده‌شده اعمال می‌شود
      const matchesPriority =
        !priorityFilter || item.task.priority === priorityFilter;

      const matchesStatus = !statusFilter || item.task.status === statusFilter;

      return (
        matchesRoom &&
        matchesAsset &&
        matchesDate &&
        matchesPriority &&
        matchesStatus
      );
    });
  }, [
    activeTab,
    activeItems,
    historyItems,
    roomFilter,
    assetFilter,
    dateFilter,
    rooms,
    priorityFilter,
    statusFilter,
  ]);

  const pendingCount = useMemo(
    () =>
      tickets.filter((ticket) => ticket.status === "OPEN").length +
      activeGeneralTasks.filter((task) => task.status === "PENDING").length,
    [tickets, activeGeneralTasks],
  );

  const inProgressCount = useMemo(
    () =>
      tickets.filter((ticket) => ticket.status === "IN_PROGRESS").length +
      activeGeneralTasks.filter((task) => task.status === "IN_PROGRESS").length,
    [tickets, activeGeneralTasks],
  );

  const resolvedCount = useMemo(
    () => tickets.filter((ticket) => ticket.status === "RESOLVED").length,
    [tickets],
  );

  const hasFilters = Boolean(
    roomFilter || assetFilter || dateFilter || priorityFilter || statusFilter,
  );

  function clearFilters() {
    setRoomFilter("");
    setAssetFilter("");
    setDateFilter("");
    setPriorityFilter("");
    setStatusFilter("");

    // حذف فیلترهای ارسالی از داشبورد از آدرس صفحه
    window.history.replaceState({}, "", window.location.pathname);
  }

  function resetCreateForm() {
    setRoom("");
    setAsset("");
    setSkill("");
    setAssignedTo("");
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
  }

  function getTaskTitle(item: DisplayTask) {
    return item.task.title;
  }

  function getAssignedName(item: DisplayTask) {
    return item.task.assigned_to_name || t("Not assigned", "تخصیص‌نیافته");
  }

  function getDescription(item: DisplayTask) {
    return item.task.description;
  }

  function getPriority(item: DisplayTask) {
    return item.task.priority;
  }

  function getStatus(item: DisplayTask) {
    return item.task.status;
  }

  function getCreatedAt(item: DisplayTask) {
    return item.task.created_at;
  }

  function getHistoryDate(item: DisplayTask) {
    return item.kind === "GENERAL"
      ? item.task.completed_at || item.task.created_at
      : item.task.resolved_at || item.task.created_at;
  }

  if (loading || currentRole === null) {
    return (
      <main dir={direction} className="p-6">
        <div className="flex min-h-48 flex-col items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
          <p className="mt-3 text-sm text-slate-500">
            {t(
              "Loading maintenance data...",
              "در حال بارگذاری اطلاعات تعمیر و نگهداری...",
            )}
          </p>
        </div>
      </main>
    );
  }

  if (!hasPageAccess) {
    return (
      <main dir={direction} className="p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {t("Maintenance", "تعمیر و نگهداری")}
        </h1>
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t(
            "You do not have permission to access this page.",
            "شما اجازه دسترسی به این صفحه را ندارید.",
          )}
        </div>
      </main>
    );
  }

  return (
    <main dir={direction} className="space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("Maintenance", "تعمیر و نگهداری")}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {isManager
              ? t(
                  "Manage hotel maintenance tickets.",
                  "مدیریت درخواست‌های تعمیر و نگهداری هتل.",
                )
              : t(
                  "View and work on your assigned maintenance tickets and tasks.",
                  "مشاهده و رسیدگی به درخواست‌ها و وظایف تعمیراتی واگذارشده به شما.",
                )}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              setShowCreateForm(true);
              setSuccess("");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <span className="text-lg leading-none">+</span>
            {t("New Maintenance Ticket", "درخواست تعمیر جدید")}
          </button>
        )}
      </div>

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold">
            ✓
          </span>

          <p className="flex-1 pt-0.5">{success}</p>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label={t("Dismiss success message", "بستن پیام موفقیت")}
            className="text-emerald-700 hover:text-emerald-900"
          >
            ×
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("Open / Pending", "باز / در انتظار")}
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(pendingCount, language)}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {t("Waiting to be started", "در انتظار شروع")}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
              ◷
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("In Progress", "در حال انجام")}
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(inProgressCount, language)}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {t("Currently being handled", "در حال رسیدگی")}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600">
              ↻
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("Resolved / Awaiting Closure", "رفع‌شده / در انتظار بستن")}
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(resolvedCount, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t(
                  "Awaiting manager closure",
                  "در انتظار تأیید و بستن توسط مدیر",
                )}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600">
              ✓
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("ACTIVE")}
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "ACTIVE"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {t("Active", "فعال")}
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "ACTIVE"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {formatNumber(activeItems.length, language)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("HISTORY")}
          className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
            activeTab === "HISTORY"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {t("History", "تاریخچه")}
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              activeTab === "HISTORY"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {formatNumber(historyItems.length, language)}
          </span>
        </button>
      </div>

      {/* Search & Filter — matching Rooms */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowFilters((previous) => !previous)}
          aria-expanded={showFilters}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              🔍 {t("Search & Filter", "جست‌وجو و فیلتر")}
            </span>

            {hasFilters && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {t("Active", "فعال")}
              </span>
            )}
          </div>

          <span className="text-sm text-slate-400">
            {showFilters ? "⌃" : "⌄"}
          </span>
        </button>

        {showFilters && (
          <div className="border-t border-slate-100 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              <div>
                <label
                  htmlFor="maintenance-room-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Room", "اتاق")}
                </label>

                <select
                  id="maintenance-room-filter"
                  value={roomFilter}
                  onChange={(event) => setRoomFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t("All Rooms", "همه اتاق‌ها")}</option>

                  {rooms.map((item) => (
                    <option key={item.id} value={item.id}>
                      {t("Room", "اتاق")} {item.number}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="maintenance-asset-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Asset", "تجهیز")}
                </label>
                <select
                  id="maintenance-asset-filter"
                  value={assetFilter}
                  onChange={(event) => setAssetFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t("All Assets", "همه تجهیزات")}</option>

                  {filterAssets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* فیلتر اولویت تیکت‌های تعمیرات */}
              <div>
                <label
                  htmlFor="maintenance-priority-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Priority", "اولویت")}
                </label>

                <select
                  id="maintenance-priority-filter"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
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

              {/* فیلتر وضعیت تیکت‌ها و وظایف */}
              <div>
                <label
                  htmlFor="maintenance-status-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Status", "وضعیت")}
                </label>

                <select
                  id="maintenance-status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                >
                  <option value="">{t("All Statuses", "همه وضعیت‌ها")}</option>
                  <option value="OPEN">{t("Open", "باز")}</option>
                  <option value="IN_PROGRESS">
                    {t("In Progress", "در حال انجام")}
                  </option>
                  <option value="RESOLVED">{t("Resolved", "رفع‌شده")}</option>
                  <option value="CLOSED">{t("Closed", "بسته‌شده")}</option>
                  <option value="PENDING">{t("Pending", "در انتظار")}</option>
                  <option value="COMPLETED">
                    {t("Completed", "تکمیل‌شده")}
                  </option>
                  <option value="CANCELLED">{t("Cancelled", "لغوشده")}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="maintenance-date-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Date", "تاریخ")}
                </label>

                <LocalizedDatePicker
                  value={dateFilter}
                  onChange={setDateFilter}
                  placeholder={t("Select date", "انتخاب تاریخ")}
                  className="w-full"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {t("Showing", "نمایش")}{" "}
                <span className="font-medium text-slate-700">
                  {formatNumber(displayedItems.length, language)}
                </span>{" "}
                {t("of", "از")}{" "}
                <span className="font-medium text-slate-700">
                  {activeTab === "ACTIVE"
                    ? activeItems.length
                    : historyItems.length}
                </span>{" "}
                {t("items", "مورد")}
              </p>

              <div className="flex items-center gap-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    {t("Clear Filters", "پاک کردن فیلترها")}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tasks Table */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {displayedItems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl text-slate-400">
              {activeTab === "ACTIVE" ? "✓" : "◷"}
            </div>

            <h2 className="mt-4 text-sm font-semibold text-slate-800">
              {hasFilters
                ? t("No matching items", "موردی مطابق فیلترها پیدا نشد")
                : activeTab === "ACTIVE"
                  ? t(
                      "No active maintenance tickets or tasks",
                      "درخواست یا وظیفه تعمیراتی فعالی وجود ندارد",
                    )
                  : t(
                      "No maintenance history",
                      "تاریخچه‌ای از تعمیر و نگهداری وجود ندارد",
                    )}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {hasFilters
                ? t(
                    "Try adjusting or clearing your filters.",
                    "فیلترها را تغییر دهید یا پاک کنید.",
                  )
                : activeTab === "ACTIVE"
                  ? t(
                      "New tickets and assigned tasks will appear here.",
                      "درخواست‌های جدید و وظایف واگذارشده در اینجا نمایش داده می‌شوند.",
                    )
                  : t(
                      "Closed and completed items will appear here.",
                      "موارد بسته‌شده و تکمیل‌شده در اینجا نمایش داده می‌شوند.",
                    )}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                {t("Clear Filters", "پاک کردن فیلترها")}
              </button>
            )}
          </div>
        ) : (
          <div className="w-full min-w-0 overflow-hidden">
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-[7%]" />
                <col className="w-[18%]" />
                <col className="w-[12%]" />
                <col className="w-[8%]" />
                <col className="w-[9%]" />
                <col className="w-[9%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
                <col className="w-[15%]" />
              </colgroup>

              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {[
                    t("Room", "اتاق"),
                    t("Title", "عنوان"),
                    t("Asset", "تجهیز"),
                    t("Skill", "مهارت"),
                    t("Priority", "اولویت"),
                    t("Status", "وضعیت"),
                    t("Assigned To", "مسئول"),
                    t("Created", "ایجاد"),
                    activeTab === "ACTIVE"
                      ? t("Actions", "عملیات")
                      : t("Completed", "تکمیل‌شده"),
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="break-words px-2 py-4 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:px-3 sm:text-xs"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {displayedItems.map((item) => {
                  const isGeneral = item.kind === "GENERAL";

                  const rowKey = isGeneral
                    ? `general-${item.task.id}`
                    : `maintenance-${item.task.id}`;

                  const roomNumber =
                    item.kind === "GENERAL"
                      ? item.task.room_number
                        ? `${t("Room", "اتاق")} ${item.task.room_number}`
                        : "—"
                      : `${t("Room", "اتاق")} ${item.task.room_number}`;

                  const assetName = item.task.asset_name || "—";
                  const skillName = item.task.skill_name || "—";

                  const actionKey = isGeneral
                    ? `task-${item.task.id}`
                    : `maintenance-${item.task.id}`;

                  const rowActionLoading = actionLoading === actionKey;

                  return (
                    <tr
                      key={rowKey}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="break-words px-2 py-4 text-xs font-medium text-slate-700 sm:px-3 sm:text-sm">
                        {roomNumber}
                      </td>

                      <td className="break-words px-2 py-4 sm:px-3">
                        <p
                          className="break-words text-xs font-medium text-slate-900 sm:text-sm"
                          title={getTaskTitle(item)}
                        >
                          {getTaskTitle(item)}
                        </p>

                        {isGeneral && (
                          <span className="mt-1.5 inline-flex max-w-full whitespace-normal break-words rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 sm:text-xs">
                            {t("Review Task", "بازبینی وظیفه")}
                          </span>
                        )}

                        {getDescription(item) && (
                          <p
                            className="mt-1 line-clamp-2 break-words text-[10px] leading-4 text-slate-500 sm:text-xs sm:leading-5"
                            title={getDescription(item)}
                          >
                            {getDescription(item)}
                          </p>
                        )}
                      </td>

                      <td className="break-words px-2 py-4 text-xs text-slate-600 sm:px-3 sm:text-sm">
                        {assetName}
                      </td>

                      <td className="break-words px-2 py-4 text-xs text-slate-600 sm:px-3 sm:text-sm">
                        {skillName}
                      </td>

                      <td className="px-2 py-4 sm:px-3">
                        <span
                          className={`inline-flex max-w-full whitespace-normal break-words rounded-full px-2 py-1 text-[10px] font-semibold sm:text-xs ${priorityClass(
                            getPriority(item),
                          )}`}
                        >
                          {translatePriority(getPriority(item))}
                        </span>
                      </td>

                      <td className="px-2 py-4 sm:px-3">
                        <span
                          className={`inline-flex max-w-full whitespace-normal break-words rounded-full px-2 py-1 text-[10px] font-semibold sm:text-xs ${statusClass(
                            getStatus(item),
                          )}`}
                        >
                          {translateStatus(getStatus(item))}
                        </span>
                      </td>

                      <td className="break-words px-2 py-4 text-xs text-slate-600 sm:px-3 sm:text-sm">
                        {getAssignedName(item)}
                      </td>

                      <td className="break-words px-2 py-4 text-[10px] text-slate-600 sm:px-3 sm:text-xs">
                        {formatLocalizedDateTime(getCreatedAt(item))}
                      </td>

                      <td className="break-words px-2 py-4 sm:px-3">
                        {activeTab === "ACTIVE" ? (
                          <div className="flex flex-col items-start gap-2">
                            {isGeneral ? (
                              <>
                                {item.task.status === "PENDING" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleGeneralTaskAction(
                                        item.task.id,
                                        "start",
                                      )
                                    }
                                    className="w-full max-w-[90px] rounded-lg bg-blue-600 px-2 py-2 text-[10px] font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs"
                                  >
                                    {rowActionLoading
                                      ? t("Processing...", "در حال پردازش...")
                                      : t("Start", "شروع")}
                                  </button>
                                )}

                                {item.task.status === "IN_PROGRESS" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleGeneralTaskAction(
                                        item.task.id,
                                        "complete",
                                      )
                                    }
                                    className="w-full max-w-[90px] rounded-lg bg-emerald-600 px-2 py-2 text-[10px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs"
                                  >
                                    {rowActionLoading
                                      ? t("Processing...", "در حال پردازش...")
                                      : t("Complete", "تکمیل")}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                {item.task.status === "OPEN" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleTicketAction(
                                        item.task.id,
                                        "start",
                                      )
                                    }
                                    className="w-full max-w-[90px] rounded-lg bg-blue-600 px-2 py-2 text-[10px] font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs"
                                  >
                                    {rowActionLoading
                                      ? t("Processing...", "در حال پردازش...")
                                      : t("Start", "شروع")}
                                  </button>
                                )}

                                {item.task.status === "IN_PROGRESS" && (
                                  <button
                                    type="button"
                                    disabled={rowActionLoading}
                                    onClick={() =>
                                      void handleTicketAction(
                                        item.task.id,
                                        "resolve",
                                      )
                                    }
                                    className="w-full max-w-[90px] rounded-lg bg-emerald-600 px-2 py-2 text-[10px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs"
                                  >
                                    {rowActionLoading
                                      ? t("Processing...", "در حال پردازش...")
                                      : t("Resolve", "رفع مشکل")}
                                  </button>
                                )}

                                {isManager &&
                                  item.task.status === "RESOLVED" && (
                                    <button
                                      type="button"
                                      disabled={rowActionLoading}
                                      onClick={() =>
                                        void handleTicketAction(
                                          item.task.id,
                                          "close",
                                        )
                                      }
                                      className="w-full max-w-[90px] rounded-lg border border-slate-200 px-2 py-2 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs"
                                    >
                                      {rowActionLoading
                                        ? t("Processing...", "در حال پردازش...")
                                        : t("Close", "بستن")}
                                    </button>
                                  )}

                                {isMaintenance &&
                                  item.task.status === "RESOLVED" && (
                                    <span className="whitespace-normal break-words text-[10px] leading-4 text-slate-500 sm:text-xs">
                                      {t(
                                        "Awaiting manager closure",
                                        "در انتظار تأیید و بستن توسط مدیر",
                                      )}
                                    </span>
                                  )}
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="break-words text-[10px] text-slate-600 sm:text-xs">
                            {formatLocalizedDateTime(getHistoryDate(item))}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && displayedItems.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {t("Showing", "نمایش")}{" "}
              <span className="font-medium text-slate-700">
                {formatNumber(displayedItems.length, language)}
              </span>{" "}
              {t("items", "مورد")}
            </p>
            <p className="text-xs text-slate-400">
              {activeTab === "ACTIVE"
                ? t("Active tickets and tasks", "درخواست‌ها و وظایف فعال")
                : t("Maintenance and task history", "تاریخچه تعمیرات و وظایف")}
            </p>
          </div>
        )}
      </section>

      {/* Preventive Maintenance Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            {t("Preventive Maintenance", "تعمیر و نگهداری پیشگیرانه")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t(
              "Schedule recurring asset servicing and keep a service history.",
              "برای سرویس دوره‌ای تجهیزات برنامه‌ریزی کنید و سوابق سرویس را نگه دارید.",
            )}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => openPlanForm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <span className="text-lg leading-none">+</span>
            {t("New Service Plan", "برنامه سرویس جدید")}
          </button>
        )}
      </div>

      {/* Preventive Maintenance Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("Active Plans", "برنامه‌های فعال")}
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(activePreventivePlans.length, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t(
                  "Currently active service plans",
                  "برنامه‌های سرویس فعال در حال حاضر",
                )}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 text-xl text-slate-600">
              ◷
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("Due in 30 Days", "سررسید در ۳۰ روز آینده")}
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(upcomingPreventivePlans.length, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t(
                  "Upcoming scheduled services",
                  "سرویس‌های برنامه‌ریزی‌شده پیشِ رو",
                )}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-600">
              ◷
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-500">
                {t("Overdue", "عقب‌افتاده")}
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatNumber(overduePreventivePlans.length, language)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t(
                  "Services past their due date",
                  "سرویس‌هایی که از موعدشان گذشته است",
                )}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-xl text-red-600">
              !
            </div>
          </div>
        </div>
      </div>

      {/* Preventive Maintenance Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {(
          [
            ["ALL", t("All Plans", "همه برنامه‌ها"), preventivePlans.length],
            [
              "UPCOMING",
              t("Upcoming", "پیشِ رو"),
              upcomingPreventivePlans.length,
            ],
            [
              "OVERDUE",
              t("Overdue", "عقب‌افتاده"),
              overduePreventivePlans.length,
            ],
            [
              "INACTIVE",
              t("Inactive Plans", "برنامه‌های غیرفعال"),
              preventivePlans.filter((plan) => !plan.is_active).length,
            ],
            ["HISTORY", t("History", "تاریخچه"), preventiveRecords.length],
          ] as [PreventiveTab, string, number][]
        ).map(([tab, label, count]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setPreventiveTab(tab)}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
              preventiveTab === tab
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                preventiveTab === tab
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* Preventive Maintenance Search & Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowPreventiveFilters((previous) => !previous)}
          aria-expanded={showPreventiveFilters}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-700">
              {t("Search & Filter", "جست‌وجو و فیلتر")}
            </span>

            {hasPreventiveFilters && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {t("Active", "فعال")}
              </span>
            )}
          </div>

          <span className="text-sm text-slate-400">
            {showPreventiveFilters ? "⌃" : "⌄"}
          </span>
        </button>

        {showPreventiveFilters && (
          <div className="border-t border-slate-100 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label
                  htmlFor="preventive-maintenance-search"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Search", "جست‌وجو")}
                </label>

                <input
                  id="preventive-maintenance-search"
                  type="text"
                  value={preventiveSearch}
                  onChange={(event) => setPreventiveSearch(event.target.value)}
                  placeholder={
                    preventiveTab === "HISTORY"
                      ? t(
                          "Search service history...",
                          "جست‌وجو در سوابق سرویس...",
                        )
                      : t(
                          "Search asset, plan, employee...",
                          "جست‌وجوی تجهیز، برنامه یا کارمند...",
                        )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="preventive-status-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Status", "وضعیت")}
                </label>

                <select
                  id="preventive-status-filter"
                  value={preventiveStatusFilter}
                  onChange={(event) =>
                    setPreventiveStatusFilter(event.target.value)
                  }
                  disabled={preventiveTab === "HISTORY"}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100 disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">{t("All Statuses", "همه وضعیت‌ها")}</option>
                  <option value="ACTIVE">{t("Active", "فعال")}</option>
                  <option value="OVERDUE">{t("Overdue", "عقب‌افتاده")}</option>
                  <option value="INACTIVE">{t("Inactive", "غیرفعال")}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="preventive-due-date-filter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  {t("Next Due Date", "موعد بعدی سرویس")}
                </label>

                <LocalizedDatePicker
                  value={preventiveDueDateFilter}
                  onChange={setPreventiveDueDateFilter}
                  disabled={preventiveTab === "HISTORY"}
                  placeholder={t("Select date", "انتخاب تاریخ")}
                  className="w-full"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {t("Showing", "نمایش")}{" "}
                <span className="font-medium text-slate-700">
                  {preventiveTab === "HISTORY"
                    ? displayedPreventiveRecords.length
                    : displayedPreventivePlans.length}
                </span>{" "}
                {t("of", "از")}{" "}
                <span className="font-medium text-slate-700">
                  {preventiveTab === "HISTORY"
                    ? preventiveRecords.length
                    : preventiveTab === "UPCOMING"
                      ? upcomingPreventivePlans.length
                      : preventiveTab === "OVERDUE"
                        ? overduePreventivePlans.length
                        : preventiveTab === "INACTIVE"
                          ? preventivePlans.filter((plan) => !plan.is_active)
                              .length
                          : preventivePlans.length}
                </span>{" "}
                {preventiveTab === "HISTORY"
                  ? t("service records", "سابقه‌های سرویس")
                  : t("plans", "برنامه‌ها")}
              </p>

              {hasPreventiveFilters && (
                <button
                  type="button"
                  onClick={clearPreventiveFilters}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t("Clear Filters", "پاک کردن فیلترها")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Preventive Maintenance Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {preventiveTab === "HISTORY" ? (
          displayedPreventiveRecords.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl text-slate-400">
                ◷
              </div>
              <h2 className="mt-4 text-sm font-semibold text-slate-800">
                {preventiveSearch
                  ? t(
                      "No service history matches your search.",
                      "هیچ سابقه سرویسی با جست‌وجوی شما مطابقت ندارد.",
                    )
                  : t(
                      "No service records yet.",
                      "هنوز سابقه سرویسی ثبت نشده است.",
                    )}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {preventiveSearch
                  ? t(
                      "Try adjusting or clearing your filters.",
                      "فیلترها را تغییر دهید یا پاک کنید.",
                    )
                  : t(
                      "Completed preventive services will appear here.",
                      "سرویس‌های پیشگیرانه تکمیل‌شده در اینجا نمایش داده می‌شوند.",
                    )}
              </p>
              {hasPreventiveFilters && (
                <button
                  type="button"
                  onClick={clearPreventiveFilters}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t("Clear Filters", "پاک کردن فیلترها")}
                </button>
              )}
            </div>
          ) : (
            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200">
                    {[
                      t("Service Date", "تاریخ سرویس"),
                      t("Asset", "تجهیز"),
                      t("Plan", "برنامه"),
                      t("Performed By", "انجام‌دهنده"),
                      t("Cost", "هزینه"),
                      t("Notes", "یادداشت‌ها"),
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="whitespace-nowrap px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {displayedPreventiveRecords.map((record) => (
                    <tr
                      key={record.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                        {formatDate(record.serviced_on, language)}
                      </td>

                      <td className="px-5 py-4 text-sm">
                        <p className="font-medium text-slate-900">
                          {record.asset_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {record.asset_code}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {record.plan_title ||
                          t("Plan archived", "برنامه بایگانی شده")}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {record.performed_by_name || "—"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                        {formatNumber(Number(record.cost || 0), language, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>

                      <td className="max-w-xs px-5 py-4 text-sm text-slate-600">
                        {record.description || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : displayedPreventivePlans.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-2xl text-slate-400">
              ◷
            </div>
            <h2 className="mt-4 text-sm font-semibold text-slate-800">
              {hasPreventiveFilters
                ? t("No matching plans", "برنامه‌ای مطابق فیلترها پیدا نشد")
                : t(
                    "No plans in this view.",
                    "برنامه‌ای در این بخش وجود ندارد.",
                  )}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {hasPreventiveFilters
                ? t(
                    "Try adjusting or clearing your filters.",
                    "فیلترها را تغییر دهید یا پاک کنید.",
                  )
                : t(
                    "Preventive maintenance plans will appear here.",
                    "برنامه‌های تعمیر و نگهداری پیشگیرانه در اینجا نمایش داده می‌شوند.",
                  )}
            </p>
            {hasPreventiveFilters && (
              <button
                type="button"
                onClick={clearPreventiveFilters}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                {t("Clear Filters", "پاک کردن فیلترها")}
              </button>
            )}
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <table className="w-full table-fixed">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {[
                    t("Asset", "تجهیز"),
                    t("Plan", "برنامه"),
                    t("Interval", "بازه"),
                    t("Last Service", "آخرین سرویس"),
                    t("Next Due", "موعد بعدی"),
                    t("Assigned To", "مسئول"),
                    t("Status", "وضعیت"),
                    t("Actions", "عملیات"),
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="whitespace-nowrap px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {displayedPreventivePlans.map((plan) => (
                  <tr key={plan.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4 text-sm">
                      <p className="font-medium text-slate-900">
                        {plan.asset_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {plan.asset_code}
                      </p>
                    </td>

                    <td className="max-w-xs px-5 py-4 text-sm">
                      <p className="font-medium text-slate-900">{plan.title}</p>
                      {plan.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                          {plan.description}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {t("Every", "هر")}{" "}
                      {formatNumber(plan.interval_days, language)}{" "}
                      {t("days", "روز")}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {plan.last_service_date
                        ? formatDate(plan.last_service_date, language)
                        : t("Never", "هرگز")}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm">
                      <span
                        className={
                          plan.is_overdue
                            ? "font-semibold text-red-700"
                            : "text-slate-600"
                        }
                      >
                        {formatDate(plan.next_due_date, language)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      <div>
                        {plan.assigned_to_name ||
                          t("Not assigned", "تخصیص‌نیافته")}
                        {plan.skill_warning && (
                          <p className="mt-1 text-xs text-amber-700">
                            {plan.skill_warning}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          !plan.is_active
                            ? "bg-slate-100 text-slate-600"
                            : plan.is_overdue
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {!plan.is_active
                          ? t("Inactive", "غیرفعال")
                          : plan.is_overdue
                            ? t("Overdue", "عقب‌افتاده")
                            : t("Active", "فعال")}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        {plan.is_active && (
                          <button
                            type="button"
                            onClick={() => {
                              setServicePlan(plan);
                              setServiceDate(
                                new Date().toISOString().slice(0, 10),
                              );
                              setServiceDescription("");
                              setServiceCost("0");
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            {t("Record Service", "ثبت سرویس")}
                          </button>
                        )}

                        {isManager && (
                          <button
                            type="button"
                            onClick={() => openPlanForm(plan)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            {t("Edit", "ویرایش")}
                          </button>
                        )}

                        {isManager && plan.is_active && (
                          <button
                            type="button"
                            disabled={actionLoading === `plan-${plan.id}`}
                            onClick={() => setPlanToDeactivate(plan)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {t("Deactivate", "غیرفعال‌سازی")}
                          </button>
                        )}

                        {isManager && !plan.is_active && (
                          <button
                            type="button"
                            disabled={actionLoading === `plan-${plan.id}`}
                            onClick={async () => {
                              try {
                                setActionLoading(`plan-${plan.id}`);

                                await apiFetch(
                                  `/preventive-maintenance-plans/${plan.id}/`,
                                  {
                                    method: "PATCH",
                                    body: JSON.stringify({ is_active: true }),
                                  },
                                );

                                setSuccess(
                                  t(
                                    "Preventive maintenance plan reactivated successfully.",
                                    "برنامه تعمیر و نگهداری پیشگیرانه دوباره فعال شد.",
                                  ),
                                );
                                await loadData();
                              } catch (error) {
                                showGlobalError(
                                  getErrorMessage(
                                    error,
                                    t(
                                      "Failed to reactivate plan.",
                                      "فعال‌سازی مجدد برنامه ناموفق بود.",
                                    ),
                                  ),
                                );
                              } finally {
                                setActionLoading(null);
                              }
                            }}
                            className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {actionLoading === `plan-${plan.id}`
                              ? t("Processing...", "در حال پردازش...")
                              : t("Reactivate", "فعال‌سازی مجدد")}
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

        {!loading && (
          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {t("Showing", "نمایش")}{" "}
              <span className="font-medium text-slate-700">
                {preventiveTab === "HISTORY"
                  ? displayedPreventiveRecords.length
                  : displayedPreventivePlans.length}
              </span>{" "}
              {preventiveTab === "HISTORY"
                ? t("service records", "سابقه‌های سرویس")
                : t("plans", "برنامه‌ها")}
            </p>

            <p className="text-xs text-slate-400">
              {preventiveTab === "HISTORY"
                ? t(
                    "Preventive maintenance service history",
                    "سوابق سرویس‌های پیشگیرانه",
                  )
                : t(
                    "Preventive maintenance plans",
                    "برنامه‌های تعمیر و نگهداری پیشگیرانه",
                  )}
            </p>
          </div>
        )}
      </section>

      {/* Preventive Plan Modal */}
      {isManager && showPlanForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="preventive-plan-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2
                id="preventive-plan-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingPlan
                  ? t("Edit Service Plan", "ویرایش برنامه سرویس")
                  : t("New Service Plan", "برنامه سرویس جدید")}
              </h2>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => {
                  setShowPlanForm(false);
                  resetPlanForm();
                }}
                className="text-2xl text-slate-400"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSavePlan}>
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  {t("Asset *", "تجهیز *")}
                  <select
                    required
                    value={planAsset}
                    onChange={(e) => setPlanAsset(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                  >
                    <option value="">
                      {t("Select asset", "انتخاب تجهیز")}
                    </option>
                    {assets
                      .filter((item) => item.id)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.code} — {item.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("Plan title *", "عنوان برنامه *")}
                  <input
                    required
                    maxLength={200}
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                    placeholder={t(
                      "e.g. Air conditioner servicing",
                      "مثلاً سرویس کولر",
                    )}
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("Interval (days) *", "بازه (روز) *")}
                  <input
                    required
                    type="number"
                    min="1"
                    value={planInterval}
                    onChange={(e) => setPlanInterval(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("Assign maintenance staff", "تخصیص نیروی تعمیر و نگهداری")}
                  <select
                    value={planAssignedTo}
                    onChange={(e) => setPlanAssignedTo(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                  >
                    <option value="">
                      {t("Not assigned", "تخصیص‌نیافته")}
                    </option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {`${employee.first_name} ${employee.last_name}`.trim() ||
                          employee.username}{" "}
                        ({employee.username})
                      </option>
                    ))}
                  </select>
                  {planSkillWarning && (
                    <p className="mt-2 text-sm text-amber-700">
                      {planSkillWarning}
                    </p>
                  )}
                </label>
                <label className="text-sm font-medium text-slate-700">
                  {t("Last service date", "تاریخ آخرین سرویس")}
                  <LocalizedDatePicker
                    value={planLastService}
                    onChange={setPlanLastService}
                    placeholder={t("Select date", "انتخاب تاریخ")}
                    className="mt-1 w-full"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  {t("Description", "توضیحات")}
                  <textarea
                    rows={3}
                    value={planDescription}
                    onChange={(e) => setPlanDescription(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4">
                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => {
                    setShowPlanForm(false);
                    resetPlanForm();
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm"
                >
                  {t("Cancel", "انصراف")}
                </button>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {savingPlan
                    ? t("Saving...", "در حال ذخیره...")
                    : t("Save Plan", "ذخیره برنامه")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Record Service Modal */}
      {servicePlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-service-title"
            className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="border-b border-slate-100 px-5 py-4">
              <h2
                id="record-service-title"
                className="text-lg font-bold text-slate-900"
              >
                {t("Record Service", "ثبت سرویس")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {servicePlan.asset_name} · {servicePlan.title}
              </p>
            </div>
            <form onSubmit={handleRecordService}>
              <div className="space-y-4 p-5">
                <label className="block text-sm font-medium text-slate-700">
                  {t("Service date *", "تاریخ سرویس *")}
                  <LocalizedDatePicker
                    required
                    maxDate={new Date().toISOString().slice(0, 10)}
                    value={serviceDate}
                    onChange={setServiceDate}
                    placeholder={t("Select date", "انتخاب تاریخ")}
                    className="mt-1 w-full"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  {t("Cost", "هزینه")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={serviceCost}
                    onChange={(e) => setServiceCost(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  {t("Notes", "یادداشت‌ها")}
                  <textarea
                    rows={3}
                    value={serviceDescription}
                    onChange={(e) => setServiceDescription(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5"
                    placeholder={t(
                      "Work completed, parts replaced...",
                      "کارهای انجام‌شده، قطعات تعویض‌شده و...",
                    )}
                  />
                </label>
                <p className="text-xs text-slate-500">
                  {t(
                    "After saving, the next due date will be set to the service date plus",
                    "پس از ذخیره، موعد بعدی سرویس به اندازه",
                  )}{" "}
                  {formatNumber(servicePlan.interval_days, language)}{" "}
                  {t("days", "روز")}{" "}
                  {t(
                    "after the service date.",
                    "پس از تاریخ سرویس تعیین می‌شود.",
                  )}
                </p>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 p-4">
                <button
                  type="button"
                  disabled={savingService}
                  onClick={() => setServicePlan(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm"
                >
                  {t("Cancel", "انصراف")}
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {savingService
                    ? t("Saving...", "در حال ذخیره...")
                    : t("Record Service", "ثبت سرویس")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {/* Deactivate Plan Confirmation Modal */}
      {isManager && planToDeactivate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              actionLoading !== `plan-${planToDeactivate.id}`
            ) {
              setPlanToDeactivate(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deactivate-plan-title"
            aria-describedby="deactivate-plan-description"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-2xl text-red-600">
                !
              </div>

              <h2
                id="deactivate-plan-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >
                {t("Deactivate Service Plan?", "برنامه سرویس غیرفعال شود؟")}
              </h2>

              <p
                id="deactivate-plan-description"
                className="mt-2 text-sm leading-6 text-slate-600"
              >
                {t(
                  "Are you sure you want to deactivate",
                  "آیا مطمئن هستید که می‌خواهید برنامه",
                )}{" "}
                <span className="font-semibold text-slate-900">
                  {planToDeactivate.title}
                </span>{" "}
                {t("for", "مربوط به تجهیز")}{" "}
                <span className="font-semibold text-slate-900">
                  {planToDeactivate.asset_name}
                </span>
                ?
              </p>

              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                {t(
                  "The plan will become inactive. Existing service records will be preserved.",
                  "این برنامه غیرفعال می‌شود، اما سوابق سرویس قبلی حفظ خواهند شد.",
                )}
              </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading === `plan-${planToDeactivate.id}`}
                onClick={() => setPlanToDeactivate(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                {t("Cancel", "انصراف")}
              </button>

              <button
                type="button"
                disabled={actionLoading === `plan-${planToDeactivate.id}`}
                onClick={() => void handleDeactivatePlan()}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading === `plan-${planToDeactivate.id}`
                  ? t("Deactivating...", "در حال غیرفعال‌سازی...")
                  : t("Yes, Deactivate", "بله، غیرفعال شود")}
              </button>
            </div>
          </section>
        </div>
      )}
      {/* Create Maintenance Ticket Modal */}
      {isManager && showCreateForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !creating) {
              setShowCreateForm(false);
              resetCreateForm();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="maintenance-modal-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <h2
                  id="maintenance-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {t("New Maintenance Ticket", "درخواست تعمیر جدید")}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "Enter the maintenance details and assign an employee.",
                    "اطلاعات تعمیر را وارد و یک کارمند را به آن اختصاص دهید.",
                  )}
                </p>
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={() => {
                  setShowCreateForm(false);
                  resetCreateForm();
                }}
                aria-label={t("Close modal", "بستن پنجره")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="max-h-[calc(100dvh-220px)] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="maintenance-room"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Room", "اتاق")}{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="maintenance-room"
                      value={room}
                      onChange={(event) => {
                        setRoom(event.target.value);
                        setAsset("");
                      }}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">
                        {t("Select room", "انتخاب اتاق")}
                      </option>

                      {rooms.map((item) => (
                        <option key={item.id} value={item.id}>
                          {t("Room", "اتاق")} {item.number}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-asset"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Asset", "تجهیز")}
                    </label>

                    <select
                      id="maintenance-asset"
                      value={asset}
                      onChange={(event) => setAsset(event.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">
                        {t("No specific asset", "بدون تجهیز مشخص")}
                      </option>

                      {availableAssets.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.code} — {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-skill"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Maintenance Skill", "مهارت تعمیر و نگهداری")}
                    </label>

                    <select
                      id="maintenance-skill"
                      value={skill}
                      onChange={(event) => setSkill(event.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">
                        {t("Select skill", "انتخاب مهارت")}
                      </option>

                      {skills.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-assignee"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Assign To", "تخصیص به")}{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <select
                      id="maintenance-assignee"
                      value={assignedTo}
                      onChange={(event) => setAssignedTo(event.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="">
                        {t("Select employee", "انتخاب کارمند")}
                      </option>

                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {`${employee.first_name} ${employee.last_name}`.trim()}{" "}
                          ({employee.username})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="maintenance-title"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Title", "عنوان")}{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <input
                      id="maintenance-title"
                      type="text"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      required
                      maxLength={200}
                      placeholder={t(
                        "e.g. AC not working",
                        "مثلاً کولر کار نمی‌کند",
                      )}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="maintenance-priority"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      {t("Priority", "اولویت")}
                    </label>

                    <select
                      id="maintenance-priority"
                      value={priority}
                      onChange={(event) => setPriority(event.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                    >
                      <option value="LOW">{t("Low", "کم")}</option>
                      <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                      <option value="HIGH">{t("High", "زیاد")}</option>
                      <option value="URGENT">{t("Urgent", "فوری")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="maintenance-description"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {t("Description", "توضیحات")}{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <textarea
                    id="maintenance-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    required
                    rows={4}
                    placeholder={t(
                      "Describe the maintenance problem...",
                      "مشکل تعمیراتی را شرح دهید...",
                    )}
                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setShowCreateForm(false);
                    resetCreateForm();
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating
                    ? t("Creating...", "در حال ایجاد...")
                    : t("Create Ticket", "ایجاد درخواست")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
