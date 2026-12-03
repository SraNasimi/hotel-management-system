"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber } from "@/i18n/numbers";

type Review = {
  id: number;
  guest: number;
  guest_name: string;
  room: number | null;
  room_number: string;
  rating: number;
  comment: string;
  is_published: boolean;
  staff_reply: string;
  replied_at: string | null;
  created_at: string;
};

type User = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
};

type Asset = {
  id: number;
  code: string;
  name: string;
  asset_type: string;
  room: number | null;
  room_number: string | null;
  location: string;
  status: string;
};

type MaintenanceSkill = {
  id: number;
  name: string;
  description: string;
};

type TokenPayload = {
  role?: string;
};

type ApiList<T> = T[] | { results?: T[] };

type ReplyFilter = "ALL" | "REPLIED" | "UNREPLIED";
type PublicationFilter = "ALL" | "PUBLISHED" | "HIDDEN";

function getList<T>(data: ApiList<T>): T[] {
  return Array.isArray(data) ? data : (data.results ?? []);
}

const getRatingLabel = (rating: number, isFa: boolean = false) => {
  const labels: Record<number, { en: string; fa: string }> = {
    5: { en: "Excellent", fa: "عالی" },
    4: { en: "Very Good", fa: "خیلی خوب" },
    3: { en: "Good", fa: "خوب" },
    2: { en: "Fair", fa: "متوسط" },
    1: { en: "Poor", fa: "ضعیف" },
  };

  const label = labels[rating];
  return label ? (isFa ? label.fa : label.en) : "-";
};

function getPriorityClasses(priority: string): string {
  const classes: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-600",
    MEDIUM: "bg-blue-50 text-blue-700",
    HIGH: "bg-amber-50 text-amber-700",
    URGENT: "bg-red-50 text-red-700",
  };

  return classes[priority] ?? "bg-slate-100 text-slate-600";
}
const getPriorityLabel = (priority: string, isFa: boolean = false) => {
  const labels: Record<string, { en: string; fa: string }> = {
    LOW: { en: "Low", fa: "کم" },
    MEDIUM: { en: "Medium", fa: "متوسط" },
    HIGH: { en: "High", fa: "زیاد" },
    URGENT: { en: "Urgent", fa: "فوری" },
  };

  const label = labels[priority];
  return label ? (isFa ? label.fa : label.en) : priority;
};

function getRatingStars(rating: number) {
  const normalizedRating = Math.max(
    0,
    Math.min(5, Math.round(Number(rating) || 0)),
  );

  return (
    <>
      <span className="text-amber-400">{"★".repeat(normalizedRating)}</span>
      <span className="text-slate-200">{"★".repeat(5 - normalizedRating)}</span>
    </>
  );
}

const inputClasses =
  "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 disabled:cursor-not-allowed disabled:bg-slate-50";

const labelClasses = "mb-1.5 block text-sm font-semibold text-slate-700";

