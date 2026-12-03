"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import RoomAvailabilityCalendar from "@/components/RoomAvailabilityCalendar";
import { useLanguage } from "@/i18n/LanguageProvider";

interface Room {
  id: number;
  number: string;
  room_type: string;
  capacity: number;
  price_per_night: string;
  status: string;
  is_active: boolean;
}

interface Reservation {
  id: number;
  guest: number;
  guest_name: string;
  room: number;
  check_in: string;
  check_out: string;
  number_of_guests: number;
  notes: string;
  status?: string;
}

interface MaintenancePeriod {
  id: number;
  maintenance_type: string;
  status: string;
  start_date: string;
  expected_end_date: string;
}

interface AddReservationFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  reservation?: Reservation;
}

interface GuestData {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  national_id: string;
  nationality: string;
  notes: string;
}

function parseDate(value: string) {
  if (!value) return null;

  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDisplayDate(value: string, language: string) {
  if (!value) return "";

  const date = parseDate(value);
  if (!date) return "";

  return date.toLocaleDateString(language === "fa" ? "fa-IR" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function AddReservationForm({
  onSuccess,
  onCancel,
  reservation,
}: AddReservationFormProps) {
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";
  const locale = isPersian ? "fa-IR" : "en-US";

  const t = {
    title: reservation
      ? isPersian
        ? "ویرایش رزرو"
        : "Edit Reservation"
      : isPersian
        ? "افزودن رزرو"
        : "Add Reservation",
    updateSubtitle: isPersian
      ? "اطلاعات رزرو را به‌روزرسانی کنید."
      : "Update reservation details.",
    createSubtitle: isPersian
      ? "برای ایجاد رزرو، مراحل زیر را تکمیل کنید."
      : "Complete the steps below to create a reservation.",
    cancel: isPersian ? "انصراف" : "Cancel",
    loadingRooms: isPersian ? "در حال بارگذاری اتاق‌ها..." : "Loading rooms...",
    guestInfo: isPersian ? "اطلاعات مهمان" : "Guest Information",
    reservationDetails: isPersian ? "جزئیات رزرو" : "Reservation Details",
    reviewConfirm: isPersian ? "بررسی و تأیید" : "Review & Confirm",
    step: isPersian ? "مرحله" : "Step",
    of: isPersian ? "از" : "of",
    edit: isPersian ? "ویرایش" : "Edit",
    guestReadOnly: isPersian
      ? "اطلاعات مهمان فقط قابل مشاهده است و امکان تغییر آن وجود ندارد."
      : "Guest information is read-only and cannot be changed.",
    guestInstructions: isPersian
      ? "اطلاعات مهمان را وارد کنید. مهمانان قبلی به‌صورت خودکار شناسایی می‌شوند."
      : "Enter the guest's details. Existing guests will be matched automatically.",
    firstName: isPersian ? "نام" : "First Name",
    lastName: isPersian ? "نام خانوادگی" : "Last Name",
    phone: isPersian ? "شماره تلفن" : "Phone Number",
    nationalId: isPersian ? "کد ملی" : "National ID",
    email: isPersian ? "ایمیل" : "Email",
    nationality: isPersian ? "ملیت" : "Nationality",
    guestNotes: isPersian ? "توضیحات مهمان" : "Guest Notes",
    firstNamePlaceholder: isPersian ? "نام" : "First name",
    lastNamePlaceholder: isPersian ? "نام خانوادگی" : "Last name",
    emailPlaceholder: isPersian
      ? "آدرس ایمیل (اختیاری)"
      : "Email address (optional)",
    nationalIdPlaceholder: isPersian
      ? "کد ملی (اختیاری)"
      : "National ID (optional)",
    nationalityPlaceholder: isPersian
      ? "ملیت (اختیاری)"
      : "Nationality (optional)",
    guestNotesPlaceholder: isPersian
      ? "توضیحات اختیاری درباره مهمان..."
      : "Optional guest notes...",
    phoneHint: isPersian
      ? "شماره تلفن باید دقیقاً ۱۱ رقم انگلیسی باشد."
      : "Enter exactly 11 English digits.",
    nationalIdHint: isPersian
      ? "اختیاری؛ در صورت وارد کردن، باید دقیقاً ۱۰ رقم انگلیسی باشد."
      : "Optional. If entered, exactly 10 English digits.",
    existingGuestInfo: isPersian
      ? "اگر این مهمان قبلاً در سیستم ثبت شده باشد، رزرو به پرونده موجود او متصل می‌شود و پرونده تکراری ایجاد نخواهد شد."
      : "If this guest already exists, the system will connect the reservation to the existing guest record instead of creating a duplicate.",
    room: isPersian ? "اتاق" : "Room",
    selectRoom: isPersian ? "انتخاب اتاق" : "Select room",
    numberOfGuests: isPersian ? "تعداد مهمانان" : "Number of Guests",
    stayDates: isPersian ? "تاریخ اقامت" : "Stay Dates",
    checkIn: isPersian ? "تاریخ ورود" : "Check-in",
    checkOut: isPersian ? "تاریخ خروج" : "Check-out",
    selectDate: isPersian ? "انتخاب تاریخ" : "Select date",
    reservationNotes: isPersian ? "توضیحات رزرو" : "Reservation Notes",
    reservationNotesPlaceholder: isPersian
      ? "توضیحات اختیاری درباره رزرو..."
      : "Optional reservation notes...",
    selectRoomAndDates: isPersian
      ? "اتاق و تاریخ اقامت را انتخاب کنید."
      : "Select the room and stay dates.",
    reviewInstructions: isPersian
      ? "پیش از ثبت نهایی، اطلاعات زیر را بررسی کنید."
      : "Please review the information before submitting.",
    fullName: isPersian ? "نام و نام خانوادگی" : "Full Name",
    noRoom: isPersian ? "اتاقی انتخاب نشده است" : "No room selected",
    pricePerNight: isPersian ? "قیمت هر شب" : "Price per Night",
    numberOfNights: isPersian ? "تعداد شب‌ها" : "Number of Nights",
    totalAmount: isPersian ? "مبلغ کل" : "Total Amount",
    noValue: "—",
    back: isPersian ? "بازگشت" : "Back",
    next: isPersian ? "مرحله بعد" : "Next",
    saving: isPersian ? "در حال ذخیره..." : "Saving...",
    creating: isPersian ? "در حال ایجاد..." : "Creating...",
    confirmChanges: isPersian ? "تأیید تغییرات" : "Confirm Changes",
    createReservation: isPersian ? "ثبت رزرو" : "Create Reservation",
    loadingCalendar: isPersian
      ? "در حال بارگذاری رزروهای اتاق..."
      : "Loading room bookings...",
    calendarError: isPersian
      ? "بارگذاری تقویم رزرو و تعمیرات اتاق امکان‌پذیر نیست."
      : "Unable to load room booking and maintenance calendar.",
    failedLoadRooms: isPersian
      ? "بارگذاری اتاق‌ها با خطا مواجه شد."
      : "Failed to load rooms.",
    selectRoomFirst: isPersian
      ? "ابتدا یک اتاق انتخاب کنید."
      : "Please select a room first.",
    unavailableDate: isPersian
      ? "این تاریخ به دلیل وجود رزرو یا تعمیرات قابل انتخاب نیست."
      : "This date is unavailable due to a booking or maintenance.",
    conflictingStay: isPersian
      ? "بازه اقامت انتخاب‌شده با یک رزرو یا دوره تعمیرات تداخل دارد."
      : "The selected stay overlaps with a reservation or maintenance period.",
    enterGuestName: isPersian
      ? "لطفاً نام و نام خانوادگی مهمان را وارد کنید."
      : "Please enter the guest's first name and last name.",
    phoneError: isPersian
      ? "شماره تلفن باید دقیقاً شامل ۱۱ رقم انگلیسی باشد."
      : "Phone number must contain exactly 11 English digits.",
    nationalIdError: isPersian
      ? "کد ملی باید دقیقاً شامل ۱۰ رقم انگلیسی باشد."
      : "National ID must contain exactly 10 English digits.",
    selectRoomError: isPersian
      ? "لطفاً یک اتاق انتخاب کنید."
      : "Please select a room.",
    selectBothDates: isPersian
      ? "لطفاً تاریخ ورود و خروج را انتخاب کنید."
      : "Please select both check-in and check-out dates.",
    checkoutAfterCheckin: isPersian
      ? "تاریخ خروج باید بعد از تاریخ ورود باشد."
      : "Check-out date must be after check-in date.",
    waitCalendar: isPersian
      ? "لطفاً تا پایان بارگذاری اطلاعات رزروهای اتاق صبر کنید."
      : "Please wait until room bookings finish loading.",
    calendarLoadError: isPersian
      ? "اطلاعات رزروهای اتاق بارگذاری نشد. لطفاً پیش از ادامه دوباره تلاش کنید."
      : "Room booking information could not be loaded. Please try again before continuing.",
    guestCountError: isPersian
      ? "تعداد مهمانان باید عدد صحیح و حداقل ۱ باشد."
      : "Number of guests must be a whole number of at least 1.",
    capacityError: (capacity: number) =>
      isPersian
        ? `ظرفیت این اتاق حداکثر ${capacity} مهمان است. لطفاً تعداد مهمانان را کاهش دهید.`
        : `This room can accommodate a maximum of ${capacity} guests. Please reduce the number of guests.`,
    updateError: isPersian
      ? "ویرایش رزرو با خطا مواجه شد. تاریخ‌های انتخاب‌شده و ظرفیت اتاق را بررسی کنید."
      : "Failed to update reservation. Please check the selected dates and room availability.",
    createError: isPersian
      ? "ایجاد رزرو با خطا مواجه شد. اطلاعات مهمان، تاریخ‌ها و ظرفیت اتاق را بررسی کنید."
      : "Failed to create reservation. Please check the guest information, selected dates, and room availability.",
    guestAlreadyExists: isPersian
      ? "پیش از ایجاد پرونده جدید، سیستم بررسی می‌کند که آیا این مهمان قبلاً ثبت شده است یا خیر."
      : "The system will check whether this guest already exists before creating a new guest profile.",
  };

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [roomReservations, setRoomReservations] = useState<Reservation[]>([]);
  const [roomMaintenancePeriods, setRoomMaintenancePeriods] = useState<
    MaintenancePeriod[]
  >([]);
  const [loadingCalendarReservations, setLoadingCalendarReservations] =
    useState(false);
  const [calendarError, setCalendarError] = useState("");

  const [currentStep, setCurrentStep] = useState(1);
  const [showCalendar, setShowCalendar] = useState(false);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selecting, setSelecting] = useState<"CHECK_IN" | "CHECK_OUT">(
    "CHECK_IN",
  );

  const [form, setForm] = useState({
    room: reservation ? String(reservation.room) : "",
    check_in: reservation?.check_in ?? "",
    check_out: reservation?.check_out ?? "",
    number_of_guests: reservation ? String(reservation.number_of_guests) : "1",
    notes: reservation?.notes ?? "",
  });

  const [guestData, setGuestData] = useState<GuestData>({
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    national_id: "",
    nationality: "",
    notes: "",
  });

  const [guestFieldErrors, setGuestFieldErrors] = useState<{
    phone?: string;
    national_id?: string;
  }>({});

  useEffect(() => {
    async function loadData() {
      try {
        setLoadingData(true);

        const roomsData = await apiFetch("/rooms/");
        const allRooms: Room[] = roomsData.results ?? roomsData;

        setRooms(
          allRooms.filter(
            (room) =>
              room.is_active || String(room.id) === String(reservation?.room),
          ),
        );
      } catch (error) {
        console.error(error);
        setError(t.failedLoadRooms);
      } finally {
        setLoadingData(false);
      }
    }

    void loadData();
  }, []);

  useEffect(() => {
    async function loadRoomCalendar() {
      if (!form.room) {
        setRoomReservations([]);
        setRoomMaintenancePeriods([]);
        setLoadingCalendarReservations(false);
        setCalendarError("");
        return;
      }

      try {
        setLoadingCalendarReservations(true);
        setCalendarError("");

        const [reservationsData, maintenanceData] = await Promise.all([
          apiFetch("/reservations/"),
          apiFetch(`/rooms/${form.room}/maintenance-calendar/`),
        ]);

        const allReservations: Reservation[] =
          reservationsData.results ?? reservationsData;

        const allMaintenancePeriods: MaintenancePeriod[] =
          maintenanceData.results ?? maintenanceData;

        const blockingStatuses = ["PENDING", "CONFIRMED", "CHECKED_IN"];

        setRoomReservations(
          allReservations.filter(
            (item) =>
              String(item.room) === form.room &&
              blockingStatuses.includes(
                String(item.status ?? "").toUpperCase(),
              ) &&
              item.id !== reservation?.id,
          ),
        );

        setRoomMaintenancePeriods(
          allMaintenancePeriods.filter((item) =>
            ["PLANNED", "IN_PROGRESS"].includes(
              String(item.status ?? "").toUpperCase(),
            ),
          ),
        );
      } catch (error) {
        console.error("Failed to load room calendar:", error);
        setRoomReservations([]);
        setRoomMaintenancePeriods([]);
        setCalendarError(t.calendarError);
      } finally {
        setLoadingCalendarReservations(false);
      }
    }

    void loadRoomCalendar();
  }, [form.room, reservation?.id]);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;

    if (name === "room") {
      setForm((previous) => ({
        ...previous,
        room: value,
        check_in: "",
        check_out: "",
      }));

      setSelecting("CHECK_IN");
      setCalendarError("");
      setShowCalendar(Boolean(value));
      setError("");
      return;
    }

    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  function handleGuestChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    if (name === "phone" || name === "national_id") {
      if (!/^[0-9]*$/.test(value)) return;

      const maxLength = name === "phone" ? 11 : 10;
      if (value.length > maxLength) return;

      setGuestFieldErrors((previous) => ({
        ...previous,
        [name]: undefined,
      }));
    }

    setGuestData((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  function openCalendar() {
    if (!form.room) {
      setError(t.selectRoomFirst);
      return;
    }

    setShowCalendar(true);
    setError("");

    if (form.check_in) {
      const date = parseDate(form.check_in);
      if (date) {
        setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      }
    }
  }

  function isOccupiedDate(value: string) {
    return roomReservations.some(
      (item) => value >= item.check_in && value < item.check_out,
    );
  }

  function isMaintenanceDate(value: string) {
    return roomMaintenancePeriods.some(
      (item) => value >= item.start_date && value <= item.expected_end_date,
    );
  }

  function isConflictingMaintenanceStay(checkIn: string, checkOut: string) {
    if (!checkIn || !checkOut) return false;

    return roomMaintenancePeriods.some(
      (item) => checkIn <= item.expected_end_date && checkOut > item.start_date,
    );
  }

  function isConflictingStay(checkIn: string, checkOut: string) {
    if (!checkIn || !checkOut) return false;

    const reservationConflict = roomReservations.some(
      (item) => checkIn < item.check_out && checkOut > item.check_in,
    );

    return (
      reservationConflict || isConflictingMaintenanceStay(checkIn, checkOut)
    );
  }

  function selectDate(value: string) {
    if (!form.check_in || selecting === "CHECK_IN") {
      if (isOccupiedDate(value) || isMaintenanceDate(value)) {
        setError(t.unavailableDate);
        return;
      }

      setForm((previous) => ({
        ...previous,
        check_in: value,
        check_out: "",
      }));

      setSelecting("CHECK_OUT");
      setError("");
      return;
    }

    if (value <= form.check_in) {
      if (isOccupiedDate(value) || isMaintenanceDate(value)) {
        setError(t.unavailableDate);
        return;
      }

      setForm((previous) => ({
        ...previous,
        check_in: value,
        check_out: "",
      }));

      setSelecting("CHECK_OUT");
      setError("");
      return;
    }

    if (isConflictingStay(form.check_in, value)) {
      setError(t.conflictingStay);
      return;
    }

    setForm((previous) => ({ ...previous, check_out: value }));
    setShowCalendar(false);
    setSelecting("CHECK_IN");
    setError("");
  }

  const selectedRoom = rooms.find((room) => String(room.id) === form.room);

  const numberOfNights =
    form.check_in && form.check_out
      ? Math.round(
          (new Date(`${form.check_out}T00:00:00`).getTime() -
            new Date(`${form.check_in}T00:00:00`).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 0;

  const totalAmount =
    selectedRoom && numberOfNights > 0
      ? Number(selectedRoom.price_per_night) * numberOfNights
      : null;

  const formatAmount = (amount: number) =>
    amount.toLocaleString(locale, { maximumFractionDigits: 2 });

  const formatNumber = (value: number | string) =>
    Number(value).toLocaleString(locale);

  function validateStep(step: number) {
    setError("");

    if (step === 1 && !reservation) {
      const fieldErrors: { phone?: string; national_id?: string } = {};

      if (!guestData.first_name.trim() || !guestData.last_name.trim()) {
        setError(t.enterGuestName);
        return false;
      }

      if (!/^[0-9]{11}$/.test(guestData.phone)) {
        fieldErrors.phone = t.phoneError;
      }

      if (guestData.national_id && !/^[0-9]{10}$/.test(guestData.national_id)) {
        fieldErrors.national_id = t.nationalIdError;
      }

      setGuestFieldErrors(fieldErrors);

      if (Object.keys(fieldErrors).length > 0) return false;
    }

    if (step === 2) {
      if (!form.room) {
        setError(t.selectRoomError);
        return false;
      }

      if (!form.check_in || !form.check_out) {
        setError(t.selectBothDates);
        return false;
      }

      if (form.check_out <= form.check_in) {
        setError(t.checkoutAfterCheckin);
        return false;
      }

      if (loadingCalendarReservations) {
        setError(t.waitCalendar);
        return false;
      }

      if (calendarError) {
        setError(t.calendarLoadError);
        return false;
      }

      if (isConflictingStay(form.check_in, form.check_out)) {
        setError(t.conflictingStay);
        return false;
      }

      const numberOfGuests = Number(form.number_of_guests);

      if (
        !form.number_of_guests ||
        !Number.isInteger(numberOfGuests) ||
        numberOfGuests < 1
      ) {
        setError(t.guestCountError);
        return false;
      }

      if (selectedRoom && numberOfGuests > selectedRoom.capacity) {
        setError(t.capacityError(selectedRoom.capacity));
        return false;
      }
    }

    return true;
  }

  function goToNextStep() {
    if (!validateStep(currentStep)) return;

    setCurrentStep((previous) => Math.min(previous + 1, 3));
    setError("");
    setShowCalendar(false);
  }

  function goToPreviousStep() {
    setCurrentStep((previous) => Math.max(previous - 1, 1));
    setError("");
    setShowCalendar(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (currentStep !== 3) return;

    if (!validateStep(1)) {
      if (!reservation) setCurrentStep(1);
      return;
    }

    if (!validateStep(2)) {
      setCurrentStep(2);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const commonPayload = {
        room: Number(form.room),
        check_in: form.check_in,
        check_out: form.check_out,
        number_of_guests: Number(form.number_of_guests),
        notes: form.notes,
      };

      const payload = reservation
        ? commonPayload
        : {
            ...commonPayload,
            guest_data: {
              first_name: guestData.first_name.trim(),
              last_name: guestData.last_name.trim(),
              phone: guestData.phone.trim(),
              email: guestData.email.trim(),
              national_id: guestData.national_id.trim(),
              nationality: guestData.nationality.trim(),
              notes: guestData.notes.trim(),
            },
          };

      await apiFetch(
        reservation ? `/reservations/${reservation.id}/` : "/reservations/",
        {
          method: reservation ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      onSuccess();
    } catch (error) {
      console.error("Reservation submission failed:", error);

      const fallbackMessage = reservation ? t.updateError : t.createError;

      setError(
        error instanceof Error && error.message.trim()
          ? error.message
          : fallbackMessage,
      );
    } finally {
      setLoading(false);
    }
  }

  const steps = [
    { number: 1, label: t.guestInfo },
    { number: 2, label: t.reservationDetails },
    { number: 3, label: t.reviewConfirm },
  ];

  return (
    <div
      dir={direction}
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">{t.title}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {reservation ? t.updateSubtitle : t.createSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          {t.cancel}
        </button>
      </div>

      {loadingData ? (
        <p className="text-sm text-slate-500">{t.loadingRooms}</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="mb-7">
            <div className="mb-4 flex items-center justify-between gap-2">
              {steps.map((step, index) => (
                <div
                  key={step.number}
                  className="flex min-w-0 flex-1 items-center"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        currentStep === step.number
                          ? "bg-slate-900 text-white"
                          : currentStep > step.number
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {currentStep > step.number
                        ? "✓"
                        : formatNumber(step.number)}
                    </div>

                    <span
                      className={`hidden truncate text-xs font-medium sm:block ${
                        currentStep === step.number
                          ? "text-slate-900"
                          : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>

                  {index < steps.length - 1 && (
                    <div
                      className={`mx-2 h-px flex-1 ${
                        currentStep > step.number
                          ? "bg-emerald-300"
                          : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-slate-800 transition-all duration-300"
                style={{ width: `${(currentStep / 3) * 100}%` }}
              />
            </div>

            <p className="mt-2 text-xs text-slate-400">
              {t.step} {formatNumber(currentStep)} {t.of} ۳
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          {currentStep === 1 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  {t.guestInfo}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {reservation ? t.guestReadOnly : t.guestInstructions}
                </p>
              </div>

              {reservation ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    {t.guestInfo}
                  </label>
                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                    {reservation.guest_name || "—"}
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.firstName} *
                      </label>
                      <input
                        type="text"
                        name="first_name"
                        value={guestData.first_name}
                        onChange={handleGuestChange}
                        required
                        maxLength={100}
                        placeholder={t.firstNamePlaceholder}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.lastName} *
                      </label>
                      <input
                        type="text"
                        name="last_name"
                        value={guestData.last_name}
                        onChange={handleGuestChange}
                        required
                        maxLength={100}
                        placeholder={t.lastNamePlaceholder}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.phone} *
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={guestData.phone}
                        onChange={handleGuestChange}
                        required
                        maxLength={11}
                        inputMode="numeric"
                        placeholder="09123456789"
                        aria-invalid={Boolean(guestFieldErrors.phone)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-slate-400 ${
                          guestFieldErrors.phone
                            ? "border-red-400"
                            : "border-slate-200"
                        }`}
                      />
                      {guestFieldErrors.phone && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {guestFieldErrors.phone}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        {t.phoneHint}
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.nationalId}
                      </label>
                      <input
                        type="text"
                        name="national_id"
                        value={guestData.national_id}
                        onChange={handleGuestChange}
                        maxLength={10}
                        inputMode="numeric"
                        placeholder={t.nationalIdPlaceholder}
                        aria-invalid={Boolean(guestFieldErrors.national_id)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-slate-400 ${
                          guestFieldErrors.national_id
                            ? "border-red-400"
                            : "border-slate-200"
                        }`}
                      />
                      {guestFieldErrors.national_id && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {guestFieldErrors.national_id}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        {t.nationalIdHint}
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.email}
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={guestData.email}
                        onChange={handleGuestChange}
                        placeholder={t.emailPlaceholder}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t.nationality}
                      </label>
                      <input
                        type="text"
                        name="nationality"
                        value={guestData.nationality}
                        onChange={handleGuestChange}
                        maxLength={50}
                        placeholder={t.nationalityPlaceholder}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
                    {t.existingGuestInfo}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      {t.guestNotes}
                    </label>
                    <textarea
                      name="notes"
                      value={guestData.notes}
                      onChange={(event) => {
                        setGuestData((previous) => ({
                          ...previous,
                          notes: event.target.value,
                        }));
                        setError("");
                      }}
                      rows={2}
                      placeholder={t.guestNotesPlaceholder}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {currentStep === 2 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  {t.reservationDetails}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {t.selectRoomAndDates}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    {t.room} *
                  </label>
                  <select
                    name="room"
                    value={form.room}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  >
                    <option value="">{t.selectRoom}</option>
                    {rooms.map((room) => (
                      <option
                        key={room.id}
                        value={room.id}
                        disabled={
                          room.status !== "AVAILABLE" &&
                          String(room.id) !== form.room
                        }
                      >
                        {t.room} {room.number} — {room.room_type} —{" "}
                        {formatAmount(Number(room.price_per_night))} /{" "}
                        {isPersian ? "شب" : "night"}
                        {room.status !== "AVAILABLE" ? ` (${room.status})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    {t.numberOfGuests} *
                  </label>
                  <input
                    type="number"
                    name="number_of_guests"
                    min="1"
                    value={form.number_of_guests}
                    onChange={handleChange}
                    required
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    {t.stayDates} *
                  </label>

                  <button
                    type="button"
                    onClick={openCalendar}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-start text-sm outline-none transition hover:border-slate-400"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <span className="block text-xs text-slate-400">
                          {t.checkIn}
                        </span>
                        <span
                          className={
                            form.check_in
                              ? "font-medium text-slate-800"
                              : "text-slate-400"
                          }
                        >
                          {form.check_in
                            ? formatDisplayDate(form.check_in, language)
                            : t.selectDate}
                        </span>
                      </div>

                      <span className="text-slate-300">→</span>

                      <div>
                        <span className="block text-xs text-slate-400">
                          {t.checkOut}
                        </span>
                        <span
                          className={
                            form.check_out
                              ? "font-medium text-slate-800"
                              : "text-slate-400"
                          }
                        >
                          {form.check_out
                            ? formatDisplayDate(form.check_out, language)
                            : t.selectDate}
                        </span>
                      </div>
                    </div>
                    <span className="text-lg">📅</span>
                  </button>

                  {showCalendar && (
                    <div className="relative mt-2 w-full max-w-md">
                      {loadingCalendarReservations && (
                        <p className="mb-3 text-center text-xs text-slate-500">
                          {t.loadingCalendar}
                        </p>
                      )}

                      {calendarError && (
                        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                          {calendarError}
                        </p>
                      )}

                      <RoomAvailabilityCalendar
                        key={form.room}
                        roomId={form.room}
                        roomNumber={selectedRoom?.number ?? form.room}
                        mode="select"
                        reservations={roomReservations}
                        maintenancePeriods={roomMaintenancePeriods}
                        checkIn={form.check_in}
                        checkOut={form.check_out}
                        selecting={selecting}
                        displayedMonth={calendarMonth}
                        onMonthChange={setCalendarMonth}
                        onSelectDate={selectDate}
                        onClose={() => setShowCalendar(false)}
                        isDateDisabled={(value) => {
                          const occupied = isOccupiedDate(value);
                          const maintenance = isMaintenanceDate(value);

                          const conflicting =
                            selecting === "CHECK_OUT" &&
                            Boolean(form.check_in) &&
                            value > form.check_in &&
                            isConflictingStay(form.check_in, value);

                          return (
                            loadingCalendarReservations ||
                            Boolean(calendarError) ||
                            (selecting === "CHECK_IN" &&
                              (occupied || maintenance)) ||
                            Boolean(conflicting)
                          );
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {t.reservationNotes}
                </label>
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  placeholder={t.reservationNotesPlaceholder}
                />
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="min-h-[300px] space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  {t.reviewConfirm}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {t.reviewInstructions}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-800">
                    {t.guestInfo}
                  </h4>
                  {!reservation && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentStep(1);
                        setError("");
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      {t.edit}
                    </button>
                  )}
                </div>

                {reservation ? (
                  <p className="font-medium text-slate-800">
                    {reservation.guest_name || "—"}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-400">{t.fullName}</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.first_name} {guestData.last_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{t.phone}</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{t.nationalId}</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.national_id || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{t.email}</p>
                      <p className="mt-1 break-all font-medium text-slate-800">
                        {guestData.email || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{t.nationality}</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {guestData.nationality || "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-800">
                    {t.reservationDetails}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(2);
                      setError("");
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {t.edit}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-400">{t.room}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {selectedRoom
                        ? `${t.room} ${selectedRoom.number} — ${selectedRoom.room_type}`
                        : t.noRoom}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.numberOfGuests}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {formatNumber(form.number_of_guests)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.checkIn}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {formatDisplayDate(form.check_in, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.checkOut}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {formatDisplayDate(form.check_out, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.pricePerNight}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {selectedRoom
                        ? formatAmount(Number(selectedRoom.price_per_night))
                        : t.noValue}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.numberOfNights}</p>
                    <p className="mt-1 font-medium text-slate-800">
                      {numberOfNights > 0
                        ? formatNumber(numberOfNights)
                        : t.noValue}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">{t.totalAmount}</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {totalAmount !== null
                        ? formatAmount(totalAmount)
                        : t.noValue}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">
                      {t.reservationNotes}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">
                      {form.notes || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {!reservation && (
                <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
                  {t.guestAlreadyExists}
                </div>
              )}
            </div>
          )}

          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={goToPreviousStep}
                  disabled={loading}
                  className="w-full rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
                >
                  {isPersian ? "→ بازگشت" : "← Back"}
                </button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {t.cancel}
              </button>

              {currentStep < 3 ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    goToNextStep();
                  }}
                  className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  {isPersian ? "مرحله بعد ←" : "Next →"}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? reservation
                      ? t.saving
                      : t.creating
                    : reservation
                      ? t.confirmChanges
                      : t.createReservation}
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
