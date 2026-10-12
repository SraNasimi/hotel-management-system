"use client";

import { useCallback, useEffect, useState } from "react";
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

function getList<T>(data: ApiList<T>): T[] {
  return Array.isArray(data) ? data : data.results ?? [];
}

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
        err instanceof Error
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
        err instanceof Error
          ? err.message
          : "Failed to load maintenance skills."
      );
      setSkills([]);
    } finally {
      setLoadingSkills(false);
    }
  }, [showGlobalError]);// Load assets.
  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);

    try {
      const data = await apiFetch("/assets/");
      setAssets(getList<Asset>(data));
    } catch (err) {
      showGlobalError(
        err instanceof Error
          ? err.message
          : "Failed to load assets."
      );
      setAssets([]);
    } finally {
      setLoadingAssets(false);
    }
  }, [showGlobalError]);

  // Load eligible employees.
  // When a skill is selected, ask the backend to filter employees.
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
          err instanceof Error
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

  // Close and reset modals.
  const closeModals = () => {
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
    setSaving(false);
  };

  // Open reply modal.
  const openReplyModal = (review: Review) => {
    setError("");
    setSuccessMessage("");
    setSelectedReview(review);
    setReplyText(review.staff_reply || "");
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

    setShowTaskModal(true);

    // Restore the complete assignee list for a new task.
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

      closeModals();
      setSuccessMessage("Review reply saved successfully.");

      await loadReviews();
    } catch (err) {
      showGlobalError(
        err instanceof Error
          ? err.message
          : "Failed to send reply."
      );
    } finally {
      setSaving(false);
    }
  };

  // Create a generic task linked to the review.
  const handleCreateTask = async () => {
    if (!selectedReview) return;

    if (!taskTitle.trim()) {
      setError("Task title is required.");
      return;
    }

    if (!assignedTo) {
      setError("Please select an employee.");
      return;
    }const selectedEmployee = users.find(
      (user) => String(user.id) === assignedTo
    );

    if (!selectedEmployee) {
      setError("Please select a valid active employee.");
      return;
    }

    // A selected maintenance skill requires a matching employee.
    if (
      selectedSkill &&
      selectedEmployee.role !== "MAINTENANCE"
    ) {
      setError(
        "Please select a maintenance employee with the selected skill."
      );
      return;
    }

    // Ensure the selected asset belongs to this review's room.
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
            description: taskDescription.trim(),
            assigned_to: Number(assignedTo),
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

      closeModals();
      setSuccessMessage("Task created successfully.");
    } catch (err) {
      showGlobalError(
        err instanceof Error
          ? err.message
          : "Failed to create task."
      );
    } finally {
      setSaving(false);
    }
  };

  // Display the employee's real name, falling back to username.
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
        return role;
    }
  };

  // Display the asset's real code and name.
  const getAssetLabel = (asset: Asset) => {
    const code = asset.code || `Asset #${asset.id}`;
    const name = asset.name || "Unnamed asset";

    return `${code} — ${name}`;
  };

  // Only show assets belonging to the selected review's room.
  const roomAssets = assets.filter(
    (asset) =>
      selectedReview?.room != null &&
      Number(asset.room) === Number(selectedReview.room) &&
      asset.status !== "RETIRED" &&
      asset.status !== "LOST"
  );

  if (!accessChecked) {
    return null;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-800">
          Reviews
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          View guest feedback, respond to reviews, and create
          tasks when action is required.
        </p>
      </div>

      {/* Local validation errors */}
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {/* Success */}
      {successMessage && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {successMessage}

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="ml-3 font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}{/* Loading */}
      {loading && (
        <p className="text-sm text-slate-500">
          Loading reviews...
        </p>
      )}

      {/* Empty */}
      {!loading && reviews.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-500">
            No reviews found.
          </p>
        </div>
      )}

      {/* Reviews table */}
      {!loading && reviews.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Guest
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Room
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Rating
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Comment
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Reply
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {reviews.map((review) => (
                  <tr
                    key={review.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {review.guest_name || "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {review.room_number || "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="text-base text-yellow-500">
                        {"★".repeat(review.rating)}
                      </span>
                      <span className="text-base text-slate-300">
                        {"★".repeat(5 - review.rating)}
                      </span>
                    </td>

                    <td className="max-w-md px-4 py-3 text-slate-700">
                      <div className="max-w-md truncate">
                        {review.comment || "-"}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {review.staff_reply ? (
                        <span className="inline-flex rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-600">
                          Replied
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
                          No Reply
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {new Date(
                        review.created_at
                      ).toLocaleDateString()}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button type="button"
                          onClick={() => openReplyModal(review)}
                          className="rounded-md bg-blue-50 px-3 py-1.5 text-xs text-blue-600 hover:bg-blue-100"
                        >
                          {review.staff_reply
                            ? "Edit Reply"
                            : "Reply"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openTaskModal(review)}
                          className="rounded-md bg-amber-50 px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-100"
                        >
                          Create Task
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reply Modal */}
      {showReplyModal && selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl bg-white p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">
                Reply to Review
              </h2>

              <button
                type="button"
                onClick={closeModals}
                aria-label="Close"
                className="text-xl text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>

            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="mb-1 text-xs text-slate-500">
                Guest Review
              </p>

              <p className="text-sm text-slate-700">
                {selectedReview.comment || "No comment provided."}
              </p>
            </div>

            <label className="mb-1 block text-sm font-medium text-slate-700">
              Staff Reply
            </label>

            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={5}
              placeholder="Write a professional response to the guest..."
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModals}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleReply}
                disabled={saving}
                className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Send Reply"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showTaskModal && selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-2xl rounded-xl bg-white p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-800">
                Create Task
              </h2>

              <button
                type="button"
                onClick={closeModals}
                aria-label="Close"
                className="text-xl text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>{/* Review Reference */}
            <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="mb-2 text-xs font-medium text-slate-500">
                Related Review
              </p>

              <div className="space-y-1 text-sm text-slate-700">
                <p>
                  <span className="font-medium">Guest:</span>{" "}
                  {selectedReview.guest_name || "-"}
                </p>

                <p>
                  <span className="font-medium">Room:</span>{" "}
                  {selectedReview.room_number || "-"}
                </p>

                <p>
                  <span className="font-medium">Rating:</span>{" "}
                  <span className="text-yellow-500">
                    {"★".repeat(selectedReview.rating)}
                  </span>
                  <span className="text-slate-300">
                    {"★".repeat(5 - selectedReview.rating)}
                  </span>
                </p>

                <p>
                  <span className="font-medium">Comment:</span>{" "}
                  {selectedReview.comment || "No comment provided."}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Title */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Task Title
                </label>

                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Enter task title"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>

                <textarea
                  value={taskDescription}
                  onChange={(e) =>
                    setTaskDescription(e.target.value)
                  }
                  rows={3}
                  className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Describe what needs to be done"
                />
              </div>

              {/* Asset */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Related Asset
                </label>

                <select
                  value={selectedAsset}
                  onChange={(e) =>
                    setSelectedAsset(e.target.value)
                  }
                  disabled={!selectedReview.room || loadingAssets}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  <option value="">
                    {loadingAssets
                      ? "Loading assets..."
                      : "No asset selected"}
                  </option>

                  {roomAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {getAssetLabel(asset)}
                      {asset.room_number
                        ?  `— Room ${asset.room_number}`
                        : ""}
                    </option>
                  ))}
                </select>

                {!selectedReview.room && (
                  <p className="mt-1 text-xs text-amber-700">
                    This review is not linked to a room, so an
                    asset cannot be selected.
                  </p>
                )}

                {selectedReview.room &&
                  !loadingAssets &&
                  roomAssets.length === 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      No eligible assets were found for this room.
                    </p>
                  )}
              </div>{/* Maintenance Skill */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Maintenance Skill
                </label>

                <select
                  value={selectedSkill}
                  onChange={(e) =>
                    handleSkillChange(e.target.value)
                  }
                  disabled={loadingSkills}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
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
                  <p className="mt-1 text-xs text-slate-500">
                    Only active Maintenance employees assigned to
                    this skill will be available.
                  </p>
                )}
              </div>

              {/* Assigned To */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Assign To
                </label>

                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  disabled={loadingUsers || users.length === 0}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  <option value="">
                    {loadingUsers
                      ? "Loading employees..."
                      : "Select employee"}
                  </option>

                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {getUserName(user)} —{" "}
                      {getRoleLabel(user.role)}
                    </option>
                  ))}
                </select>

                {!loadingUsers && users.length === 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedSkill
                      ? "No active Maintenance employees have this skill."
                      : "No eligible active employees were found."}
                  </p>
                )}
              </div>

              {/* Priority */}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Priority
                </label>

                <select
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModals}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleCreateTask}
                disabled={saving || loadingUsers || !assignedTo}className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}