export default function ReviewsPage() {
  const router = useRouter();
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();

  const isFa = language === "fa";

  const t = useCallback((en: string, fa: string) => (isFa ? fa : en), [isFa]);

  const number = (value: number) => formatNumber(value, language);

  const formatDate = (value: string | null): string => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString(isFa ? "fa-IR-u-ca-persian" : "en-GB");
  };

  const [accessChecked, setAccessChecked] = useState(false);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<MaintenanceSkill[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedReview, setSelectedReview] = useState<Review | null>(null);

  const [showCommentModal, setShowCommentModal] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  const [replyText, setReplyText] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [selectedAsset, setSelectedAsset] = useState("");
  const [selectedSkill, setSelectedSkill] = useState("");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [saving, setSaving] = useState(false);

  // جستجو و فیلترها
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [replyFilter, setReplyFilter] = useState<ReplyFilter>("ALL");
  const [publicationFilter, setPublicationFilter] =
    useState<PublicationFilter>("ALL");

  // بررسی سطح دسترسی
  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      const decoded = jwtDecode<TokenPayload>(token);
      const role = decoded.role ?? null;

      if (role !== "MANAGER" && role !== "RECEPTION") {
        router.replace("/dashboard");
        return;
      }

      setAccessChecked(true);
    } catch {
      router.replace("/login");
    }
  }, [router]);

  // دریافت نظرات
  const loadReviews = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/reviews/");
      const reviewList = getList<Review>(data);

      setReviews(
        [...reviewList].sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
      );
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t("Failed to load reviews.", "بارگذاری نظرات ناموفق بود."),
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError, t]);

  // دریافت مهارت‌های تعمیر و نگهداری
  const loadSkills = useCallback(async () => {
    setLoadingSkills(true);

    try {
      const data = await apiFetch("/users/maintenance-skills/");
      setSkills(getList<MaintenanceSkill>(data));
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t(
              "Failed to load maintenance skills.",
              "دریافت مهارت‌های تعمیر و نگهداری ناموفق بود.",
            ),
      );

      setSkills([]);
    } finally {
      setLoadingSkills(false);
    }
  }, [showGlobalError, t]);

  // دریافت تجهیزات
  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);

    try {
      const data = await apiFetch("/assets/");
      setAssets(getList<Asset>(data));
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t("Failed to load assets.", "دریافت تجهیزات ناموفق بود."),
      );

      setAssets([]);
    } finally {
      setLoadingAssets(false);
    }
  }, [showGlobalError, t]);

  // دریافت کارکنان واجد شرایط
  const loadUsers = useCallback(
    async (skillId = "") => {
      setLoadingUsers(true);

      try {
        const query = skillId ? `?skill=${encodeURIComponent(skillId)}` : "";

        const data = await apiFetch(`/users/task-assignees/${query}`);
        const userList = getList<User>(data);

        setUsers(
          userList.filter(
            (user) =>
              user.is_active &&
              ["HOUSEKEEPING", "MAINTENANCE", "INVENTORY"].includes(user.role),
          ),
        );
      } catch (err) {
        showGlobalError(
          err instanceof Error && err.message.trim()
            ? err.message
            : t(
                "Failed to load task assignees.",
                "دریافت کارکنان قابل تخصیص به تسک ناموفق بود.",
              ),
        );

        setUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    },
    [showGlobalError, t],
  );

  // دریافت اطلاعات اولیه
  useEffect(() => {
    if (!accessChecked) return;

    void loadReviews();
    void loadSkills();
    void loadAssets();
    void loadUsers();
  }, [accessChecked, loadReviews, loadSkills, loadAssets, loadUsers]);

  // بستن و پاک‌سازی فرم‌ها
  const closeModals = () => {
    if (saving) return;

    setShowCommentModal(false);
    setShowReplyModal(false);
    setShowTaskModal(false);
    setSelectedReview(null);

    setReplyText("");
    setTaskTitle("");
    setTaskDescription("");
    setAssignedTo("");
    setSelectedAsset("");
    setSelectedSkill("");
    setTaskPriority("MEDIUM");

    setError("");
  };

  // نمایش متن کامل نظر
  const openCommentModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);

    setShowReplyModal(false);
    setShowTaskModal(false);
    setShowCommentModal(true);
  };

  // نمایش فرم پاسخ
  const openReplyModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);
    setReplyText(review.staff_reply || "");

    setShowCommentModal(false);
    setShowTaskModal(false);
    setShowReplyModal(true);
  };

  // نمایش فرم ایجاد تسک
  const openTaskModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);

    setTaskTitle(
      isFa
        ? `پیگیری نظر مربوط به اتاق ${review.room_number || "-"}`
        : `Follow up on review for Room ${review.room_number || "-"}`,
    );

    setTaskDescription("");
    setAssignedTo("");
    setSelectedAsset("");
    setSelectedSkill("");
    setTaskPriority("MEDIUM");

    setShowCommentModal(false);
    setShowReplyModal(false);
    setShowTaskModal(true);

    void loadUsers();
  };

  // تغییر مهارت و دریافت کارکنان مرتبط
  const handleSkillChange = (skillId: string) => {
    setSelectedSkill(skillId);
    setAssignedTo("");

    void loadUsers(skillId);
  };

  // ثبت یا ویرایش پاسخ نظر
  const handleReply = async () => {
    if (!selectedReview) return;

    if (!replyText.trim()) {
      setError(t("Reply cannot be empty.", "متن پاسخ نمی‌تواند خالی باشد."));
      return;
    }

    try {
      setSaving(true);
      setError("");

      await apiFetch(`/reviews/${selectedReview.id}/reply/`, {
        method: "POST",
        body: JSON.stringify({
          staff_reply: replyText.trim(),
        }),
      });

      setShowCommentModal(false);
      setShowReplyModal(false);
      setShowTaskModal(false);
      setSelectedReview(null);
      setReplyText("");
      setError("");

      setSuccessMessage(
        t("Review reply saved successfully.", "پاسخ نظر با موفقیت ذخیره شد."),
      );

      await loadReviews();
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t("Failed to send reply.", "ارسال پاسخ ناموفق بود."),
      );
    } finally {
      setSaving(false);
    }
  };

  // ایجاد تسک مرتبط با نظر
  const handleCreateTask = async () => {
    if (!selectedReview) return;

    if (!taskTitle.trim()) {
      setError(t("Task title is required.", "عنوان تسک الزامی است."));
      return;
    }

    if (!assignedTo) {
      setError(t("Please select an employee.", "لطفاً یک کارمند انتخاب کنید."));
      return;
    }

    const selectedEmployee = users.find(
      (user) => String(user.id) === assignedTo,
    );

    if (!selectedEmployee) {
      setError(
        t(
          "Please select a valid active employee.",
          "لطفاً یک کارمند فعال و معتبر انتخاب کنید.",
        ),
      );
      return;
    }

    if (selectedSkill && selectedEmployee.role !== "MAINTENANCE") {
      setError(
        t(
          "Please select a maintenance employee with the selected skill.",
          "برای مهارت انتخاب‌شده باید یک کارمند بخش تعمیر و نگهداری انتخاب کنید.",
        ),
      );
      return;
    }

    if (selectedAsset) {
      const asset = assets.find((item) => String(item.id) === selectedAsset);

      if (!asset) {
        setError(
          t(
            "The selected asset could not be found.",
            "تجهیز انتخاب‌شده پیدا نشد.",
          ),
        );
        return;
      }

      if (
        !selectedReview.room ||
        Number(asset.room) !== Number(selectedReview.room)
      ) {
        setError(
          t(
            "Please select an asset belonging to the review's room.",
            "لطفاً تجهیزی متعلق به اتاق این نظر انتخاب کنید.",
          ),
        );
        return;
      }
    }

    try {
      setSaving(true);
      setError("");

      await apiFetch(`/reviews/${selectedReview.id}/create_task/`, {
        method: "POST",
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDescription.trim(),
          assigned_to: Number(assignedTo),
          priority: taskPriority,
          asset: selectedAsset ? Number(selectedAsset) : null,
          skill: selectedSkill ? Number(selectedSkill) : null,
        }),
      });

      setShowTaskModal(false);
      setShowCommentModal(false);
      setShowReplyModal(false);
      setSelectedReview(null);

      setTaskTitle("");
      setTaskDescription("");
      setAssignedTo("");
      setSelectedAsset("");
      setSelectedSkill("");
      setTaskPriority("MEDIUM");
      setError("");

      setSuccessMessage(
        t("Task created successfully.", "تسک با موفقیت ایجاد شد."),
      );
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : t("Failed to create task.", "ایجاد تسک ناموفق بود."),
      );
    } finally {
      setSaving(false);
    }
  };

  // نمایش نام واقعی کارمند
  const getUserName = (user: User) => {
    const fullName = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();

    return fullName || user.username;
  };

  const getRoleLabel = (role: string, isFa: boolean = false) => {
    const roles: Record<string, { en: string; fa: string }> = {
      MANAGER: { en: "Manager", fa: "مدیر" },
      RECEPTION: { en: "Reception", fa: "پذیرش" },
      HOUSEKEEPING: { en: "Housekeeping", fa: "خانه‌داری" },
      MAINTENANCE: { en: "Maintenance", fa: "تعمیر و نگهداری" },
      INVENTORY: { en: "Inventory", fa: "انبارداری" },
    };

    const label = roles[role];
    return label ? (isFa ? label.fa : label.en) : role;
  };

  // نمایش کد و نام تجهیز
  const getAssetLabel = (asset: Asset) => {
    const code = asset.code || `Asset #${asset.id}`;
    const name = asset.name || t("Unnamed asset", "تجهیز بدون نام");

    return `${code} — ${name}`;
  };

  // فقط تجهیزات متعلق به اتاق نظر انتخاب‌شده
  const roomAssets = useMemo(
    () =>
      assets.filter(
        (asset) =>
          selectedReview?.room != null &&
          Number(asset.room) === Number(selectedReview.room) &&
          asset.status !== "RETIRED" &&
          asset.status !== "LOST",
      ),
    [assets, selectedReview],
  );

  // آمار نظرات
  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0;

    const total = reviews.reduce(
      (sum, review) => sum + Number(review.rating || 0),
      0,
    );

    return total / reviews.length;
  }, [reviews]);

  const repliedCount = useMemo(
    () =>
      reviews.filter((review) => Boolean(review.staff_reply?.trim())).length,
    [reviews],
  );

  const awaitingReplyCount = reviews.length - repliedCount;

  const publishedCount = useMemo(
    () => reviews.filter((review) => review.is_published).length,
    [reviews],
  );

  // فیلتر نظرات
  const filteredReviews = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return reviews.filter((review) => {
      const matchesSearch =
        !normalizedSearch ||
        (review.guest_name || "").toLowerCase().includes(normalizedSearch) ||
        (review.room_number || "").toLowerCase().includes(normalizedSearch) ||
        (review.comment || "").toLowerCase().includes(normalizedSearch) ||
        (review.staff_reply || "").toLowerCase().includes(normalizedSearch);

      const matchesRating =
        !ratingFilter || String(review.rating) === ratingFilter;

      const hasReply = Boolean(review.staff_reply?.trim());

      const matchesReply =
        replyFilter === "ALL" ||
        (replyFilter === "REPLIED" && hasReply) ||
        (replyFilter === "UNREPLIED" && !hasReply);

      const matchesPublication =
        publicationFilter === "ALL" ||
        (publicationFilter === "PUBLISHED" && review.is_published) ||
        (publicationFilter === "HIDDEN" && !review.is_published);

      return (
        matchesSearch && matchesRating && matchesReply && matchesPublication
      );
    });
  }, [reviews, search, ratingFilter, replyFilter, publicationFilter]);

  const hasFilters = Boolean(
    search.trim() ||
    ratingFilter ||
    replyFilter !== "ALL" ||
    publicationFilter !== "ALL",
  );

  function clearFilters() {
    setSearch("");
    setRatingFilter("");
    setReplyFilter("ALL");
    setPublicationFilter("ALL");
  }

  if (!accessChecked) {
    return null;
  }
  return (
    <main
      dir={direction}
      className="min-h-full bg-slate-50/50 p-4 sm:p-6 lg:p-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* سربرگ */}
        <div className="mb-7">
          <p className="mb-1 text-sm font-medium text-slate-500">
            {t("Hotel Operations", "عملیات هتل")}
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t("Reviews", "نظرات مهمانان")}
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            {t(
              "Manage guest feedback, respond to reviews, and create follow-up tasks when action is required.",
              "بازخورد مهمانان را مدیریت کنید، به نظرات پاسخ دهید و در صورت نیاز تسک پیگیری ایجاد کنید.",
            )}
          </p>
        </div>
        {/* پیام موفقیت */}
        {successMessage && (
          <div
            role="status"
            className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-emerald-700">✓</span>

              <div>
                <p className="text-sm font-semibold text-emerald-800">
                  {t("Success", "موفقیت‌آمیز")}
                </p>

                <p className="mt-1 text-sm text-emerald-700">
                  {successMessage}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label={t("Dismiss success message", "بستن پیام موفقیت")}
              className="rounded-md px-2 py-1 text-lg text-emerald-700 transition hover:bg-emerald-100"
            >
              ×
            </button>
          </div>
        )}
        {/* آمار */}
        <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {t("Total Reviews", "تعداد کل نظرات")}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {number(reviews.length)}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {t(
                    "All recorded guest feedback",
                    "تمام بازخوردهای ثبت‌شده مهمانان",
                  )}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-xl">
                💬
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {t("Average Rating", "میانگین امتیاز")}
                </p>

                <div className="mt-3 flex items-baseline gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900">
                    {number(Number(averageRating.toFixed(1)))}
                  </p>

                  <span className="text-sm text-slate-400">/ 5</span>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {reviews.length > 0
                    ? getRatingLabel(Math.round(averageRating), isFa)
                    : t("No ratings yet", "هنوز امتیازی ثبت نشده است")}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl">
                ⭐
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {t("Replied", "پاسخ داده‌شده")}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {number(repliedCount)}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {t(
                    "Reviews with a staff response",
                    "نظرات دارای پاسخ کارکنان",
                  )}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xl">
                ✓
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {t("Awaiting Reply", "در انتظار پاسخ")}
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {number(awaitingReplyCount)}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {t("Reviews without a response", "نظرات بدون پاسخ")}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
                ✉️
              </div>
            </div>
          </div>
        </section>
        {/* جستجو و فیلتر */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowFilters((previous) => !previous)}
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-start transition hover:bg-slate-50/70"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">
                🔍 {t("Search & Filter", "جستجو و فیلتر")}
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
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
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label
                    htmlFor="review-search"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {t("Search Reviews", "جستجوی نظرات")}
                  </label>

                  <input
                    id="review-search"
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t(
                      "Guest, room or comment...",
                      "نام مهمان، اتاق یا متن نظر...",
                    )}
                    className={inputClasses}
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-rating-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {t("Rating", "امتیاز")}
                  </label>

                  <select
                    id="review-rating-filter"
                    value={ratingFilter}
                    onChange={(event) => setRatingFilter(event.target.value)}
                    className={inputClasses}
                  >
                    <option value="">{t("All Ratings", "همه امتیازها")}</option>

                    {[5, 4, 3, 2, 1].map((rating) => (
                      <option key={rating} value={rating}>
                        {number(rating)} {t("Stars", "ستاره")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="review-reply-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {t("Reply Status", "وضعیت پاسخ")}
                  </label>

                  <select
                    id="review-reply-filter"
                    value={replyFilter}
                    onChange={(event) =>
                      setReplyFilter(event.target.value as ReplyFilter)
                    }
                    className={inputClasses}
                  >
                    <option value="ALL">{t("All Reviews", "همه نظرات")}</option>
                    <option value="REPLIED">
                      {t("Replied", "پاسخ داده‌شده")}
                    </option>
                    <option value="UNREPLIED">
                      {t("Awaiting Reply", "در انتظار پاسخ")}
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="review-publication-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {t("Publication Status", "وضعیت انتشار")}
                  </label>

                  <select
                    id="review-publication-filter"
                    value={publicationFilter}
                    onChange={(event) =>
                      setPublicationFilter(
                        event.target.value as PublicationFilter,
                      )
                    }
                    className={inputClasses}
                  >
                    <option value="ALL">
                      {t("All Statuses", "همه وضعیت‌ها")}
                    </option>
                    <option value="PUBLISHED">
                      {t("Published", "منتشرشده")}
                    </option>
                    <option value="HIDDEN">
                      {t("Not Published", "منتشرنشده")}
                    </option>
                  </select>
                </div>
              </div>

              {hasFilters && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    {t("Clear Filters", "پاک کردن فیلترها")}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
        {/* جدول نظرات */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t("Guest Feedback", "بازخورد مهمانان")}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? t("Loading reviews...", "در حال بارگذاری نظرات...")
                  : t(
                      `Showing ${number(filteredReviews.length)} of ${number(reviews.length)} reviews`,
                      `نمایش ${number(filteredReviews.length)} از ${number(reviews.length)} نظر`,
                    )}
              </p>
            </div>

            {hasFilters && !loading && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start text-xs font-semibold text-slate-600 underline underline-offset-4 transition hover:text-slate-900 sm:self-auto"
              >
                {t("Clear active filters", "پاک کردن فیلترهای فعال")}
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-800"
                aria-label={t("Loading", "در حال بارگذاری")}
              />

              <p className="mt-4 text-sm text-slate-500">
                {t("Loading reviews...", "در حال بارگذاری نظرات...")}
              </p>
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                {hasFilters ? "🔍" : "💬"}
              </div>

              <h3 className="text-base font-semibold text-slate-800">
                {hasFilters
                  ? t("No matching reviews", "نظری مطابق فیلترها پیدا نشد")
                  : t("No reviews found", "هنوز نظری ثبت نشده است")}
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? t(
                      "Try changing your search criteria or clearing the selected filters.",
                      "معیارهای جستجو را تغییر دهید یا فیلترهای انتخاب‌شده را پاک کنید.",
                    )
                  : t(
                      "Guest reviews will appear here when they are available.",
                      "نظرات مهمانان پس از ثبت در این قسمت نمایش داده می‌شوند.",
                    )}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  {t("Clear Filters", "پاک کردن فیلترها")}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-start">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    {[
                      t("Guest", "مهمان"),
                      t("Room", "اتاق"),
                      t("Rating", "امتیاز"),
                      t("Comment", "نظر"),
                      t("Reply", "پاسخ"),
                      t("Status", "وضعیت"),
                      t("Date", "تاریخ"),
                      t("Actions", "عملیات"),
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-5 py-3.5 text-start text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredReviews.map((review) => {
                    const rating = Math.max(
                      0,
                      Math.min(5, Math.round(Number(review.rating) || 0)),
                    );

                    const hasReply = Boolean(review.staff_reply?.trim());
                    const comment = review.comment?.trim() || "";

                    return (
                      <tr
                        key={review.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* مهمان */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                              {(review.guest_name || "?")
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <p className="font-semibold text-slate-800">
                                {review.guest_name ||
                                  t("Unknown Guest", "مهمان نامشخص")}
                              </p>

                              <p
                                className="mt-1 text-xs text-slate-400"
                                dir="ltr"
                              >
                                {t("Review", "نظر")} #{number(review.id)}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* اتاق */}
                        <td className="px-5 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                            {review.room_number
                              ? `${t("Room", "اتاق")} ${review.room_number}`
                              : "-"}
                          </span>
                        </td>

                        {/* امتیاز */}
                        <td className="px-5 py-4">
                          <div
                            className="whitespace-nowrap text-base"
                            aria-label={t(
                              `${rating} out of 5 stars`,
                              `${number(rating)} از ۵ ستاره`,
                            )}
                          >
                            {getRatingStars(rating)}
                          </div>

                          <p className="mt-1 text-xs text-slate-400">
                            {number(rating)}/5
                          </p>
                        </td>

                        {/* خلاصه نظر */}
                        <td className="max-w-[280px] px-5 py-4">
                          <p className="max-w-[280px] overflow-hidden text-ellipsis whitespace-nowrap text-sm text-slate-600">
                            {comment ||
                              t("No comment provided.", "متنی ثبت نشده است.")}
                          </p>

                          {comment.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openCommentModal(review)}
                              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 transition hover:text-blue-900 hover:underline"
                            >
                              {t("View Comment", "مشاهده متن نظر")}
                              <span aria-hidden="true">↗</span>
                            </button>
                          )}
                        </td>

                        {/* وضعیت پاسخ */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                              hasReply
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {hasReply
                              ? t("Replied", "پاسخ داده‌شده")
                              : t("No Reply", "بدون پاسخ")}
                          </span>
                        </td>

                        {/* وضعیت انتشار */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                              review.is_published
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {review.is_published
                              ? t("Published", "منتشرشده")
                              : t("Not Published", "منتشرنشده")}
                          </span>
                        </td>

                        {/* تاریخ */}
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-500">
                          {formatDate(review.created_at)}
                        </td>

                        {/* عملیات */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openReplyModal(review)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              {hasReply
                                ? t("Edit Reply", "ویرایش پاسخ")
                                : t("Reply", "پاسخ دادن")}
                            </button>

                            <button
                              type="button"
                              onClick={() => openTaskModal(review)}
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                            >
                              {t("Create Task", "ایجاد تسک")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* پایین جدول */}
          {!loading && filteredReviews.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
              <p className="text-xs text-slate-500">
                {t(
                  `${number(filteredReviews.length)} reviews displayed · ${number(publishedCount)} published in total`,
                  `${number(filteredReviews.length)} نظر نمایش داده شده · ${number(publishedCount)} نظر منتشرشده در مجموع`,
                )}
              </p>
            </div>
          )}
        </section>
        {/* پنجره نمایش کامل نظر */}
        {showCommentModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModals();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="full-comment-modal-title"
              className="my-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <h2
                    id="full-comment-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {t("Guest Comment", "نظر مهمان")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {t("Full feedback from", "متن کامل بازخورد از")}{" "}
                    {selectedReview.guest_name ||
                      t("Unknown Guest", "مهمان نامشخص")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  aria-label={t("Close comment", "بستن نظر")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>

              <div className="overflow-y-auto p-5 sm:p-6">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {selectedReview.guest_name ||
                        t("Unknown Guest", "مهمان نامشخص")}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {t("Review", "نظر")} #{number(selectedReview.id)}
                      {" · "}
                      {t("Room", "اتاق")} {selectedReview.room_number || "-"}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      {t("Submitted on", "تاریخ ثبت:")}{" "}
                      {formatDate(selectedReview.created_at)}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <div
                      className="text-lg"
                      aria-label={t(
                        `${selectedReview.rating} out of 5 stars`,
                        `${number(selectedReview.rating)} از ۵ ستاره`,
                      )}
                    >
                      {getRatingStars(selectedReview.rating)}
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {number(selectedReview.rating)}/5 ·{" "}
                      {getRatingLabel(Number(selectedReview.rating), isFa)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("Full Comment", "متن کامل نظر")}
                  </p>

                  <div className="max-h-[45vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
                    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                      {selectedReview.comment?.trim() ||
                        t("No comment provided.", "متنی ثبت نشده است.")}
                    </p>
                  </div>
                </div>

                {selectedReview.staff_reply?.trim() && (
                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t("Staff Reply", "پاسخ کارکنان")}
                      </p>

                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        {t("Replied", "پاسخ داده‌شده")}
                      </span>
                    </div>

                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                      <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                        {selectedReview.staff_reply}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={closeModals}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  {t("Close", "بستن")}
                </button>

                <button
                  type="button"
                  onClick={() => openReplyModal(selectedReview)}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  {selectedReview.staff_reply?.trim()
                    ? t("Edit Reply", "ویرایش پاسخ")
                    : t("Reply to Review", "پاسخ به نظر")}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* پنجره پاسخ به نظر */}
        {showReplyModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModals();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reply-modal-title"
              className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <h2
                    id="reply-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {selectedReview.staff_reply
                      ? t("Edit Review Reply", "ویرایش پاسخ نظر")
                      : t("Reply to Review", "پاسخ به نظر")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {t(
                      "Respond professionally to the guest's feedback.",
                      "به بازخورد مهمان به شکلی حرفه‌ای پاسخ دهید.",
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  aria-label={t("Close reply modal", "بستن پنجره پاسخ")}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  ×
                </button>
              </div>

              <div className="space-y-5 p-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {selectedReview.guest_name ||
                          t("Unknown Guest", "مهمان نامشخص")}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {t("Room", "اتاق")} {selectedReview.room_number || "-"}
                      </p>
                    </div>

                    <div className="text-start">
                      <p className="text-base">
                        {getRatingStars(selectedReview.rating)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {number(selectedReview.rating)}/5
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                    {selectedReview.comment ||
                      t("No comment provided.", "متنی ثبت نشده است.")}
                  </p>
                </div>

                <div>
                  <label htmlFor="review-reply" className={labelClasses}>
                    {t("Staff Reply", "پاسخ کارکنان")}
                  </label>

                  <textarea
                    id="review-reply"
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    rows={5}
                    maxLength={5000}
                    disabled={saving}
                    placeholder={t(
                      "Write a professional response to the guest...",
                      "پاسخی حرفه‌ای برای مهمان بنویسید...",
                    )}
                    className={`${inputClasses} resize-y leading-6`}
                  />

                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-400">
                      {t(
                        "Keep your response clear and professional.",
                        "پاسخ خود را واضح و حرفه‌ای بنویسید.",
                      )}
                    </p>

                    <span
                      className="whitespace-nowrap text-xs text-slate-400"
                      dir="ltr"
                    >
                      {number(replyText.length)}/5000
                    </span>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                  >
                    {error}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleReply()}
                  disabled={saving || !replyText.trim()}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? t("Saving...", "در حال ذخیره...")
                    : selectedReview.staff_reply
                      ? t("Save Reply", "ذخیره پاسخ")
                      : t("Send Reply", "ارسال پاسخ")}
                </button>
              </div>
            </div>
          </div>
        )}{" "}
        {/* پنجره ایجاد تسک پیگیری */}
        {showTaskModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModals();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-task-modal-title"
              className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <h2
                    id="create-task-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {t("Create Follow-up Task", "ایجاد تسک پیگیری")}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {t(
                      "Create a task linked to this guest review.",
                      "برای پیگیری این نظر مهمان یک تسک ایجاد کنید.",
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  aria-label={t("Close task modal", "بستن پنجره تسک")}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  ×
                </button>
              </div>

              <div className="max-h-[calc(100vh-12rem)] space-y-5 overflow-y-auto p-6">
                {/* اطلاعات نظر مرتبط */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t("Related Review", "نظر مرتبط")}
                    </p>

                    <span
                      className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200"
                      dir="ltr"
                    >
                      #{number(selectedReview.id)}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500">
                        {t("Guest", "مهمان")}
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {selectedReview.guest_name || "-"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        {t("Room", "اتاق")}
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {selectedReview.room_number
                          ? `${t("Room", "اتاق")} ${selectedReview.room_number}`
                          : "-"}
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">
                        {t("Guest Rating", "امتیاز مهمان")}
                      </p>

                      <p className="mt-1 text-base">
                        {getRatingStars(selectedReview.rating)}

                        <span className="ms-2 text-xs font-medium text-slate-500">
                          {number(selectedReview.rating)}/5
                        </span>
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">
                        {t("Comment", "نظر")}
                      </p>

                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                        {selectedReview.comment ||
                          t("No comment provided.", "متنی ثبت نشده است.")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* عنوان تسک */}
                <div>
                  <label htmlFor="task-title" className={labelClasses}>
                    {t("Task Title", "عنوان تسک")}{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="task-title"
                    type="text"
                    value={taskTitle}
                    onChange={(event) => setTaskTitle(event.target.value)}
                    maxLength={200}
                    disabled={saving}
                    placeholder={t(
                      "Enter task title",
                      "عنوان تسک را وارد کنید",
                    )}
                    className={inputClasses}
                  />
                </div>

                {/* توضیحات */}
                <div>
                  <label htmlFor="task-description" className={labelClasses}>
                    {t("Description", "توضیحات")}
                  </label>

                  <textarea
                    id="task-description"
                    value={taskDescription}
                    onChange={(event) => setTaskDescription(event.target.value)}
                    rows={3}
                    maxLength={5000}
                    disabled={saving}
                    placeholder={t(
                      "Describe what needs to be done...",
                      "شرح دهید چه کاری باید انجام شود...",
                    )}
                    className={`${inputClasses} resize-y leading-6`}
                  />
                </div>

                {/* دارایی مرتبط */}
                <div>
                  <label htmlFor="task-asset" className={labelClasses}>
                    {t("Related Asset", "دارایی مرتبط")}
                  </label>

                  <select
                    id="task-asset"
                    value={selectedAsset}
                    onChange={(event) => setSelectedAsset(event.target.value)}
                    disabled={saving || !selectedReview.room || loadingAssets}
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingAssets
                        ? t("Loading assets...", "در حال بارگذاری دارایی‌ها...")
                        : t("No asset selected", "بدون انتخاب دارایی")}
                    </option>

                    {roomAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {getAssetLabel(asset)}
                        {asset.room_number
                          ? ` — ${t("Room", "اتاق")} ${asset.room_number}`
                          : ""}
                      </option>
                    ))}
                  </select>

                  {!selectedReview.room && (
                    <p className="mt-1.5 text-xs text-amber-700">
                      {t(
                        "This review is not linked to a room, so an asset cannot be selected.",
                        "این نظر به اتاقی متصل نیست؛ بنابراین امکان انتخاب دارایی وجود ندارد.",
                      )}
                    </p>
                  )}

                  {selectedReview.room &&
                    !loadingAssets &&
                    roomAssets.length === 0 && (
                      <p className="mt-1.5 text-xs text-slate-500">
                        {t(
                          "No eligible assets were found for this room.",
                          "دارایی واجد شرایطی برای این اتاق پیدا نشد.",
                        )}
                      </p>
                    )}

                  <p className="mt-1.5 text-xs text-slate-400">
                    {t(
                      "Only assets belonging to the review's room are shown.",
                      "فقط دارایی‌های متعلق به اتاق مربوط به این نظر نمایش داده می‌شوند.",
                    )}
                  </p>
                </div>

                {/* مهارت تعمیر و نگهداری */}
                <div>
                  <label htmlFor="task-skill" className={labelClasses}>
                    {t("Maintenance Skill", "مهارت تعمیر و نگهداری")}
                  </label>

                  <select
                    id="task-skill"
                    value={selectedSkill}
                    onChange={(event) => handleSkillChange(event.target.value)}
                    disabled={saving || loadingSkills}
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingSkills
                        ? t("Loading skills...", "در حال بارگذاری مهارت‌ها...")
                        : t("No skill selected", "بدون انتخاب مهارت")}
                    </option>

                    {skills.map((skill) => (
                      <option key={skill.id} value={skill.id}>
                        {skill.name}
                      </option>
                    ))}
                  </select>

                  {selectedSkill && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      {t(
                        "Select a Maintenance employee who matches the selected skill.",
                        "کارمند بخش تعمیر و نگهداری متناسب با مهارت انتخاب‌شده را انتخاب کنید.",
                      )}
                    </p>
                  )}

                  {selectedSkill &&
                    !loadingSkills &&
                    skills.find((skill) => String(skill.id) === selectedSkill)
                      ?.description && (
                      <p className="mt-1.5 text-xs leading-5 text-slate-400">
                        {
                          skills.find(
                            (skill) => String(skill.id) === selectedSkill,
                          )?.description
                        }
                      </p>
                    )}
                </div>

                {/* مسئول انجام تسک */}
                <div>
                  <label htmlFor="task-assignee" className={labelClasses}>
                    {t("Assign To", "ارجاع به")}{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <select
                    id="task-assignee"
                    value={assignedTo}
                    onChange={(event) => setAssignedTo(event.target.value)}
                    disabled={saving || loadingUsers || users.length === 0}
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingUsers
                        ? t(
                            "Loading employees...",
                            "در حال بارگذاری کارکنان...",
                          )
                        : t("Select employee", "انتخاب کارمند")}
                    </option>

                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)} — {getRoleLabel(user.role, isFa)}
                      </option>
                    ))}
                  </select>

                  {!loadingUsers && users.length === 0 && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      {selectedSkill
                        ? t(
                            "No eligible active employees were found for this skill.",
                            "کارمند فعال واجد شرایطی برای این مهارت پیدا نشد.",
                          )
                        : t(
                            "No eligible active employees were found.",
                            "کارمند فعال واجد شرایطی پیدا نشد.",
                          )}
                    </p>
                  )}
                </div>

                {/* اولویت */}
                <div>
                  <label htmlFor="task-priority" className={labelClasses}>
                    {t("Priority", "اولویت")}
                  </label>

                  <select
                    id="task-priority"
                    value={taskPriority}
                    onChange={(event) => setTaskPriority(event.target.value)}
                    disabled={saving}
                    className={inputClasses}
                  >
                    <option value="LOW">{t("Low", "کم")}</option>
                    <option value="MEDIUM">{t("Medium", "متوسط")}</option>
                    <option value="HIGH">{t("High", "زیاد")}</option>
                    <option value="URGENT">{t("Urgent", "فوری")}</option>
                  </select>

                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getPriorityClasses(
                      taskPriority,
                    )}`}
                  >
                    {getPriorityLabel(taskPriority, isFa)}{" "}
                    {t("Priority", "اولویت")}
                  </span>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                  >
                    {error}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t("Cancel", "انصراف")}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCreateTask()}
                  disabled={
                    saving || loadingUsers || !assignedTo || !taskTitle.trim()
                  }
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? t("Creating Task...", "در حال ایجاد تسک...")
                    : t("Create Task", "ایجاد تسک")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
