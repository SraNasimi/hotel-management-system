
import type { Language } from "./LanguageProvider";

const translations: Record<string, string> = {
    "Reception Dashboard": "داشبورد پذیرش",
    "Manage daily arrivals, departures, reservations, and guest requests.": "ورود و خروج روزانه، رزروها و درخواست‌های مهمانان را مدیریت کنید.",
    "Today's Overview": "نمای کلی امروز",
    "Today's Check-ins": "ورودهای امروز",
    "Today's Check-outs": "خروج‌های امروز",
    "New Reservations": "رزروهای جدید",
    "Guests scheduled to arrive today": "مهمانانی که امروز وارد می‌شوند",
    "Guests scheduled to leave today": "مهمانانی که امروز خارج می‌شوند",
    "Reservations created today": "رزروهای ثبت‌شده امروز",
    "Room Status": "وضعیت اتاق‌ها",
    "Total Rooms": "تعداد کل اتاق‌ها",
    "Available": "آماده",
    "Occupied": "اشغال‌شده",
    "Cleaning": "در حال نظافت",
    "Maintenance": "تعمیرات",
    "Room status is displayed for operational reference.": "وضعیت اتاق‌ها صرفاً برای اطلاع از شرایط عملیاتی نمایش داده می‌شود.",
    "Upcoming Reservations": "رزروهای پیش‌رو",
    "View all": "مشاهده همه",
    "Guest Requests": "درخواست‌های مهمانان",
    "Pending Requests": "درخواست‌های در انتظار",
    "Requests awaiting attention": "درخواست‌های نیازمند رسیدگی",
    "Unread Notifications": "اعلان‌های خوانده‌نشده",
    "Notifications that have not been read": "اعلان‌هایی که هنوز خوانده نشده‌اند",
    "Reservations": "رزروها",
    "View and manage guest reservations.": "مشاهده و مدیریت رزروهای مهمانان",
    "Guests": "مهمانان",
    "View guest records and information.": "مشاهده اطلاعات و سوابق مهمانان",
    "Review and follow up on guest requests.": "بررسی و پیگیری درخواست‌های مهمانان",
    "Notifications": "اعلان‌ها",
    "Check your latest notifications.": "مشاهده آخرین اعلان‌ها",
    "Housekeeping Dashboard": "داشبورد خانه‌داری",
    "Manage your assigned housekeeping tasks and related guest requests.": "وظایف خانه‌داری محول‌شده و درخواست‌های مرتبط مهمانان را مدیریت کنید.",
    "My Tasks": "وظایف من",
    "Total Tasks": "کل وظایف",
    "Tasks assigned to you": "وظایف محول‌شده به شما",
    "Pending Tasks": "وظایف در انتظار",
    "Tasks waiting to start": "وظایفی که هنوز شروع نشده‌اند",
    "In Progress": "در حال انجام",
    "Tasks currently in progress": "وظایف در حال انجام",
    "Completed Tasks": "وظایف تکمیل‌شده",
    "Tasks completed": "وظایف انجام‌شده",
    "Requests In Progress": "درخواست‌های در حال انجام",
    "Room Overview": "نمای کلی اتاق‌ها",
    "Room information is read-only. You cannot change room status from this dashboard.": "اطلاعات اتاق‌ها فقط قابل مشاهده است و امکان تغییر وضعیت آن‌ها از این داشبورد وجود ندارد.",
    "My Housekeeping Tasks": "وظایف خانه‌داری من",
    "View and manage your assigned housekeeping tasks.": "مشاهده و مدیریت وظایف خانه‌داری محول‌شده",
    "Review housekeeping-related guest requests.": "بررسی درخواست‌های مرتبط با خانه‌داری",
    "Rooms": "اتاق‌ها",
    "View room status without editing it.": "مشاهده وضعیت اتاق‌ها بدون امکان ویرایش",
    "Maintenance Dashboard": "داشبورد تعمیرات",
    "Track your assigned maintenance tickets and related guest requests.": "پیگیری درخواست‌های تعمیراتی محول‌شده و درخواست‌های مرتبط مهمانان",
    "My Maintenance Tickets": "تیکت‌های تعمیراتی من",
    "Total Tickets": "کل تیکت‌ها",
    "Open Tickets": "تیکت‌های باز",
    "Urgent Tickets": "تیکت‌های فوری",
    "Maintenance Requests": "درخواست‌های تعمیرات",
    "Maintenance Tickets": "تیکت‌های تعمیراتی",
    "Open your maintenance workspace.": "ورود به بخش مدیریت تعمیرات",
    "View maintenance-related guest requests.": "مشاهده درخواست‌های تعمیراتی مهمانان",
    "Inventory Dashboard": "داشبورد انبار",
    "Monitor inventory levels and identify items that need restocking.": "موجودی انبار را بررسی و اقلام نیازمند تأمین مجدد را شناسایی کنید.",
    "Inventory Overview": "نمای کلی انبار",
    "Total Inventory Items": "تعداد کل اقلام انبار",
    "Items tracked by the inventory team": "اقلام تحت مدیریت واحد انبار",
    "Low Stock Items": "اقلام با موجودی کم",
    "Items that may need restocking": "اقلام نیازمند تأمین مجدد",
    "Inventory": "انبار",
    "View and manage inventory items.": "مشاهده و مدیریت اقلام انبار",
    "Purchasing": "خرید",
    "Open the purchasing section.": "ورود به بخش خرید",
    "Open section": "ورود به بخش",
    "You have": "شما",
    "unread notification": "اعلان خوانده‌نشده دارید",
    "unread notifications": "اعلان خوانده‌نشده دارید",
    "View notifications": "مشاهده اعلان‌ها",
    "No upcoming reservations to display.": "رزرو پیش‌رویی برای نمایش وجود ندارد.",
    "Guest": "مهمان",
    "Room": "اتاق",
    "Check-in": "ورود",
    "Check-out": "خروج",
    "Status": "وضعیت",
    "Dashboard": "داشبورد",

    "Hotel Dashboard": "داشبورد هتل",
    "A quick overview of your hotel operations.": "نمایی سریع از وضعیت عملیات هتل",
    "Hotel overview": "نمای کلی هتل",
    "Occupied Rooms": "اتاق‌های اشغال‌شده",
    "Check-ins Today": "ورودهای امروز",
    "Check-outs Today": "خروج‌های امروز",
    "Actual guest arrivals today": "ورود واقعی مهمانان در امروز",
    "Rooms will need cleaning": "اتاق‌ها نیازمند نظافت خواهند بود",
    "Today's Activity": "فعالیت‌های امروز",
    "What is happening today": "رویدادهای امروز",
    "Today": "امروز",
    "Check-ins": "ورودها",
    "Check-outs": "خروج‌ها",
    "New": "جدید",
    "Needs Attention": "موارد نیازمند رسیدگی",
    "Items that may require action": "مواردی که ممکن است نیازمند اقدام باشند",
    "Urgent Maintenance": "تعمیرات فوری",
    "Housekeeping": "خانه‌داری",
    "Low Stock": "موجودی کم",
    "Open Maintenance": "تعمیرات باز",
    "upcoming": "پیش‌رو",
    "Next guests arriving at the hotel": "مهمانانی که به‌زودی وارد هتل می‌شوند",
    "Upcoming reservations table": "جدول رزروهای پیش‌رو",
    "Open reservation": "باز کردن رزرو",
    "No upcoming reservations.": "رزرو پیش‌رویی وجود ندارد.",
    "Performance": "عملکرد",
    "Analyze hotel performance over a selected period": "تحلیل عملکرد هتل در بازه زمانی انتخاب‌شده",
    "From": "از تاریخ",
    "To": "تا تاریخ",
    "Select start date": "انتخاب تاریخ شروع",
    "Select end date": "انتخاب تاریخ پایان",
    "Apply": "اعمال",
    "Revenue": "درآمد",
    "Reservation revenue": "درآمد حاصل از رزروها",
    "Expenses": "هزینه‌ها",
    "Recorded expenses": "هزینه‌های ثبت‌شده",
    "Net Revenue": "درآمد خالص",
    "Revenue after expenses": "درآمد پس از کسر هزینه‌ها",
    "Occupancy Rate": "نرخ اشغال",
    "Average Stay": "میانگین مدت اقامت",
    "nights": "شب",
    "Top Performing Rooms": "اتاق‌های برتر",
    "Highest revenue during selected period": "بیشترین درآمد در بازه انتخاب‌شده",
    "Revenue for room": "درآمد اتاق",
    "reservations": "رزرو",
    "No room performance data for this period.": "اطلاعاتی برای عملکرد اتاق‌ها در این بازه وجود ندارد.",
    "Expense Breakdown": "تفکیک هزینه‌ها",
    "Expenses by category": "هزینه‌ها بر اساس دسته‌بندی",
    "expenses": "هزینه",
    "No expenses recorded for this period.": "در این بازه هزینه‌ای ثبت نشده است.",
    "Recent Activity": "فعالیت‌های اخیر",
    "Latest events in the hotel": "آخرین رویدادهای هتل",
    "View more": "مشاهده بیشتر",
    "No recent activity.": "فعالیت اخیر ثبت نشده است.",
    "available": "آماده",
    "cleaning": "در حال نظافت",
    "maintenance": "تعمیرات",
    "View": "مشاهده",
    "Loading dashboard...": "در حال بارگذاری داشبورد...",
    "Loading...": "در حال بارگذاری...",
    "Retry": "تلاش مجدد",
    "Unable to load dashboard.": "بارگذاری داشبورد ممکن نیست.",
    "Room information is unavailable.": "اطلاعات اتاق‌ها در دسترس نیست.",
    "Please select both dates.": "لطفاً هر دو تاریخ را انتخاب کنید.",
    "From date must be before or equal to To date.": "تاریخ شروع باید قبل از یا برابر با تاریخ پایان باشد.",
    "Failed to load dashboard.": "بارگذاری داشبورد با خطا مواجه شد.",
    "Check your notifications for important hotel updates.": "برای اطلاع از به‌روزرسانی‌های مهم هتل، اعلان‌ها را بررسی کنید.",
    "Your dashboard is not configured for this role yet.": "داشبورد این نقش هنوز پیکربندی نشده است.",
};

