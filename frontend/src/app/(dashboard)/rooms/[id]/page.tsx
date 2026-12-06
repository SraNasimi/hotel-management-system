"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { jwtDecode } from "jwt-decode";
import { apiFetch } from "@/lib/api";
import RoomAvailabilityCalendar from "@/components/RoomAvailabilityCalendar";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatDate, toISODate } from "@/i18n/date";
import { formatNumber } from "@/i18n/numbers";

interface Review {
  id: number;
  guest_name: string;
  rating: number;
  comment: string;
  staff_reply: string;
  replied_at: string | null;
  created_at: string;
  resolved_issues: string[];
}

interface Room {
  id: number;
  number: string;
  floor: number;
  room_type: string;
  capacity: number;
  price_per_night: string;
  description: string;
  status: string;
  is_active: boolean;
  reviews: Review[];
}

interface RoomAsset {
  id: number;
  code: string;
  name: string;
  asset_type: string;
  room: number | null;
  room_number: string | null;
  location: string;
  status: string;
  is_room_critical: boolean;
}

interface MaintenancePeriod {
  id: number;
  room: number;
  room_number: string;
  maintenance_type: "PLANNED" | "UNPLANNED";
  maintenance_type_display: string;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  status_display: string;
  start_date: string;
  expected_end_date: string;
  actual_start_date: string | null;
  actual_end_date: string | null;
  reason: string;
  created_by: number;
  created_by_name: string;
  created_at: string;
  cancelled_at: string | null;
}

interface MaintenanceConflict {
  reservation_id: number;
  guest: string;
  check_in: string;
  check_out: string;
  status: string;
}

interface MaintenanceForm {
  maintenance_type: "PLANNED" | "UNPLANNED";
  start_date: string;
  expected_end_date: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  skill: string;
  assigned_to: string;
}

