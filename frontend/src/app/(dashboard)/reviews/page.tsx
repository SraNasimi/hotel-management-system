"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";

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

export default function ReviewsPage() {
  const router = useRouter();

  const [accessChecked, setAccessChecked] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      const decoded = jwtDecode<{ role?: string }>(token);

      if (
        decoded.role !== "MANAGER" &&
        decoded.role !== "RECEPTION"
      ) {
        router.replace("/dashboard");
        return;
      }

      setAccessChecked(true);
    } catch {
      router.replace("/login");
    }
  }, [router]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedReview, setSelectedReview] =
    useState<Review | null>(null);

  const [showReplyModal, setShowReplyModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);

  const [replyText, setReplyText] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [taskPriority, setTaskPriority] = useState("MEDIUM");

  const [saving, setSaving] = useState(false);

  const loadReviews = async () => {
    try {
      setError("");

      const data = await apiFetch("/reviews/");

      const sortedReviews = [...data].sort(
        (a: Review, b: Review) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      );

      setReviews(sortedReviews);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load reviews."
      );
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const data = await apiFetch("/users/");

      setUsers(
        data.filter(
            (user: User) =>
                user.is_active &&
                ["HOUSEKEEPING", "MAINTENANCE", "INVENTORY"].includes(
                user.role
                )
            )
      );
    } catch (err) {
      console.error("Failed to load users:", err);
    }
  };

  useEffect(() => {
    loadReviews();
    loadUsers();
  }, []);

  const closeModals = () => {
    setShowReplyModal(false);
    setShowTaskModal(false);

    setSelectedReview(null);

    setReplyText("");

    setTaskTitle("");
    setTaskDescription("");
    setAssignedTo("");
    setTaskPriority("MEDIUM");

    setSaving(false);
  };

  const openReplyModal = (review: Review) => {
    setSelectedReview(review);
    setReplyText(review.staff_reply || "");
    setShowReplyModal(true);
  };

  const openTaskModal = (review: Review) => {
    setSelectedReview(review);

    setTaskTitle(
      `Follow up on review for Room ${review.room_number || "-"}`
    );

    setTaskDescription("");

    setAssignedTo("");
    setTaskPriority("MEDIUM");

    setShowTaskModal(true);
  };

  const handleReply = async () => {
    if (!selectedReview) return;

    if (!replyText.trim()) {
      setError("Reply cannot be empty.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await apiFetch(`/reviews/${selectedReview.id}/reply/`,
        {
          method: "POST",
          body: JSON.stringify({
            staff_reply: replyText.trim(),
          }),
        }
      );

      closeModals();
      await loadReviews();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send reply."
      );
    } finally {
      setSaving(false);
    }
  };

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

    try {
      setSaving(true);
      setError("");await apiFetch(`/reviews/${selectedReview.id}/create_task/`,
        {
          method: "POST",
          body: JSON.stringify({
            title: taskTitle.trim(),
            description: taskDescription.trim(),
            assigned_to: Number(assignedTo),
            priority: taskPriority,
          }),
        }
      );

      closeModals();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create task."
      );
    } finally {
      setSaving(false);
    }
  };

  const getUserName = (user: User) => {
    const fullName =
      `${user.first_name} ${user.last_name}`.trim();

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

      case "RECEPTION":
        return "Reception";

      default:
        return role;
    }
  };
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

        <p className="text-sm text-slate-500 mt-1">
          View guest feedback, respond to reviews, and create tasks when action is required.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 rounded-lg px-4 py-3 text-sm mb-4">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <p className="text-sm text-slate-500">
          Loading reviews...
        </p>
      )}

      {/* Empty */}
      {!loading && !error && reviews.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-slate-500 text-sm">
            No reviews found.
          </p>
        </div>
      )}

      {/* Reviews */}
      {!loading && reviews.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Guest
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Room
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Rating
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Comment
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Reply
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
                    Date
                  </th>

                  <th className="text-left px-4 py-3 font-medium text-slate-600">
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
                    {/* Guest */}
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {review.guest_name || "-"}
                    </td>

                    {/* Room */}
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {review.room_number || "-"}
                    </td>{/* Rating */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-yellow-500 text-base">
                        {"★".repeat(review.rating)}
                      </span>

                      <span className="text-slate-300 text-base">
                        {"★".repeat(5 - review.rating)}
                      </span>
                    </td>

                    {/* Comment */}
                    <td className="px-4 py-3 text-slate-700 max-w-md">
                      <div className="truncate max-w-md">
                        {review.comment || "-"}
                      </div>
                    </td>

                    {/* Reply */}
                    <td className="px-4 py-3">
                      {review.staff_reply ? (
                        <span className="inline-flex px-2 py-1 rounded-full bg-green-50 text-green-600 text-xs font-medium">
                          Replied
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-medium">
                          No Reply
                        </span>
                      )}
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(
                        review.created_at
                      ).toLocaleDateString()}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openReplyModal(review)
                          }
                          className="px-3 py-1.5 rounded-md bg-blue-50 text-blue-600 text-xs hover:bg-blue-100"
                        >
                          {review.staff_reply
                            ? "Edit Reply"
                            : "Reply"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            openTaskModal(review)
                          }
                          className="px-3 py-1.5 rounded-md bg-amber-50 text-amber-700 text-xs hover:bg-amber-100"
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
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-slate-800">
                Reply to Review
              </h2>

              <button
                type="button"
                onClick={closeModals}
                className="text-slate-400 hover:text-slate-600 text-xl"
              >
                ×
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
              <p className="text-xs text-slate-500 mb-1">
                Guest Review
              </p>

              <p className="text-sm text-slate-700">
                {selectedReview.comment || "No comment provided."}
              </p>
            </div>

            <label className="block text-sm font-medium text-slate-700 mb-1">
              Staff Reply
            </label><textarea
              value={replyText}
              onChange={(e) =>
                setReplyText(e.target.value)
              }
              rows={5}
              placeholder="Write a professional response to the guest..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm resize-none"
            />

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeModals}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleReply}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm hover:bg-slate-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Send Reply"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showTaskModal && selectedReview && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-slate-800">
                Create Task
              </h2>

              <button
                type="button"
                onClick={closeModals}
                className="text-slate-400 hover:text-slate-600 text-xl"
              >
                ×
              </button>
            </div>

            {/* Review Reference */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
              <p className="text-xs text-slate-500 mb-1">
                Related Review
              </p>

              <div className="text-sm text-slate-700 space-y-1">
  <p>
    <span className="font-medium">
      Guest:
    </span>{" "}
    {selectedReview.guest_name}
  </p>

  <p>
    <span className="font-medium">
      Room:
    </span>{" "}
    {selectedReview.room_number || "-"}
  </p>

  <p>
    <span className="font-medium">
      Rating:
    </span>{" "}
    <span className="text-yellow-500">
      {"★".repeat(selectedReview.rating)}
    </span>
    <span className="text-slate-300">
      {"★".repeat(5 - selectedReview.rating)}
    </span>
  </p>

  <p>
    <span className="font-medium">
      Comment:
    </span>{" "}
    {selectedReview.comment || "No comment provided."}
  </p>
</div>
            </div>

            <div className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Task Title
                </label>

                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) =>
                    setTaskTitle(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  placeholder="Enter task title"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description
                </label>

                <textarea
                  value={taskDescription}
                  onChange={(e) =>
                    setTaskDescription(e.target.value)
                  }
                  rows={4}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm resize-none"
                  placeholder="Describe what needs to be done"
                />
              </div>

              {/* Assigned To */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Assign To
                </label><select
                  value={assignedTo}
                  onChange={(e) =>
                    setAssignedTo(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">
                    Select employee
                  </option>

                  {users.map((user) => (
                    <option
                      key={user.id}
                      value={user.id}
                    >
                      {getUserName(user)} —{" "}
                      {getRoleLabel(user.role)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Priority
                </label>

                <select
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value)
                  }
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="LOW">
                    Low
                  </option>

                  <option value="MEDIUM">
                    Medium
                  </option>

                  <option value="HIGH">
                    High
                  </option>

                  <option value="URGENT">
                    Urgent
                  </option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeModals}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleCreateTask}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm hover:bg-slate-700 disabled:opacity-50"
              >
                {saving
                  ? "Creating..."
                  : "Create Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}