const statusTranslations: Record<string, string> = {
    PENDING: "در انتظار",
    CONFIRMED: "تأییدشده",
    CHECKED_IN: "پذیرش‌شده",
    CHECKED_OUT: "خارج‌شده",
    COMPLETED: "تکمیل‌شده",
    CANCELLED: "لغوشده",
    REJECTED: "ردشده",
    IN_PROGRESS: "در حال انجام",
    OPEN: "باز",
    CLOSED: "بسته",
    AVAILABLE: "آماده",
    OCCUPIED: "اشغال‌شده",
    CLEANING: "در حال نظافت",
    MAINTENANCE: "تعمیرات",
    URGENT: "فوری",
    HIGH: "زیاد",
    MEDIUM: "متوسط",
    LOW: "کم",
};

const expenseTranslations: Record<string, string> = {
    FOOD: "مواد غذایی",
    FOOD_AND_BEVERAGE: "مواد غذایی و نوشیدنی",
    SALARY: "حقوق و دستمزد",
    SALARIES: "حقوق و دستمزد",
    UTILITIES: "خدمات مصرفی",
    MAINTENANCE: "تعمیرات",
    SUPPLIES: "ملزومات",
    CLEANING: "نظافت",
    MARKETING: "بازاریابی",
    OTHER: "سایر هزینه‌ها",
    RENT: "اجاره",
    TRANSPORTATION: "حمل‌ونقل",
};