const translations = {
  fa: {
    loading: "در حال بارگذاری جزئیات اتاق...",
    roomNotFound: "اتاق پیدا نشد.",
    active: "فعال",
    inactive: "غیرفعال",
    startMaintenance: "شروع تعمیرات",
    processing: "در حال پردازش...",
    deactivateRoom: "غیرفعال‌سازی اتاق",
    activateRoom: "فعال‌سازی اتاق",
    maintenanceSuccess: "عملیات تعمیرات با موفقیت انجام شد.",
    conflictingReservations: "رزروهای دارای تداخل",
    conflictDescription:
      "رزروهای زیر با دوره تعمیرات تداخل دارند. این رزروها به‌صورت خودکار لغو یا تغییر داده نشده‌اند.",
    reservation: "رزرو",
    guest: "مهمان",
    checkIn: "تاریخ ورود",
    checkOut: "تاریخ خروج",
    status: "وضعیت",
    roomType: "نوع اتاق",
    floor: "طبقه",
    capacity: "ظرفیت",
    pricePerNight: "قیمت هر شب",
    description: "توضیحات",
    noDescription: "توضیحاتی ثبت نشده است.",
    maintenanceHistory: "تاریخچه تعمیرات",
    maintenanceHistoryDescription:
      "تمام دوره‌های تعمیرات برنامه‌ریزی‌شده، در حال انجام، تکمیل‌شده و لغوشده.",
    records: "مورد",
    noMaintenanceHistory: "تاریخچه تعمیراتی برای این اتاق ثبت نشده است.",
    planned: "برنامه‌ریزی‌شده",
    unplanned: "اضطراری / برنامه‌ریزی‌نشده",
    inProgress: "در حال انجام",
    completed: "تکمیل‌شده",
    cancelled: "لغوشده",
    record: "رکورد",
    startDate: "تاریخ شروع",
    expectedEndDate: "تاریخ پایان مورد انتظار",
    actualStartDate: "تاریخ شروع واقعی",
    actualEndDate: "تاریخ پایان واقعی",
    notStarted: "شروع نشده",
    notCompleted: "تکمیل نشده",
    createdBy: "ثبت‌کننده",
    createdAt: "تاریخ ثبت",
    cancelledAt: "تاریخ لغو",
    extendMaintenance: "تمدید تعمیرات",
    finishMaintenance: "اتمام تعمیرات",
    cancelPlannedMaintenance: "لغو تعمیرات برنامه‌ریزی‌شده",
    guestQr: "کد QR مهمان",
    inactiveQr: "این اتاق غیرفعال است و کد QR آن در دسترس نیست.",
    printDialogClosed: "پنجره چاپ بسته شد.",
    printQr: "چاپ کد QR",
    loadingQr: "در حال بارگذاری کد QR...",
    reviews: "نظرات مهمان‌ها",
    noReviews: "هنوز نظری برای این اتاق ثبت نشده است.",
    resolvedIssues: "موارد برطرف‌شده",
    staffReply: "پاسخ کارکنان",
    editReply: "ویرایش پاسخ",
    reply: "پاسخ دادن",
    replyTextLabel: "متن پاسخ",
    requiredFieldsNote: "فیلدهای ستاره‌دار الزامی هستند.",
    writeReply: "پاسخ خود را برای این نظر بنویسید...",
    cancel: "انصراف",
    saving: "در حال ذخیره...",
    saveReply: "ذخیره پاسخ",
    startRoomMaintenance: "شروع تعمیرات اتاق",
    createTicket: "ثبت درخواست تعمیرات برای اتاق",
    maintenanceType: "نوع تعمیرات",
    plannedMaintenance: "تعمیرات برنامه‌ریزی‌شده",
    emergencyMaintenance: "تعمیرات اضطراری / برنامه‌ریزی‌نشده",
    emergencyStartsToday: "تعمیرات اضطراری از امروز آغاز می‌شود.",
    emergencyDateInfo:
      "به دلیل اضطراری بودن این تعمیرات، تاریخ شروع به‌صورت خودکار امروز تنظیم شده است.",
    ticketTitle: "عنوان درخواست",
    enterTitle: "عنوان تعمیرات را وارد کنید...",
    priority: "اولویت",
    low: "کم",
    medium: "متوسط",
    high: "زیاد",
    urgent: "فوری",
    describeWork: "شرح تعمیرات را وارد کنید...",
    registerMaintenance: "ثبت تعمیرات",
    finishMaintenanceQuestion: "تعمیرات به پایان برسد؟",
    cancelMaintenanceQuestion: "تعمیرات برنامه‌ریزی‌شده لغو شود؟",
    finishConfirmation:
      "آیا مطمئن هستید که می‌خواهید تعمیرات اتاق را به پایان برسانید؟ اتاق دوباره فعال می‌شود و کد QR جدیدی تولید خواهد شد.",
    cancelConfirmation:
      "آیا مطمئن هستید که می‌خواهید تعمیرات برنامه‌ریزی‌شده این اتاق را لغو کنید؟",
    back: "بازگشت",
    confirmCancellation: "تأیید لغو",
    newExpectedEndDate: "تاریخ جدید پایان مورد انتظار",
    enterNewDate: "تاریخ جدید مورد انتظار برای اتمام تعمیرات را انتخاب کنید.",
    extend: "تمدید",
    deactivateQuestion: "اتاق غیرفعال شود؟",
    deactivateConfirmation:
      "آیا مطمئن هستید که می‌خواهید این اتاق را غیرفعال کنید؟ کد QR فعلی آن نامعتبر خواهد شد.",
    preservedRecords:
      "رزروهای موجود، درخواست‌های مهمان‌ها و سوابق تاریخی حفظ خواهند شد.",
    deactivating: "در حال غیرفعال‌سازی...",
    room: "اتاق",
    printPopup: "برای چاپ کد QR، اجازه باز شدن پنجره‌های جدید را بدهید.",
    qrNotFound: "کد QR پیدا نشد.",
    qrGenerationError: "تولید کد QR اتاق ناموفق بود.",
    qrLoadError: "اتاق فعال شد، اما کد QR بارگذاری نشد.",
    roomLoadError: "بارگذاری جزئیات اتاق ناموفق بود.",
    maintenanceHistoryError: "بارگذاری تاریخچه تعمیرات ناموفق بود.",
    roomEquipment: "تجهیزات اتاق",
    roomEquipmentDescription:
      "فهرست تجهیزات ثبت‌شده برای این اتاق و وضعیت فعلی آن‌ها.",
    noRoomEquipment: "تاکنون تجهیزی برای این اتاق ثبت نشده است.",
    equipmentCount: "تعداد تجهیزات",
    equipmentNeedsRepair: "نیازمند تعمیر",
    equipmentCode: "کد تجهیز",
    equipmentType: "نوع تجهیز",
    equipmentLocation: "محل قرارگیری",
    equipmentStatus: "وضعیت تجهیز",
    roomCritical: "مؤثر بر وضعیت اتاق",
    notRoomCritical: "غیرمؤثر بر وضعیت اتاق",
    equipmentLoadError: "بارگذاری تجهیزات اتاق ناموفق بود.",
    assetActive: "فعال",
    assetUnderMaintenance: "در حال تعمیر",
    assetRetired: "از رده خارج‌شده",
    replyError: "ذخیره پاسخ ناموفق بود.",
    maintenanceError: "ثبت تعمیرات ناموفق بود.",
    extendError: "تمدید تعمیرات ناموفق بود.",
    finishError: "اتمام تعمیرات ناموفق بود.",
    cancelError: "لغو تعمیرات ناموفق بود.",
    activationError: "به‌روزرسانی وضعیت اتاق ناموفق بود.",
  },
  en: {
    loading: "Loading room details...",
    roomNotFound: "Room not found.",
    active: "Active",
    inactive: "Inactive",
    startMaintenance: "Start Maintenance",
    processing: "Processing...",
    deactivateRoom: "Deactivate Room",
    activateRoom: "Activate Room",
    maintenanceSuccess: "Maintenance operation completed successfully.",
    conflictingReservations: "Conflicting Reservations",
    conflictDescription:
      "The following reservations overlap with this maintenance period. They have not been cancelled or changed automatically.",
    reservation: "Reservation",
    guest: "Guest",
    checkIn: "Check-in",
    checkOut: "Check-out",
    status: "Status",
    roomType: "Room Type",
    floor: "Floor",
    capacity: "Capacity",
    pricePerNight: "Price per Night",
    description: "Description",
    noDescription: "No description available.",
    maintenanceHistory: "Maintenance History",
    maintenanceHistoryDescription:
      "All planned, ongoing, completed and cancelled maintenance periods.",
    records: "Records",
    noMaintenanceHistory: "No maintenance history available for this room.",
    planned: "Planned",
    unplanned: "Emergency / Unplanned",
    inProgress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    record: "Record",
    startDate: "Start Date",
    expectedEndDate: "Expected End Date",
    actualStartDate: "Actual Start Date",
    actualEndDate: "Actual End Date",
    notStarted: "Not started",
    notCompleted: "Not completed",
    createdBy: "Created By",
    createdAt: "Created At",
    cancelledAt: "Cancelled At",
    extendMaintenance: "Extend Maintenance",
    finishMaintenance: "Finish Maintenance",
    cancelPlannedMaintenance: "Cancel Planned Maintenance",
    guestQr: "Guest QR Code",
    inactiveQr: "This room is inactive. Its QR code is unavailable.",
    printDialogClosed: "Print dialog closed.",
    printQr: "Print QR Code",
    loadingQr: "Loading QR code...",
    reviews: "Guest Reviews",
    noReviews: "No reviews available for this room.",
    resolvedIssues: "Resolved Issues",
    staffReply: "Staff Reply",
    editReply: "Edit Reply",
    reply: "Reply",
    replyTextLabel: "Reply Text",
    requiredFieldsNote: "Fields marked with * are required.",
    writeReply: "Write your reply to this review...",
    cancel: "Cancel",
    saving: "Saving...",
    saveReply: "Save Reply",
    startRoomMaintenance: "Start Room Maintenance",
    createTicket: "Create a maintenance ticket for Room",
    maintenanceType: "Maintenance Type",
    plannedMaintenance: "Planned Maintenance",
    emergencyMaintenance: "Emergency / Unplanned Maintenance",
    emergencyStartsToday: "Emergency maintenance starts today.",
    emergencyDateInfo:
      "Because this maintenance is urgent, its start date is automatically set to today.",
    ticketTitle: "Ticket Title",
    enterTitle: "Enter maintenance title...",
    priority: "Priority",
    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",
    describeWork: "Describe the maintenance work...",
    registerMaintenance: "Register Maintenance",
    finishMaintenanceQuestion: "Finish Maintenance?",
    cancelMaintenanceQuestion: "Cancel Planned Maintenance?",
    finishConfirmation:
      "Are you sure you want to finish maintenance for this room? The room will become active again and a new QR code will be generated.",
    cancelConfirmation:
      "Are you sure you want to cancel the planned maintenance for this room?",
    back: "Back",
    confirmCancellation: "Confirm Cancellation",
    newExpectedEndDate: "New Expected End Date",
    enterNewDate: "Enter the new expected completion date.",
    extend: "Extend",
    deactivateQuestion: "Deactivate Room?",
    deactivateConfirmation:
      "Are you sure you want to deactivate this room? Its current QR code will become invalid.",
    preservedRecords:
      "Existing reservations, guest requests, and historical records will be preserved.",
    deactivating: "Deactivating...",
    room: "Room",
    printPopup: "Please allow pop-ups to print the QR code.",
    qrNotFound: "QR code could not be found.",
    qrGenerationError: "Failed to generate room QR code.",
    qrLoadError: "Room activated, but QR code could not be loaded.",
    roomLoadError: "Failed to load room details.",
    maintenanceHistoryError: "Failed to load maintenance history.",
    roomEquipment: "Room Equipment",
    roomEquipmentDescription:
      "Equipment registered for this room and its current status.",
    noRoomEquipment: "No equipment has been registered for this room yet.",
    equipmentCount: "Equipment",
    equipmentNeedsRepair: "Needs repair",
    equipmentCode: "Asset Code",
    equipmentType: "Asset Type",
    equipmentLocation: "Location",
    equipmentStatus: "Asset Status",
    roomCritical: "Affects room availability",
    notRoomCritical: "Does not affect room availability",
    equipmentLoadError: "Failed to load room equipment.",
    assetActive: "Active",
    assetUnderMaintenance: "Under Maintenance",
    assetRetired: "Retired",
    replyError: "Failed to save review reply.",
    maintenanceError: "Failed to register maintenance.",
    extendError: "Failed to extend maintenance.",
    finishError: "Failed to finish maintenance.",
    cancelError: "Failed to cancel maintenance.",
    activationError: "Failed to update room activation status.",
  },
};

