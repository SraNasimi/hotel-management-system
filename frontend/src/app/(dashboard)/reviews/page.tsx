"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";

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
  return Array.isArray(data) ? data : data.results ?? [];
}

function formatDate(value: string | null): string {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function getRatingLabel(rating: number): string {
  if (rating >= 4.5) return "Excellent";
  if (rating >= 3.5) return "Very Good";
  if (rating >= 2.5) return "Good";
  if (rating >= 1.5) return "Fair";

  return "Poor";
}

function getPriorityClasses(priority: string): string {
  const classes: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-600",
    MEDIUM: "bg-blue-50 text-blue-700",
    HIGH: "bg-amber-50 text-amber-700",
    URGENT: "bg-red-50 text-red-700",
  };

  return classes[priority] ?? "bg-slate-100 text-slate-600";
}

function getRatingStars(rating: number) {
  const normalizedRating = Math.max(
    0,
    Math.min(5, Math.round(Number(rating) || 0))
  );

  return (
    <>
      <span className="text-amber-400">
        {"★".repeat(normalizedRating)}
      </span>
      <span className="text-slate-200">
        {"★".repeat(5 - normalizedRating)}
      </span>
    </>
  );
}

const inputClasses =
  "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 disabled:cursor-not-allowed disabled:bg-slate-50";

const labelClasses =
  "mb-1.5 block text-sm font-semibold text-slate-700";