const activityTranslations: Record<string, string> = {
    RESERVATION_CREATED: "رزرو جدید ثبت شد",
    RESERVATION_UPDATED: "رزرو به‌روزرسانی شد",
    RESERVATION_CANCELLED: "رزرو لغو شد",
    CHECK_IN: "پذیرش مهمان انجام شد",
    CHECK_OUT: "خروج مهمان انجام شد",
    ROOM_CREATED: "اتاق جدید ایجاد شد",
    ROOM_UPDATED: "اطلاعات اتاق به‌روزرسانی شد",
    MAINTENANCE_CREATED: "درخواست تعمیرات ثبت شد",
    MAINTENANCE_UPDATED: "درخواست تعمیرات به‌روزرسانی شد",
    HOUSEKEEPING_CREATED: "وظیفه خانه‌داری ثبت شد",
    HOUSEKEEPING_COMPLETED: "وظیفه خانه‌داری تکمیل شد",
    GUEST_REQUEST_CREATED: "درخواست مهمان ثبت شد",
    GUEST_REQUEST_UPDATED: "درخواست مهمان به‌روزرسانی شد",
    INVENTORY_UPDATED: "موجودی انبار به‌روزرسانی شد",
    PURCHASE_REQUEST_CREATED: "درخواست خرید ثبت شد",
    PURCHASE_REQUEST_UPDATED: "درخواست خرید به‌روزرسانی شد",
};