type TranslationKey = keyof typeof translations.en;

function formatDateTime(value: string, language: "fa" | "en") {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(language === "fa" ? "fa-IR" : "en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getStatusLabel(status: string, language: "fa" | "en") {
  const labels: Record<string, { fa: string; en: string }> = {
    AVAILABLE: { fa: "آماده", en: "Available" },
    OCCUPIED: { fa: "اشغال‌شده", en: "Occupied" },
    CLEANING: { fa: "در حال نظافت", en: "Cleaning" },
    MAINTENANCE: { fa: "در حال تعمیر", en: "Maintenance" },
    INACTIVE: { fa: "غیرفعال", en: "Inactive" },
    PLANNED: { fa: "برنامه‌ریزی‌شده", en: "Planned" },
    IN_PROGRESS: { fa: "در حال انجام", en: "In Progress" },
    COMPLETED: { fa: "تکمیل‌شده", en: "Completed" },
    CANCELLED: { fa: "لغوشده", en: "Cancelled" },
    PENDING: { fa: "در انتظار", en: "Pending" },
    CONFIRMED: { fa: "تأییدشده", en: "Confirmed" },
    CHECKED_IN: { fa: "پذیرش‌شده", en: "Checked In" },
    CHECKED_OUT: { fa: "تسویه‌شده", en: "Checked Out" },
    REJECTED: { fa: "ردشده", en: "Rejected" },
  };

  return labels[status]?.[language] ?? status;
}

function getPriorityLabel(priority: string, language: "fa" | "en") {
  const labels: Record<string, { fa: string; en: string }> = {
    LOW: { fa: "کم", en: "Low" },
    MEDIUM: { fa: "متوسط", en: "Medium" },
    HIGH: { fa: "زیاد", en: "High" },
    URGENT: { fa: "فوری", en: "Urgent" },
  };

  return labels[priority]?.[language] ?? priority;
}

function getRoomTypeLabel(roomType: string, language: "fa" | "en") {
  const labels: Record<string, { fa: string; en: string }> = {
    SINGLE: { fa: "یک‌نفره", en: "Single" },
    DOUBLE: { fa: "دو‌نفره", en: "Double" },
    TWIN: { fa: "دو تخت یک‌نفره", en: "Twin" },
    TRIPLE: { fa: "سه‌نفره", en: "Triple" },
    SUITE: { fa: "سوئیت", en: "Suite" },
    FAMILY: { fa: "خانوادگی", en: "Family" },
  };

  return labels[roomType]?.[language] ?? roomType;
}

function getAssetStatusLabel(status: string, language: "fa" | "en") {
  const labels: Record<string, { fa: string; en: string }> = {
    ACTIVE: { fa: "فعال", en: "Active" },
    UNDER_MAINTENANCE: { fa: "در حال تعمیر", en: "Under Maintenance" },
    RETIRED: { fa: "از رده خارج‌شده", en: "Retired" },
  };

  return labels[status]?.[language] ?? status;
}

export default function RoomDetailsPage() {
  const params = useParams();
  const roomId = params.id;

  const { language, direction } = useLanguage();
  const isPersian = language === "fa";
  const t = (key: TranslationKey) => translations[language][key];

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [qrError, setQrError] = useState("");
  const [qrPrintMessage, setQrPrintMessage] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);

  const [maintenanceHistory, setMaintenanceHistory] = useState<
    MaintenancePeriod[]
  >([]);
  const [roomAssets, setRoomAssets] = useState<RoomAsset[]>([]);
  const [roomAssetsLoading, setRoomAssetsLoading] = useState(false);
  const [roomAssetsError, setRoomAssetsError] = useState("");
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [maintenanceLoading, setMaintenanceLoading] = useState(false);
  const [maintenanceError, setMaintenanceError] = useState("");
  const [maintenanceSuccess, setMaintenanceSuccess] = useState("");
  const [maintenanceConflicts, setMaintenanceConflicts] = useState<
    MaintenanceConflict[]
  >([]);

  const [showExtendMaintenanceModal, setShowExtendMaintenanceModal] =
    useState(false);
  const [newExpectedEndDate, setNewExpectedEndDate] = useState("");
  const [maintenanceActionLoading, setMaintenanceActionLoading] =
    useState(false);
  const [maintenanceActionError, setMaintenanceActionError] = useState("");
  const [maintenanceActionSuccess, setMaintenanceActionSuccess] = useState("");
  const [maintenanceConfirmation, setMaintenanceConfirmation] = useState<
    "FINISH" | "CANCEL" | null
  >(null);

  const [maintenanceForm, setMaintenanceForm] = useState<MaintenanceForm>({
    maintenance_type: "PLANNED",
    start_date: "",
    expected_end_date: "",
    title: "",
    description: "",
    priority: "MEDIUM",
    skill: "",
    assigned_to: "",
  });

  useEffect(() => {
    function handlePrintMessage(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.data !== "qr-print-dialog-closed"
      ) {
        return;
      }

      setQrPrintMessage(t("printDialogClosed"));
    }

    window.addEventListener("message", handlePrintMessage);
    return () => window.removeEventListener("message", handlePrintMessage);
  }, [language]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    try {
      const decoded = jwtDecode<{ role?: string }>(token);
      setCurrentUserRole(decoded.role ?? "");
    } catch {
      setCurrentUserRole("");
    }
  }, []);

  useEffect(() => {
    const canViewEquipment = ["MANAGER", "RECEPTION", "MAINTENANCE"].includes(
      currentUserRole,
    );

    if (!roomId || !canViewEquipment) {
      setRoomAssets([]);
      setRoomAssetsError("");
      setRoomAssetsLoading(false);
      return;
    }

    let cancelled = false;

    async function loadRoomAssets() {
      setRoomAssetsLoading(true);
      setRoomAssetsError("");

      try {
        const response = await apiFetch(`/assets/?room=${roomId}`);
        const assets: RoomAsset[] = Array.isArray(response)
          ? response
          : Array.isArray(response?.results)
            ? response.results
            : [];

        if (!cancelled) setRoomAssets(assets);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load room equipment:", error);
          setRoomAssetsError(t("equipmentLoadError"));
        }
      } finally {
        if (!cancelled) setRoomAssetsLoading(false);
      }
    }

    void loadRoomAssets();

    return () => {
      cancelled = true;
    };
  }, [roomId, currentUserRole, language]);

  useEffect(() => {
    if (!roomId || currentUserRole !== "MANAGER") {
      setMaintenanceHistory([]);
      return;
    }

    let cancelled = false;

    async function loadMaintenanceHistory() {
      try {
        const data = await apiFetch(`/rooms/${roomId}/maintenance-history/`);

        if (!cancelled) setMaintenanceHistory(data);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load maintenance history:", error);
          setMaintenanceError(t("maintenanceHistoryError"));
        }
      }
    }

    void loadMaintenanceHistory();

    return () => {
      cancelled = true;
    };
  }, [roomId, currentUserRole, language]);

  useEffect(() => {
    if (!roomId) return;

    let cancelled = false;

    async function loadRoom() {
      setLoading(true);
      setError("");
      setQrError("");
      setPageUrl("");

      try {
        const [roomData, reviewsData] = await Promise.all([
          apiFetch(`/rooms/${roomId}/`),
          apiFetch(`/reviews/?room=${roomId}`),
        ]);

        if (cancelled) return;

        const loadedRoom: Room = {
          ...roomData,
          reviews: reviewsData,
        };

        setRoom(loadedRoom);

        if (loadedRoom.is_active) {
          try {
            const qrData = await apiFetch(`/rooms/${roomId}/qr-token/`);
            if (cancelled) return;

            const guestUrl = new URL(
              `/guest/room/${roomId}`,
              window.location.origin,
            );

            guestUrl.searchParams.set("token", qrData.qr_token);
            setPageUrl(guestUrl.toString());
          } catch (qrError) {
            if (!cancelled) {
              console.error("Failed to load room QR token:", qrError);
              setQrError(t("qrGenerationError"));
            }
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load room details:", error);
          setError(t("roomLoadError"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRoom();

    return () => {
      cancelled = true;
    };
  }, [roomId, language]);

  async function handleSaveReply() {
    if (selectedReviewId === null || replyLoading) return;

    const trimmedReply = replyText.trim();
    if (!trimmedReply) return;

    setReplyLoading(true);

    try {
      await apiFetch(`/reviews/${selectedReviewId}/reply/`, {
        method: "POST",
        body: JSON.stringify({ staff_reply: trimmedReply }),
      });

      const reviewsData = await apiFetch(`/reviews/?room=${roomId}`);

      setRoom((previousRoom) =>
        previousRoom ? { ...previousRoom, reviews: reviewsData } : previousRoom,
      );

      setSelectedReviewId(null);
      setReplyText("");
    } catch (error) {
      console.error("Failed to save review reply:", error);
      alert(error instanceof Error ? error.message : t("replyError"));
    } finally {
      setReplyLoading(false);
    }
  }

  async function handleStartMaintenance() {
    if (!room || maintenanceLoading) return;

    setMaintenanceLoading(true);
    setMaintenanceError("");
    setMaintenanceSuccess("");
    setMaintenanceConflicts([]);

    try {
      const response = await apiFetch(`/rooms/${room.id}/start-maintenance/`, {
        method: "POST",
        body: JSON.stringify({
          ...maintenanceForm,
          start_date:
            maintenanceForm.maintenance_type === "UNPLANNED"
              ? undefined
              : maintenanceForm.start_date,
          skill: maintenanceForm.skill || null,
          assigned_to: maintenanceForm.assigned_to || null,
          reason: maintenanceForm.description,
        }),
      });

      setMaintenanceConflicts(response.conflicting_reservations ?? []);

      setRoom((previousRoom) =>
        previousRoom
          ? { ...response.room, reviews: previousRoom.reviews }
          : previousRoom,
      );

      if (!response.room.is_active) {
        setPageUrl("");
        setQrError("");
      }

      const history = await apiFetch(`/rooms/${room.id}/maintenance-history/`);
      setMaintenanceHistory(history);

      setMaintenanceSuccess(
        maintenanceForm.maintenance_type === "PLANNED"
          ? isPersian
            ? "تعمیرات برنامه‌ریزی‌شده با موفقیت ثبت شد."
            : "Planned maintenance registered successfully."
          : isPersian
            ? "تعمیرات با موفقیت آغاز شد."
            : "Maintenance started successfully.",
      );

      setShowMaintenanceModal(false);

      setMaintenanceForm({
        maintenance_type: "PLANNED",
        start_date: "",
        expected_end_date: "",
        title: "",
        description: "",
        priority: "MEDIUM",
        skill: "",
        assigned_to: "",
      });
    } catch (error) {
      console.error("Failed to start room maintenance:", error);
      setMaintenanceError(
        error instanceof Error ? error.message : t("maintenanceError"),
      );
    } finally {
      setMaintenanceLoading(false);
    }
  }

  async function handleExtendMaintenance() {
    if (!room || !newExpectedEndDate || maintenanceActionLoading) return;

    setMaintenanceActionLoading(true);
    setMaintenanceActionError("");
    setMaintenanceActionSuccess("");
    setMaintenanceConflicts([]);

    try {
      const response = await apiFetch(`/rooms/${room.id}/extend-maintenance/`, {
        method: "POST",
        body: JSON.stringify({
          expected_end_date: newExpectedEndDate,
        }),
      });

      setRoom((previousRoom) =>
        previousRoom
          ? { ...response.room, reviews: previousRoom.reviews }
          : previousRoom,
      );

      setMaintenanceConflicts(response.conflicting_reservations ?? []);

      const history = await apiFetch(`/rooms/${room.id}/maintenance-history/`);
      setMaintenanceHistory(history);

      setMaintenanceActionSuccess(
        response.detail ||
          (isPersian
            ? "دوره تعمیرات با موفقیت تمدید شد."
            : "Maintenance period extended successfully."),
      );

      setShowExtendMaintenanceModal(false);
      setNewExpectedEndDate("");
    } catch (error) {
      console.error("Failed to extend maintenance:", error);
      setMaintenanceActionError(
        error instanceof Error ? error.message : t("extendError"),
      );
    } finally {
      setMaintenanceActionLoading(false);
    }
  }

  async function handleFinishMaintenance() {
    if (!room || maintenanceActionLoading) return;

    setMaintenanceActionLoading(true);
    setMaintenanceActionError("");
    setMaintenanceActionSuccess("");
    setMaintenanceConflicts([]);

    try {
      const response = await apiFetch(`/rooms/${room.id}/finish-maintenance/`, {
        method: "POST",
      });

      setRoom((previousRoom) =>
        previousRoom
          ? { ...response.room, reviews: previousRoom.reviews }
          : previousRoom,
      );

      const history = await apiFetch(`/rooms/${room.id}/maintenance-history/`);
      setMaintenanceHistory(history);

      setMaintenanceActionSuccess(
        response.detail ||
          (isPersian
            ? "تعمیرات با موفقیت تکمیل شد."
            : "Maintenance completed successfully."),
      );

      const qrResponse = await apiFetch(`/rooms/${room.id}/qr-token/`);

      const guestUrl = new URL(
        `/guest/room/${room.id}`,
        window.location.origin,
      );

      guestUrl.searchParams.set("token", qrResponse.qr_token);

      setPageUrl(guestUrl.toString());
      setQrError("");
      setMaintenanceConfirmation(null);
    } catch (error) {
      console.error("Failed to finish maintenance:", error);
      setMaintenanceActionError(
        error instanceof Error ? error.message : t("finishError"),
      );
    } finally {
      setMaintenanceActionLoading(false);
    }
  }

  async function handleCancelMaintenance() {
    if (!room || maintenanceActionLoading) return;

    setMaintenanceActionLoading(true);
    setMaintenanceActionError("");
    setMaintenanceActionSuccess("");

    try {
      const response = await apiFetch(`/rooms/${room.id}/cancel-maintenance/`, {
        method: "POST",
      });

      setRoom((previousRoom) =>
        previousRoom
          ? { ...response.room, reviews: previousRoom.reviews }
          : previousRoom,
      );

      const history = await apiFetch(`/rooms/${room.id}/maintenance-history/`);
      setMaintenanceHistory(history);

      setMaintenanceActionSuccess(
        response.detail ||
          (isPersian
            ? "تعمیرات برنامه‌ریزی‌شده با موفقیت لغو شد."
            : "Planned maintenance cancelled successfully."),
      );

      setMaintenanceConfirmation(null);
    } catch (error) {
      console.error("Failed to cancel maintenance:", error);
      setMaintenanceActionError(
        error instanceof Error ? error.message : t("cancelError"),
      );
    } finally {
      setMaintenanceActionLoading(false);
    }
  }

  async function updateRoomActivationStatus(): Promise<boolean> {
    if (!room || actionLoading) return false;

    const action = room.is_active ? "deactivate" : "activate";

    setActionLoading(true);
    setActionError("");
    setQrError("");

    try {
      await apiFetch(`/rooms/${room.id}/${action}/`, {
        method: "POST",
      });

      const updatedRoom = await apiFetch(`/rooms/${room.id}/`);

      setRoom((previousRoom) => ({
        ...updatedRoom,
        reviews: previousRoom?.reviews ?? [],
      }));

      setPageUrl("");

      if (updatedRoom.is_active) {
        try {
          const qrData = await apiFetch(`/rooms/${room.id}/qr-token/`);

          const guestUrl = new URL(
            `/guest/room/${room.id}`,
            window.location.origin,
          );

          guestUrl.searchParams.set("token", qrData.qr_token);
          setPageUrl(guestUrl.toString());
        } catch (qrError) {
          console.error("Failed to load new room QR token:", qrError);
          setQrError(t("qrLoadError"));
        }
      }

      return true;
    } catch (error) {
      console.error("Failed to change room activation status:", error);
      setActionError(
        error instanceof Error ? error.message : t("activationError"),
      );
      return false;
    } finally {
      setActionLoading(false);
    }
  }

  function handleRoomActivationChange() {
    if (!room || actionLoading) return;

    if (room.is_active) {
      setActionError("");
      setShowDeactivateModal(true);
      return;
    }

    void updateRoomActivationStatus();
  }

  async function confirmRoomDeactivation() {
    await updateRoomActivationStatus();
    setShowDeactivateModal(false);
  }

  function handlePrintQRCode() {
    if (!room || !pageUrl || !room.is_active) return;

    setQrError("");
    setQrPrintMessage("");

    const printWindow = window.open("", "_blank", "width=600,height=700");

    if (!printWindow) {
      setQrError(t("printPopup"));
      return;
    }

    const qrSvg = document.querySelector(".qr-print-area svg")?.outerHTML;

    if (!qrSvg) {
      printWindow.close();
      setQrError(t("qrNotFound"));
      return;
    }

    const printTitle = isPersian ? "کد QR مهمان" : "Guest QR Code";
    const roomLabel = isPersian ? "اتاق" : "Room";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="${isPersian ? "fa" : "en"}" dir="${direction}">
        <head>
          <meta charset="UTF-8" />
          <title>${roomLabel} ${room.number} - ${printTitle}</title>
          <style>
            @page { size: A4; margin: 20mm; }
            body {
              margin: 0;
              padding: 40px 20px;
              font-family: Arial, sans-serif;
              text-align: center;
            }
            h2 { margin-bottom: 30px; }
            svg { width: 220px; height: 220px; }
            .room-number {
              margin-top: 24px;
              font-size: 20px;
              font-weight: bold;
            }
            .url {
              margin-top: 16px;
              font-size: 11px;
              overflow-wrap: anywhere;
              direction: ltr;
            }
          </style>
        </head>
        <body>
          <h2>${printTitle}</h2>
          ${qrSvg}
          <p class="room-number">${roomLabel} ${room.number}</p>
          <p class="url">${pageUrl}</p>
        </body>
      </html>
    `);

    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
      printWindow.close();
      setQrPrintMessage(t("printDialogClosed"));
    };
  }

  const today = toISODate(new Date());

  if (loading) {
    return (
      <div
        dir={direction}
        className="flex min-h-screen items-center justify-center"
      >
        <p className="text-gray-600">{t("loading")}</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div
        dir={direction}
        className="m-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
      >
        {error || t("roomNotFound")}
      </div>
    );
  }

  return (
    <main dir={direction} className="room-details-page p-6 lg:p-8">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }

          .qr-print-area,
          .qr-print-area * {
            visibility: visible;
          }

          .qr-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            height: auto !important;
            min-height: 0 !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 15mm !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            break-after: avoid !important;
            page-break-after: avoid !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-gray-900">
              {t("room")} {formatNumber(Number(room.number), language)}
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  room.is_active
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {room.is_active ? t("active") : t("inactive")}
              </span>

              <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">
                {getStatusLabel(room.status, language)}
              </span>

              {currentUserRole === "MANAGER" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMaintenanceError("");
                      setMaintenanceSuccess("");
                      setMaintenanceConflicts([]);
                      setMaintenanceForm({
                        maintenance_type: "PLANNED",
                        start_date: "",
                        expected_end_date: "",
                        title: "",
                        description: "",
                        priority: "MEDIUM",
                        skill: "",
                        assigned_to: "",
                      });
                      setShowMaintenanceModal(true);
                    }}
                    disabled={
                      !room.is_active || actionLoading || maintenanceLoading
                    }
                    className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("startMaintenance")}
                  </button>

                  <button
                    type="button"
                    onClick={handleRoomActivationChange}
                    disabled={
                      actionLoading ||
                      room.status === "MAINTENANCE" ||
                      maintenanceHistory.some(
                        (maintenance) => maintenance.status === "IN_PROGRESS",
                      )
                    }
                    className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      room.is_active
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-green-600 hover:bg-green-700"
                    }`}
                  >
                    {actionLoading
                      ? t("processing")
                      : room.is_active
                        ? t("deactivateRoom")
                        : t("activateRoom")}
                  </button>
                </>
              )}
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {actionError}
            </div>
          )}

          {(maintenanceSuccess || maintenanceActionSuccess) && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
            >
              {maintenanceActionSuccess || maintenanceSuccess}
            </div>
          )}

          {maintenanceActionError && !showExtendMaintenanceModal && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {maintenanceActionError}
            </div>
          )}

          {maintenanceConflicts.length > 0 && (
            <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4">
              <h3 className="font-semibold text-orange-900">
                {t("conflictingReservations")}
              </h3>

              <p className="mt-1 text-sm text-orange-800">
                {t("conflictDescription")}
              </p>

              <div className="mt-3 space-y-3">
                {maintenanceConflicts.map((conflict) => (
                  <div
                    key={conflict.reservation_id}
                    className="rounded-lg border border-orange-200 bg-white p-3 text-sm"
                  >
                    <p className="font-semibold text-gray-900">
                      {t("reservation")} #
                      {formatNumber(conflict.reservation_id, language)}
                    </p>
                    <p className="mt-1 text-gray-700">
                      {t("guest")}: {conflict.guest}
                    </p>
                    <p className="text-gray-700">
                      {t("checkIn")}: {formatDate(conflict.check_in, language)}
                    </p>
                    <p className="text-gray-700">
                      {t("checkOut")}:{" "}
                      {formatDate(conflict.check_out, language)}
                    </p>
                    <p className="text-gray-700">
                      {t("status")}: {getStatusLabel(conflict.status, language)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-gray-500">{t("roomType")}</p>
              <p className="mt-1 font-semibold text-gray-900">
                {getRoomTypeLabel(room.room_type, language)}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">{t("floor")}</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatNumber(room.floor, language)}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">{t("capacity")}</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatNumber(room.capacity, language)}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">{t("pricePerNight")}</p>
              <p className="mt-1 font-semibold text-gray-900">
                {formatNumber(Number(room.price_per_night), language)}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-sm text-gray-500">{t("description")}</p>
              <p className="mt-1 whitespace-pre-wrap text-gray-900">
                {room.description || t("noDescription")}
              </p>
            </div>
          </div>
        </section>

        {["MANAGER", "RECEPTION", "MAINTENANCE"].includes(currentUserRole) && (
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {t("roomEquipment")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {t("roomEquipmentDescription")}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">
                  {t("equipmentCount")}:{" "}
                  {formatNumber(roomAssets.length, language)}
                </span>
                <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-800">
                  {t("equipmentNeedsRepair")}:{" "}
                  {formatNumber(
                    roomAssets.filter(
                      (asset) => asset.status === "UNDER_MAINTENANCE",
                    ).length,
                    language,
                  )}
                </span>
              </div>
            </div>

            {roomAssetsLoading ? (
              <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                {t("loading")}
              </p>
            ) : roomAssetsError ? (
              <p
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {roomAssetsError}
              </p>
            ) : roomAssets.length === 0 ? (
              <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                {t("noRoomEquipment")}
              </p>
            ) : (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {roomAssets.map((asset) => (
                  <article
                    key={asset.id}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {asset.name}
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                          {t("equipmentCode")}:{" "}
                          <span dir="ltr">{asset.code}</span>
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          asset.status === "ACTIVE"
                            ? "bg-green-100 text-green-800"
                            : asset.status === "UNDER_MAINTENANCE"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {getAssetStatusLabel(asset.status, language)}
                      </span>
                    </div>

                    <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-gray-500">
                          {t("equipmentType")}
                        </p>
                        <p className="mt-1 font-medium text-gray-800">
                          {asset.asset_type || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">
                          {t("equipmentLocation")}
                        </p>
                        <p className="mt-1 font-medium text-gray-800">
                          {asset.location || "—"}
                        </p>
                      </div>
                    </div>

                    <p
                      className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                        asset.is_room_critical
                          ? "bg-red-50 text-red-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {asset.is_room_critical
                        ? t("roomCritical")
                        : t("notRoomCritical")}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {currentUserRole === "MANAGER" && (
          <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {t("maintenanceHistory")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {t("maintenanceHistoryDescription")}
                </p>
              </div>

              <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-800">
                {formatNumber(maintenanceHistory.length, language)}{" "}
                {t("records")}
              </span>
            </div>

            {maintenanceHistory.length === 0 ? (
              <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                {t("noMaintenanceHistory")}
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {maintenanceHistory.map((maintenance) => (
                  <div
                    key={maintenance.id}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-900">
                          {maintenance.maintenance_type === "PLANNED"
                            ? t("plannedMaintenance")
                            : t("emergencyMaintenance")}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            maintenance.status === "PLANNED"
                              ? "bg-blue-100 text-blue-800"
                              : maintenance.status === "IN_PROGRESS"
                                ? "bg-orange-100 text-orange-800"
                                : maintenance.status === "COMPLETED"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {getStatusLabel(maintenance.status, language)}
                        </span>
                      </div>

                      <span className="text-xs text-gray-500">
                        {t("record")} #{formatNumber(maintenance.id, language)}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">
                      {maintenance.reason}
                    </p>

                    <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <p className="text-gray-500">{t("startDate")}</p>
                        <p className="font-medium text-gray-900">
                          {formatDate(maintenance.start_date, language)}
                        </p>
                      </div>

                      <div>
                        <p className="text-gray-500">{t("expectedEndDate")}</p>
                        <p className="font-medium text-gray-900">
                          {formatDate(maintenance.expected_end_date, language)}
                        </p>
                      </div>

                      <div>
                        <p className="text-gray-500">{t("actualStartDate")}</p>
                        <p className="font-medium text-gray-900">
                          {maintenance.actual_start_date
                            ? formatDate(
                                maintenance.actual_start_date,
                                language,
                              )
                            : t("notStarted")}
                        </p>
                      </div>

                      <div>
                        <p className="text-gray-500">{t("actualEndDate")}</p>
                        <p className="font-medium text-gray-900">
                          {maintenance.actual_end_date
                            ? formatDate(maintenance.actual_end_date, language)
                            : t("notCompleted")}
                        </p>
                      </div>

                      <div>
                        <p className="text-gray-500">{t("createdBy")}</p>
                        <p className="font-medium text-gray-900">
                          {maintenance.created_by_name}
                        </p>
                      </div>

                      <div>
                        <p className="text-gray-500">{t("createdAt")}</p>
                        <p className="font-medium text-gray-900">
                          {formatDateTime(maintenance.created_at, language)}
                        </p>
                      </div>

                      {maintenance.cancelled_at && (
                        <div>
                          <p className="text-gray-500">{t("cancelledAt")}</p>
                          <p className="font-medium text-gray-900">
                            {formatDateTime(maintenance.cancelled_at, language)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
                      {maintenance.status === "IN_PROGRESS" && (
                        <>
                          <button
                            type="button"
                            disabled={maintenanceActionLoading}
                            onClick={() => {
                              setMaintenanceActionError("");
                              setMaintenanceActionSuccess("");
                              setNewExpectedEndDate("");
                              setShowExtendMaintenanceModal(true);
                            }}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {t("extendMaintenance")}
                          </button>

                          <button
                            type="button"
                            disabled={maintenanceActionLoading}
                            onClick={() => {
                              setMaintenanceActionError("");
                              setMaintenanceConfirmation("FINISH");
                            }}
                            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            {t("finishMaintenance")}
                          </button>
                        </>
                      )}

                      {maintenance.status === "PLANNED" && (
                        <button
                          type="button"
                          disabled={maintenanceActionLoading}
                          onClick={() => {
                            setMaintenanceActionError("");
                            setMaintenanceConfirmation("CANCEL");
                          }}
                          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {t("cancelPlannedMaintenance")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="qr-print-area rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">{t("guestQr")}</h2>

          {!room.is_active ? (
            <div
              role="status"
              className="mx-auto mt-5 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
            >
              {t("inactiveQr")}
            </div>
          ) : qrError ? (
            <div
              role="alert"
              className="mx-auto mt-5 max-w-lg rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
            >
              {qrError}
            </div>
          ) : pageUrl ? (
            <div className="mt-5 flex flex-col items-center">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <QRCodeSVG value={pageUrl} size={220} level="H" includeMargin />
              </div>

              <p className="mt-4 font-semibold text-gray-900">
                {t("room")} {formatNumber(Number(room.number), language)}
              </p>

              <p
                dir="ltr"
                className="mt-2 max-w-full break-all text-xs text-gray-500"
              >
                {pageUrl}
              </p>

              {qrPrintMessage && (
                <p
                  role="status"
                  className="mt-3 rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700"
                >
                  {qrPrintMessage}
                </p>
              )}

              <button
                type="button"
                onClick={handlePrintQRCode}
                className="no-print mt-5 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white transition hover:bg-blue-700"
              >
                {t("printQr")}
              </button>
            </div>
          ) : (
            <p className="mt-5 text-sm text-gray-500">{t("loadingQr")}</p>
          )}
        </section>

        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <RoomAvailabilityCalendar
            roomId={room.id}
            roomNumber={room.number}
            mode="view"
          />
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">{t("reviews")}</h2>

          {room.reviews.length === 0 ? (
            <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
              {t("noReviews")}
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {room.reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-xl border border-gray-200 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-gray-900">
                      {review.guest_name}
                    </p>

                    <span
                      dir="ltr"
                      className="text-sm font-semibold text-amber-600"
                    >
                      {"★".repeat(review.rating)}
                      {"☆".repeat(5 - review.rating)}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                    {review.comment}
                  </p>

                  {review.resolved_issues.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-gray-500">
                        {t("resolvedIssues")}
                      </p>
                      <p className="mt-1 text-sm text-gray-700">
                        {review.resolved_issues.join(isPersian ? "، " : ", ")}
                      </p>
                    </div>
                  )}

                  {review.staff_reply && (
                    <div className="mt-4 rounded-lg bg-blue-50 p-4">
                      <p className="text-sm font-semibold text-blue-900">
                        {t("staffReply")}
                      </p>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-800">
                        {review.staff_reply}
                      </p>

                      {review.replied_at && (
                        <p className="mt-2 text-xs text-blue-600">
                          {formatDateTime(review.replied_at, language)}
                        </p>
                      )}
                    </div>
                  )}

                  {(currentUserRole === "MANAGER" ||
                    currentUserRole === "RECEPTION") && (
                    <div className="mt-4">
                      {selectedReviewId !== review.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReviewId(review.id);
                            setReplyText(review.staff_reply || "");
                          }}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                          {review.staff_reply ? t("editReply") : t("reply")}
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-xs text-gray-500">
                            {t("requiredFieldsNote")}
                          </p>

                          <label className="block text-sm font-medium text-gray-700">
                            {t("replyTextLabel")}{" "}
                            <span className="text-red-500">*</span>
                          </label>

                          <textarea
                            value={replyText}
                            onChange={(event) =>
                              setReplyText(event.target.value)
                            }
                            maxLength={2000}
                            rows={4}
                            placeholder={t("writeReply")}
                            className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />

                          <p className="text-end text-xs text-gray-500">
                            {formatNumber(replyText.length, language)}/
                            {formatNumber(2000, language)}
                          </p>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReviewId(null);
                                setReplyText("");
                              }}
                              disabled={replyLoading}
                              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                            >
                              {t("cancel")}
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleSaveReply()}
                              disabled={replyLoading || !replyText.trim()}
                              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {replyLoading ? t("saving") : t("saveReply")}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="mt-4 text-xs text-gray-400">
                    {formatDateTime(review.created_at, language)}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {showMaintenanceModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4 py-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="maintenance-modal-title"
            dir={direction}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="maintenance-modal-title"
              className="text-xl font-bold text-slate-900"
            >
              {t("startRoomMaintenance")}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {t("createTicket")} {formatNumber(Number(room.number), language)}.
            </p>

            {maintenanceError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {maintenanceError}
              </div>
            )}

            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleStartMaintenance();
              }}
            >
              <p className="text-xs text-gray-500">{t("requiredFieldsNote")}</p>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("maintenanceType")}
                </label>
                <select
                  value={maintenanceForm.maintenance_type}
                  onChange={(event) => {
                    const type = event.target.value as "PLANNED" | "UNPLANNED";

                    setMaintenanceForm((previous) => ({
                      ...previous,
                      maintenance_type: type,
                      start_date:
                        type === "UNPLANNED" ? today : previous.start_date,
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="PLANNED">{t("plannedMaintenance")}</option>
                  <option value="UNPLANNED">{t("emergencyMaintenance")}</option>
                </select>
              </div>

              {maintenanceForm.maintenance_type === "PLANNED" ? (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    {t("startDate")} <span className="text-red-500">*</span>
                  </label>
                  <LocalizedDatePicker
                    value={maintenanceForm.start_date}
                    onChange={(value) =>
                      setMaintenanceForm((previous) => ({
                        ...previous,
                        start_date: value,
                      }))
                    }
                    minDate={today}
                    required
                    placeholder={
                      isPersian
                        ? "تاریخ شروع را انتخاب کنید"
                        : "Select start date"
                    }
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
                  <p className="text-sm font-medium text-orange-800">
                    {t("emergencyStartsToday")}
                  </p>
                  <p className="mt-1 text-xs text-orange-700">
                    {t("emergencyDateInfo")}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("expectedEndDate")} <span className="text-red-500">*</span>
                </label>
                <LocalizedDatePicker
                  value={maintenanceForm.expected_end_date}
                  onChange={(value) =>
                    setMaintenanceForm((previous) => ({
                      ...previous,
                      expected_end_date: value,
                    }))
                  }
                  minDate={maintenanceForm.start_date || today}
                  required
                  placeholder={
                    isPersian ? "تاریخ پایان را انتخاب کنید" : "Select end date"
                  }
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("ticketTitle")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={maintenanceForm.title}
                  onChange={(event) =>
                    setMaintenanceForm((previous) => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                  placeholder={t("enterTitle")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("priority")}
                </label>
                <select
                  value={maintenanceForm.priority}
                  onChange={(event) =>
                    setMaintenanceForm((previous) => ({
                      ...previous,
                      priority: event.target
                        .value as MaintenanceForm["priority"],
                    }))
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="LOW">{t("low")}</option>
                  <option value="MEDIUM">{t("medium")}</option>
                  <option value="HIGH">{t("high")}</option>
                  <option value="URGENT">{t("urgent")}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  {t("description")} <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={maintenanceForm.description}
                  onChange={(event) =>
                    setMaintenanceForm((previous) => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                  placeholder={t("describeWork")}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={maintenanceLoading}
                  onClick={() => setShowMaintenanceModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>

                <button
                  type="submit"
                  disabled={
                    maintenanceLoading ||
                    (maintenanceForm.maintenance_type === "PLANNED" &&
                      !maintenanceForm.start_date) ||
                    !maintenanceForm.expected_end_date ||
                    !maintenanceForm.title.trim() ||
                    !maintenanceForm.description.trim()
                  }
                  className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {maintenanceLoading
                    ? t("processing")
                    : t("registerMaintenance")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {maintenanceConfirmation && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-4"
          onClick={() => {
            if (!maintenanceActionLoading) {
              setMaintenanceConfirmation(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="maintenance-confirmation-title"
            dir={direction}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-orange-100">
              <span className="text-2xl">⚠️</span>
            </div>

            <div className="mt-5 text-center">
              <h2
                id="maintenance-confirmation-title"
                className="text-xl font-bold text-slate-900"
              >
                {maintenanceConfirmation === "FINISH"
                  ? t("finishMaintenanceQuestion")
                  : t("cancelMaintenanceQuestion")}
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                {maintenanceConfirmation === "FINISH"
                  ? `${t("finishConfirmation")} (${t("room")} ${formatNumber(Number(room.number), language)})`
                  : `${t("cancelConfirmation")} (${t("room")} ${formatNumber(Number(room.number), language)})`}
              </p>

              {maintenanceActionError && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {maintenanceActionError}
                </p>
              )}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={maintenanceActionLoading}
                onClick={() => setMaintenanceConfirmation(null)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {t("back")}
              </button>

              <button
                type="button"
                disabled={maintenanceActionLoading}
                onClick={() => {
                  if (maintenanceConfirmation === "FINISH") {
                    void handleFinishMaintenance();
                  } else {
                    void handleCancelMaintenance();
                  }
                }}
                className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  maintenanceConfirmation === "FINISH"
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {maintenanceActionLoading
                  ? t("processing")
                  : maintenanceConfirmation === "FINISH"
                    ? t("finishMaintenance")
                    : t("confirmCancellation")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showExtendMaintenanceModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4"
          onClick={() => {
            if (!maintenanceActionLoading) {
              setShowExtendMaintenanceModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            dir={direction}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-xl font-bold text-slate-900">
              {t("extendMaintenance")}
            </h2>

            <p className="mt-2 text-sm text-slate-600">{t("enterNewDate")}</p>

            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleExtendMaintenance();
              }}
            >
              <p className="text-xs text-gray-500">{t("requiredFieldsNote")}</p>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t("newExpectedEndDate")}{" "}
                  <span className="text-red-500">*</span>
                </label>

                <LocalizedDatePicker
                  value={newExpectedEndDate}
                  onChange={setNewExpectedEndDate}
                  minDate={today}
                  required
                  placeholder={
                    isPersian ? "تاریخ جدید را انتخاب کنید" : "Select new date"
                  }
                />
              </div>

              {maintenanceActionError && (
                <p className="text-sm text-red-600">{maintenanceActionError}</p>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={maintenanceActionLoading}
                  onClick={() => setShowExtendMaintenanceModal(false)}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700 disabled:opacity-50"
                >
                  {t("cancel")}
                </button>

                <button
                  type="submit"
                  disabled={maintenanceActionLoading || !newExpectedEndDate}
                  className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {maintenanceActionLoading ? t("saving") : t("extend")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeactivateModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4"
          onClick={() => {
            if (!actionLoading) setShowDeactivateModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-room-title"
            dir={direction}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100">
              <span className="text-2xl">⚠️</span>
            </div>

            <div className="mt-5 text-center">
              <h2
                id="deactivate-room-title"
                className="text-xl font-bold text-slate-900"
              >
                {t("deactivateQuestion")}
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                {t("deactivateConfirmation")} ({t("room")}{" "}
                {formatNumber(Number(room.number), language)})
              </p>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {t("preservedRecords")}
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowDeactivateModal(false)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                {t("cancel")}
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void confirmRoomDeactivation()}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {actionLoading ? t("deactivating") : t("deactivateRoom")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