export default function ReviewsPage() {
  const router = useRouter();
  const { showGlobalError } = useGlobalError();

  const [accessChecked, setAccessChecked] = useState(false);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [skills, setSkills] = useState<MaintenanceSkill[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedReview, setSelectedReview] =
    useState<Review | null>(null);

  const [showCommentModal, setShowCommentModal] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  const [replyText, setReplyText] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [selectedAsset, setSelectedAsset] = useState("");
  const [selectedSkill, setSelectedSkill] = useState("");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [saving, setSaving] = useState(false);

  // Search and filters
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [replyFilter, setReplyFilter] =
    useState<ReplyFilter>("ALL");
  const [publicationFilter, setPublicationFilter] =
    useState<PublicationFilter>("ALL");

  // Check access.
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

  // Load reviews.
  const loadReviews = useCallback(async () => {
    try {
      setLoading(true);

      const data = await apiFetch("/reviews/");
      const reviewList = getList<Review>(data);

      setReviews(
        [...reviewList].sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        )
      );
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to load reviews."
      );
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  // Load maintenance skills.
  const loadSkills = useCallback(async () => {
    setLoadingSkills(true);

    try {
      const data = await apiFetch("/users/maintenance-skills/");
      setSkills(getList<MaintenanceSkill>(data));
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to load maintenance skills."
      );

      setSkills([]);
    } finally {
      setLoadingSkills(false);
    }
  }, [showGlobalError]);

  // Load assets.
  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);

    try {
      const data = await apiFetch("/assets/");
      setAssets(getList<Asset>(data));
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to load assets."
      );

      setAssets([]);
    } finally {
      setLoadingAssets(false);
    }
  }, [showGlobalError]);

  // Load eligible employees.
  const loadUsers = useCallback(
    async (skillId = "") => {
      setLoadingUsers(true);

      try {
        const query = skillId
          ? `?skill=${encodeURIComponent(skillId)}`
          : "";

        const data = await apiFetch(
          `/users/task-assignees/${query}`
        );

        const userList = getList<User>(data);

        setUsers(
          userList.filter(
            (user) =>
              user.is_active &&
              [
                "HOUSEKEEPING",
                "MAINTENANCE",
                "INVENTORY",
              ].includes(user.role)
          )
        );
      } catch (err) {
        showGlobalError(
          err instanceof Error && err.message.trim()
            ? err.message
            : "Failed to load task assignees."
        );

        setUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    },
    [showGlobalError]
  );

  // Initial data loading.
  useEffect(() => {
    if (!accessChecked) return;

    void loadReviews();
    void loadSkills();
    void loadAssets();
    void loadUsers();
  }, [
    accessChecked,
    loadReviews,
    loadSkills,
    loadAssets,
    loadUsers,
  ]);

  // Close and reset all modals.
  const closeModals = () => {
    if (saving) return;

    setShowCommentModal(false);
    setShowReplyModal(false);
    setShowTaskModal(false);
    setSelectedReview(null);

    setReplyText("");setTaskTitle("");
    setTaskDescription("");
    setAssignedTo("");
    setSelectedAsset("");
    setSelectedSkill("");
    setTaskPriority("MEDIUM");

    setError("");
  };

  // Open full comment modal.
  const openCommentModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);

    setShowReplyModal(false);
    setShowTaskModal(false);
    setShowCommentModal(true);
  };

  // Open reply modal.
  const openReplyModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);
    setReplyText(review.staff_reply || "");

    setShowCommentModal(false);
    setShowTaskModal(false);
    setShowReplyModal(true);
  };

  // Open task modal.
  const openTaskModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);

    setTaskTitle(
      `Follow up on review for Room ${review.room_number || "-"}`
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

  // Change skill and reload eligible employees.
  const handleSkillChange = (skillId: string) => {
    setSelectedSkill(skillId);
    setAssignedTo("");

    void loadUsers(skillId);
  };

  // Send or update review reply.
  const handleReply = async () => {
    if (!selectedReview) return;

    if (!replyText.trim()) {
      setError("Reply cannot be empty.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await apiFetch(
        `/reviews/${selectedReview.id}/reply/`,
        {
          method: "POST",
          body: JSON.stringify({
            staff_reply: replyText.trim(),
          }),
        }
      );

      setShowCommentModal(false);
      setShowReplyModal(false);
      setShowTaskModal(false);
      setSelectedReview(null);
      setReplyText("");
      setError("");

      setSuccessMessage("Review reply saved successfully.");

      await loadReviews();
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to send reply."
      );
    } finally {
      setSaving(false);
    }
  };

  // Create a task linked to the review.
  const handleCreateTask = async () => {
    if (!selectedReview) return;

    if (!taskTitle.trim()) {
      setError("Task title is required.");
      return;
    }

    if (!assignedTo) {
      setError("Please select an employee.");
      return;
    }

    const selectedEmployee = users.find(
      (user) => String(user.id) === assignedTo
    );

    if (!selectedEmployee) {
      setError("Please select a valid active employee.");
      return;
    }

    if (
      selectedSkill &&
      selectedEmployee.role !== "MAINTENANCE"
    ) {
      setError(
        "Please select a maintenance employee with the selected skill."
      );
      return;
    }

    if (selectedAsset) {
      const asset = assets.find(
        (item) => String(item.id) === selectedAsset
      );

      if (!asset) {
        setError("The selected asset could not be found.");
        return;
      }

      if (
        !selectedReview.room ||
        Number(asset.room) !== Number(selectedReview.room)
      ) {
        setError(
          "Please select an asset belonging to the review's room."
        );
        return;
      }
    }

    try {
      setSaving(true);
      setError("");

      await apiFetch(
        `/reviews/${selectedReview.id}/create_task/`,
        {
          method: "POST",
          body: JSON.stringify({
            title: taskTitle.trim(),
            description: taskDescription.trim(),assigned_to: Number(assignedTo),
            priority: taskPriority,
            asset: selectedAsset
              ? Number(selectedAsset)
              : null,
            skill: selectedSkill
              ? Number(selectedSkill)
              : null,
          }),
        }
      );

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

      setSuccessMessage("Task created successfully.");
    } catch (err) {
      showGlobalError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to create task."
      );
    } finally {
      setSaving(false);
    }
  };

  // Display employee's real name.
  const getUserName = (user: User) => {
    const fullName =
      `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();

    return fullName || user.username;
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "HOUSEKEEPING":
        return "Housekeeping";
      case "MAINTENANCE":
        return "Maintenance";
      case "INVENTORY":
        return "Inventory";
      default:
        return role.replaceAll("_", " ");
    }
  };

  // Display asset code and name.
  const getAssetLabel = (asset: Asset) => {
    const code = asset.code || `Asset #${asset.id}`;
    const name = asset.name || "Unnamed asset";

    return `${code} — ${name}`;
  };

  // Only show assets belonging to the selected review's room.
  const roomAssets = useMemo(
    () =>
      assets.filter(
        (asset) =>
          selectedReview?.room != null &&
          Number(asset.room) === Number(selectedReview.room) &&
          asset.status !== "RETIRED" &&
          asset.status !== "LOST"
      ),
    [assets, selectedReview]
  );

  // Statistics.
  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0;

    const total = reviews.reduce(
      (sum, review) => sum + Number(review.rating || 0),
      0
    );

    return total / reviews.length;
  }, [reviews]);

  const repliedCount = useMemo(
    () =>
      reviews.filter((review) =>
        Boolean(review.staff_reply?.trim())
      ).length,
    [reviews]
  );

  const awaitingReplyCount = reviews.length - repliedCount;

  const publishedCount = useMemo(
    () => reviews.filter((review) => review.is_published).length,
    [reviews]
  );

  // Filter reviews.
  const filteredReviews = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return reviews.filter((review) => {
      const matchesSearch =
        !normalizedSearch ||
        (review.guest_name || "")
          .toLowerCase()
          .includes(normalizedSearch) ||
        (review.room_number || "")
          .toLowerCase()
          .includes(normalizedSearch) ||
        (review.comment || "")
          .toLowerCase()
          .includes(normalizedSearch) ||
        (review.staff_reply || "")
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesRating =
        !ratingFilter ||
        String(review.rating) === ratingFilter;

      const hasReply = Boolean(review.staff_reply?.trim());

      const matchesReply =
        replyFilter === "ALL" ||
        (replyFilter === "REPLIED" && hasReply) ||
        (replyFilter === "UNREPLIED" && !hasReply);

      const matchesPublication =
        publicationFilter === "ALL" ||
        (publicationFilter === "PUBLISHED" &&
          review.is_published) ||
        (publicationFilter === "HIDDEN" &&
          !review.is_published);

      return (
        matchesSearch &&
        matchesRating &&
        matchesReply &&
        matchesPublication
      );
    });
  }, [
    reviews,
    search,
    ratingFilter,
    replyFilter,
    publicationFilter,
  ]);const hasFilters = Boolean(
    search.trim() ||
    ratingFilter ||
    replyFilter !== "ALL" ||
    publicationFilter !== "ALL"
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
    <main className="min-h-full bg-slate-50/50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-7">
          <p className="mb-1 text-sm font-medium text-slate-500">
            Hotel Operations
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Reviews
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Manage guest feedback, respond to reviews, and create
            follow-up tasks when action is required.
          </p>
        </div>

        {/* Success Message */}
        {successMessage && (
          <div
            role="status"
            className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-emerald-700">✓</span>

              <div>
                <p className="text-sm font-semibold text-emerald-800">
                  Success
                </p>

                <p className="mt-1 text-sm text-emerald-700">
                  {successMessage}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss success message"
              className="rounded-md px-2 py-1 text-lg text-emerald-700 transition hover:bg-emerald-100"
            >
              ×
            </button>
          </div>
        )}

        {/* Statistics */}
        <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Total Reviews
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {reviews.length.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  All recorded guest feedback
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
                  Average Rating
                </p>

                <div className="mt-3 flex items-baseline gap-2">
                  <p className="text-3xl font-bold tracking-tight text-slate-900">
                    {averageRating.toFixed(1)}
                  </p>

                  <span className="text-sm text-slate-400">/ 5</span>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {reviews.length > 0
                    ? getRatingLabel(averageRating)
                    : "No ratings yet"}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-xl">
                ⭐
              </div>
            </div>
          </div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Replied
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {repliedCount.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  Reviews with a staff response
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
                  Awaiting Reply
                </p>

                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {awaitingReplyCount.toLocaleString("en-US")}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  Reviews without a response
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
                ✉️
              </div>
            </div>
          </div>
        </section>

        {/* Search & Filter */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() =>
              setShowFilters((previous) => !previous)
            }
            aria-expanded={showFilters}
            className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-slate-50/70"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">
                🔍 Search &amp; Filter
              </span>

              {hasFilters && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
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
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label
                    htmlFor="review-search"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Search Reviews
                  </label>

                  <input
                    id="review-search"
                    type="text"
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Guest, room or comment..."
                    className={inputClasses}
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-rating-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Rating
                  </label>

                  <select
                    id="review-rating-filter"
                    value={ratingFilter}
                    onChange={(event) =>
                      setRatingFilter(event.target.value)
                    }
                    className={inputClasses}
                  >
                    <option value="">All Ratings</option>{[5, 4, 3, 2, 1].map((rating) => (
                      <option key={rating} value={rating}>
                        {rating} {rating === 1 ? "Star" : "Stars"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="review-reply-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Reply Status
                  </label>

                  <select
                    id="review-reply-filter"
                    value={replyFilter}
                    onChange={(event) =>
                      setReplyFilter(
                        event.target.value as ReplyFilter
                      )
                    }
                    className={inputClasses}
                  >
                    <option value="ALL">All Reviews</option>
                    <option value="REPLIED">Replied</option>
                    <option value="UNREPLIED">Awaiting Reply</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="review-publication-filter"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    Publication Status
                  </label>

                  <select
                    id="review-publication-filter"
                    value={publicationFilter}
                    onChange={(event) =>
                      setPublicationFilter(
                        event.target.value as PublicationFilter
                      )
                    }
                    className={inputClasses}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="HIDDEN">Not Published</option>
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
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Reviews Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Guest Feedback
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? "Loading reviews..."
                  : `Showing ${filteredReviews.length.toLocaleString(
                      "en-US"
                    )} of ${reviews.length.toLocaleString(
                      "en-US"
                    )} reviews`}
              </p>
            </div>

            {hasFilters && !loading && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start text-xs font-semibold text-slate-600 underline underline-offset-4 transition hover:text-slate-900 sm:self-auto"
              >
                Clear active filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center px-6 py-16">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-800"
                aria-label="Loading"
              /><p className="mt-4 text-sm text-slate-500">
                Loading reviews...
              </p>
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                {hasFilters ? "🔍" : "💬"}
              </div>

              <h3 className="text-base font-semibold text-slate-800">
                {hasFilters
                  ? "No matching reviews"
                  : "No reviews found"}
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {hasFilters
                  ? "Try changing your search criteria or clearing the selected filters."
                  : "Guest reviews will appear here when they are available."}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Guest
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Room
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Rating
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Comment
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Reply
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Status
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Date
                    </th>

                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredReviews.map((review) => {
                    const rating = Math.max(
                      0,
                      Math.min(
                        5,
                        Math.round(Number(review.rating) || 0)
                      )
                    );

                    const hasReply = Boolean(
                      review.staff_reply?.trim()
                    );

                    const comment = review.comment?.trim() || "";

                    return (
                      <tr
                        key={review.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* Guest */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                              {(review.guest_name || "?")
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <p className="font-semibold text-slate-800">
                                {review.guest_name || "Unknown Guest"}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                Review #{review.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Room */}
                        <td className="px-5 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                            {review.room_number
                              ? `Room ${review.room_number}`
                              : "-"}
                          </span>
                        </td>

                        {/* Rating */}
                        <td className="px-5 py-4">
                          <div
                            className="whitespace-nowrap text-base"
                            aria-label={`${rating} out of 5 stars`}
                          >
                            {getRatingStars(rating)}
                          </div>

                          <p className="mt-1 text-xs text-slate-400">
                            {rating}/5
                          </p>
                        </td>

                        {/* Comment Preview */}
                        <td className="max-w-[280px] px-5 py-4">
                          <p className="max-w-[280px] overflow-hidden text-ellipsis whitespace-nowrap text-sm text-slate-600">
                            {comment || "No comment provided."}
                          </p>

                          {comment.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openCommentModal(review)}
                              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 transition hover:text-blue-900 hover:underline"
                            >
                              View Comment
                              <span aria-hidden="true">↗</span>
                            </button>
                          )}
                        </td>

                        {/* Reply */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                              hasReply
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {hasReply ? "Replied" : "No Reply"}
                          </span>
                        </td>

                        {/* Publication Status */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                              review.is_published
                                ? "bg-blue-50 text-blue-700": "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {review.is_published
                              ? "Published"
                              : "Not Published"}
                          </span>
                        </td>

                        {/* Date */}
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-500">
                          {formatDate(review.created_at)}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openReplyModal(review)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              {hasReply ? "Edit Reply" : "Reply"}
                            </button>

                            <button
                              type="button"
                              onClick={() => openTaskModal(review)}
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                            >
                              Create Task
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

          {/* Footer */}
          {!loading && filteredReviews.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
              <p className="text-xs text-slate-500">
                {filteredReviews.length.toLocaleString("en-US")}{" "}
                review{filteredReviews.length !== 1 ? "s" : ""} displayed
                {" · "}
                {publishedCount.toLocaleString("en-US")} published in total
              </p>
            </div>
          )}
        </section>

        {/* Full Comment Modal */}
        {showCommentModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeModals();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="full-comment-modal-title"
              className="my-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <h2
                    id="full-comment-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Guest Comment
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Full feedback from{" "}
                    {selectedReview.guest_name || "Unknown Guest"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  aria-label="Close comment"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>{/* Modal Content */}
              <div className="overflow-y-auto p-5 sm:p-6">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {selectedReview.guest_name || "Unknown Guest"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Review #{selectedReview.id}
                      {" · "}
                      Room {selectedReview.room_number || "-"}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      Submitted on {formatDate(selectedReview.created_at)}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <div
                      className="text-lg"
                      aria-label={`${selectedReview.rating} out of 5 stars`}
                    >
                      {getRatingStars(selectedReview.rating)}
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {selectedReview.rating}/5 ·{" "}
                      {getRatingLabel(Number(selectedReview.rating))}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Full Comment
                  </p>

                  <div className="max-h-[45vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
                    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                      {selectedReview.comment?.trim() ||
                        "No comment provided."}
                    </p>
                  </div>
                </div>

                {selectedReview.staff_reply?.trim() && (
                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Staff Reply
                      </p>

                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Replied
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

              {/* Modal Footer */}
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={closeModals}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => openReplyModal(selectedReview)}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  {selectedReview.staff_reply?.trim()
                    ? "Edit Reply"
                    : "Reply to Review"}
                </button>
              </div>
            </div>
          </div>
        )}{/* Reply Modal */}
        {showReplyModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeModals();
              }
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
                      ? "Edit Review Reply"
                      : "Reply to Review"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Respond professionally to the guest's feedback.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  aria-label="Close reply modal"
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
                        {selectedReview.guest_name || "Unknown Guest"}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Room {selectedReview.room_number || "-"}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-base">
                        {getRatingStars(selectedReview.rating)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {selectedReview.rating}/5
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                    {selectedReview.comment || "No comment provided."}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="review-reply"
                    className={labelClasses}
                  >
                    Staff Reply
                  </label>

                  <textarea
                    id="review-reply"
                    value={replyText}
                    onChange={(event) =>
                      setReplyText(event.target.value)
                    }
                    rows={5}
                    maxLength={5000}
                    disabled={saving}
                    placeholder="Write a professional response to the guest..."
                    className={`${inputClasses} resize-y leading-6`}
                  />

                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-400">
                      Keep your response clear and professional.
                    </p>

                    <span className="whitespace-nowrap text-xs text-slate-400">
                      {replyText.length}/5000
                    </span>
                  </div>
                </div>{error && (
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
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleReply()}
                  disabled={saving || !replyText.trim()}
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : selectedReview.staff_reply
                      ? "Save Reply"
                      : "Send Reply"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Create Task Modal */}
        {showTaskModal && selectedReview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeModals();
              }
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
                    Create Follow-up Task
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Create a task linked to this guest review.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModals}
                  disabled={saving}
                  aria-label="Close task modal"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  ×
                </button>
              </div>

              <div className="max-h-[calc(100vh-12rem)] space-y-5 overflow-y-auto p-6">
                {/* Review Reference */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Related Review
                    </p>

                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
                      #{selectedReview.id}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500">Guest</p><p className="mt-1 text-sm font-semibold text-slate-800">
                        {selectedReview.guest_name || "-"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Room</p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {selectedReview.room_number
                          ? `Room ${selectedReview.room_number}`
                          : "-"}
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">
                        Guest Rating
                      </p>

                      <p className="mt-1 text-base">
                        {getRatingStars(selectedReview.rating)}

                        <span className="ml-2 text-xs font-medium text-slate-500">
                          {selectedReview.rating}/5
                        </span>
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-500">
                        Comment
                      </p>

                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                        {selectedReview.comment || "No comment provided."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Task Title */}
                <div>
                  <label htmlFor="task-title" className={labelClasses}>
                    Task Title <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="task-title"
                    type="text"
                    value={taskTitle}
                    onChange={(event) =>
                      setTaskTitle(event.target.value)
                    }
                    maxLength={200}
                    disabled={saving}
                    placeholder="Enter task title"
                    className={inputClasses}
                  />
                </div>

                {/* Description */}
                <div>
                  <label
                    htmlFor="task-description"
                    className={labelClasses}
                  >
                    Description
                  </label>

                  <textarea
                    id="task-description"
                    value={taskDescription}
                    onChange={(event) =>
                      setTaskDescription(event.target.value)
                    }
                    rows={3}
                    maxLength={5000}
                    disabled={saving}
                    placeholder="Describe what needs to be done..."
                    className={`${inputClasses} resize-y leading-6`}
                  />
                </div>

                {/* Asset */}
                <div>
                  <label htmlFor="task-asset" className={labelClasses}>
                    Related Asset
                  </label>

                  <select
                    id="task-asset"
                    value={selectedAsset}
                    onChange={(event) =>
                      setSelectedAsset(event.target.value)
                    }
                    disabled={
                      saving ||
                      !selectedReview.room ||
                      loadingAssets
                    }
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingAssets
                        ? "Loading assets..."
                        : "No asset selected"}
                    </option>{roomAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {getAssetLabel(asset)}
                        {asset.room_number
                          ?  `— Room ${asset.room_number}`
                          : ""}
                      </option>
                    ))}
                  </select>

                  {!selectedReview.room && (
                    <p className="mt-1.5 text-xs text-amber-700">
                      This review is not linked to a room, so an asset
                      cannot be selected.
                    </p>
                  )}

                  {selectedReview.room &&
                    !loadingAssets &&
                    roomAssets.length === 0 && (
                      <p className="mt-1.5 text-xs text-slate-500">
                        No eligible assets were found for this room.
                      </p>
                    )}

                  <p className="mt-1.5 text-xs text-slate-400">
                    Only assets belonging to the review's room are shown.
                  </p>
                </div>

                {/* Maintenance Skill */}
                <div>
                  <label htmlFor="task-skill" className={labelClasses}>
                    Maintenance Skill
                  </label>

                  <select
                    id="task-skill"
                    value={selectedSkill}
                    onChange={(event) =>
                      handleSkillChange(event.target.value)
                    }
                    disabled={saving || loadingSkills}
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingSkills
                        ? "Loading skills..."
                        : "No skill selected"}
                    </option>

                    {skills.map((skill) => (
                      <option key={skill.id} value={skill.id}>
                        {skill.name}
                      </option>
                    ))}
                  </select>

                  {selectedSkill && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Select a Maintenance employee who matches the
                      selected skill.
                    </p>
                  )}

                  {selectedSkill &&
                    !loadingSkills &&
                    skills.find(
                      (skill) => String(skill.id) === selectedSkill
                    )?.description && (
                      <p className="mt-1.5 text-xs leading-5 text-slate-400">
                        {
                          skills.find(
                            (skill) =>
                              String(skill.id) === selectedSkill
                          )?.description
                        }
                      </p>
                    )}
                </div>

                {/* Assigned Employee */}
                <div>
                  <label
                    htmlFor="task-assignee"
                    className={labelClasses}
                  >
                    Assign To <span className="text-red-500">*</span>
                  </label>

                  <select
                    id="task-assignee"
                    value={assignedTo}
                    onChange={(event) =>
                      setAssignedTo(event.target.value)
                    }
                    disabled={
                      saving ||
                      loadingUsers ||
                      users.length === 0
                    }
                    className={inputClasses}
                  >
                    <option value="">
                      {loadingUsers
                        ? "Loading employees..."
                        : "Select employee"}
                    </option>{users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {getUserName(user)} — {getRoleLabel(user.role)}
                      </option>
                    ))}
                  </select>

                  {!loadingUsers && users.length === 0 && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      {selectedSkill
                        ? "No eligible active employees were found for this skill."
                        : "No eligible active employees were found."}
                    </p>
                  )}
                </div>

                {/* Priority */}
                <div>
                  <label
                    htmlFor="task-priority"
                    className={labelClasses}
                  >
                    Priority
                  </label>

                  <select
                    id="task-priority"
                    value={taskPriority}
                    onChange={(event) =>
                      setTaskPriority(event.target.value)
                    }
                    disabled={saving}
                    className={inputClasses}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>

                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getPriorityClasses(
                      taskPriority
                    )}`}
                  >
                    {taskPriority.replaceAll("_", " ")} Priority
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
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => void handleCreateTask()}
                  disabled={
                    saving ||
                    loadingUsers ||
                    !assignedTo ||
                    !taskTitle.trim()
                  }
                  className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Creating Task..." : "Create Task"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}