export function dashboardText(value: string, language: Language): string {
    if (language === "en") return value;
    return translations[value] ?? value;
}

export function dashboardStatus(value: string, language: Language): string {
    if (language === "en") {
        return value.replaceAll("_", " ");
    }

    const normalized = value.trim().toUpperCase();
    return statusTranslations[normalized] ?? value.replaceAll("_", " ");
}

export function dashboardExpenseLabel(
    category: string,
    label: string,
    language: Language,
): string {
    if (language === "en") return label;

    const normalizedCategory = category.trim().toUpperCase();
    const normalizedLabel = label.trim().toUpperCase();

    return (
        expenseTranslations[normalizedCategory] ??
        expenseTranslations[normalizedLabel] ??
        translations[label] ??
        label
    );
}

export function dashboardActivityTitle(
    eventType: string,
    title: string,
    language: Language,
): string {
    if (language === "en") return title;

    const normalized = eventType.trim().toUpperCase();

    const translatedByType = activityTranslations[normalized];
    if (translatedByType) return translatedByType;

    const titleTranslations: Record<string, string> = {
        "reservation created": "رزرو جدید ثبت شد",
        "reservation updated": "رزرو به‌روزرسانی شد",
        "reservation cancelled": "رزرو لغو شد",
    };

    return titleTranslations[title.trim().toLowerCase()]
        ?? dashboardText(title, language);
}

export function dashboardActivityDescription(
    eventType: string,
    description: string,
    language: Language,
): string {
    if (language === "en") return description;

    const normalized = eventType.trim().toUpperCase();
    const text = description.trim();

    const patterns: Record<string, RegExp> = {
        RESERVATION_CREATED: /^Reservation #(\d+) was created\.?$/i,
        RESERVATION_UPDATED: /^Reservation #(\d+) was updated\.?$/i,
        RESERVATION_CANCELLED: /^Reservation #(\d+) was cancelled\.?$/i,
    };

    const translations: Record<string, string> = {
        RESERVATION_CREATED: "رزرو شماره $1 ثبت شد.",
        RESERVATION_UPDATED: "رزرو شماره $1 به‌روزرسانی شد.",
        RESERVATION_CANCELLED: "رزرو شماره $1 لغو شد.",
    };

    // ابتدا بر اساس نوع رویداد بررسی می‌کنیم.
    const typePattern = patterns[normalized];

    if (typePattern?.test(text)) {
        return text.replace(typePattern, translations[normalized]);
    }

    // اگر نوع رویداد متفاوت بود، خود متن را بررسی می‌کنیم.
    const fallbackPatterns: [RegExp, string][] = [
        [
            /^Reservation #(\d+) was created\.?$/i,
            "رزرو شماره $1 ثبت شد.",
        ],
        [
            /^Reservation #(\d+) was updated\.?$/i,
            "رزرو شماره $1 به‌روزرسانی شد.",
        ],
        [
            /^Reservation #(\d+) was cancelled\.?$/i,
            "رزرو شماره $1 لغو شد.",
        ],
    ];

    for (const [pattern, translation] of fallbackPatterns) {
        if (pattern.test(text)) {
            return text.replace(pattern, translation);
        }
    }

    return description;
}
