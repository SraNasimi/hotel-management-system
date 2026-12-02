
import type { Language } from "./LanguageProvider";

const translations: Record<string, string> = {
    "Hotel Operations": "عملیات هتل",
    "Assets": "اموال و تجهیزات",
    "Manage hotel assets, equipment, locations and status.": "مدیریت اموال، تجهیزات، محل استقرار و وضعیت آن‌ها.",
    "Add Asset": "افزودن دارایی",
    "Add First Asset": "افزودن اولین دارایی",
    "Active": "فعال",
    "History": "تاریخچه",
    "Search & Filter": "جستجو و فیلتر",
    "Search Asset": "جستجوی دارایی",
    "Asset name, code or type...": "نام، کد یا نوع دارایی...",
    "Status": "وضعیت",
    "All Statuses": "همه وضعیت‌ها",
    "Room": "اتاق",
    "All Rooms": "همه اتاق‌ها",
    "General Hotel": "بخش عمومی هتل",
    "Clear Filters": "پاک کردن فیلترها",
    "No assets found": "هیچ دارایی‌ای یافت نشد",
    "There are no assets registered in the system yet.": "هنوز هیچ دارایی‌ای در سیستم ثبت نشده است.",
    "No assets match your filters": "هیچ دارایی‌ای با فیلترهای انتخاب‌شده مطابقت ندارد.",
    "Try changing or clearing the selected filters.": "فیلترها را تغییر دهید یا پاک کنید.",
    "Total": "مجموع",
    "matching assets": "دارایی منطبق",
    "Code": "کد",
    "Name": "نام",
    "Type": "نوع",
    "Location": "موقعیت",
    "Actions": "عملیات",
    "Details": "جزئیات",
    "Edit": "ویرایش",
    "Transfer": "انتقال",
    "Delete": "حذف",
    "Showing": "نمایش",
    "of": "از",
    "Previous": "قبلی",
    "Next": "بعدی",
    "Asset Details": "جزئیات دارایی",
    "Transfer Asset": "انتقال دارایی",
    "Edit Asset": "ویرایش دارایی",
    "Asset information and activity history.": "اطلاعات دارایی و تاریخچه فعالیت‌های آن.",
    "Update the asset's room and physical location.": "اتاق و محل فیزیکی دارایی را تغییر دهید.",
    "Enter the asset information below.": "اطلاعات دارایی را در ادامه وارد کنید.",
    "Asset Code": "کد دارایی",
    "Asset Name": "نام دارایی",
    "Maintenance Skill": "مهارت تعمیراتی",
    "Not assigned": "تعیین نشده",
    "Purchase Date": "تاریخ خرید",
    "Purchase Price": "قیمت خرید",
    "Description": "توضیحات",
    "No description provided.": "توضیحاتی ثبت نشده است.",
    "Activity History": "تاریخچه فعالیت‌ها",
    "Refresh History": "به‌روزرسانی تاریخچه",
    "Loading history...": "در حال بارگذاری تاریخچه...",
    "No activity history found for this asset.": "تاریخچه فعالیتی برای این دارایی ثبت نشده است.",
    "Close": "بستن",
    "Asset Code *": "کد دارایی *",
    "Asset Name *": "نام دارایی *",
    "Asset Type *": "نوع دارایی *",
    "Status *": "وضعیت *",
    "No skill assigned": "بدون مهارت اختصاص‌یافته",
    "Loading maintenance skills...": "در حال بارگذاری مهارت‌های تعمیراتی...",
    "No maintenance skills were found. Check the skills API.": "مهارت تعمیراتی‌ای یافت نشد. API مهارت‌ها را بررسی کنید.",
    "Used to help assign maintenance tasks to an employee with the matching skill.": "برای واگذاری وظایف تعمیراتی به کارکنان دارای مهارت مرتبط استفاده می‌شود.",
    "Assigned Room": "اتاق اختصاص‌یافته",
    "Physical Location": "محل فیزیکی",
    "e.g. Storage room": "مثلاً انبار",
    "Additional information about this asset...": "اطلاعات تکمیلی درباره این دارایی...",
    "Cancel": "لغو",
    "Saving...": "در حال ذخیره...",
    "Save Changes": "ذخیره تغییرات",
    "Create Asset": "ایجاد دارایی",
    "Asset": "دارایی",
    "Current room:": "اتاق فعلی:",
    "Destination Room": "اتاق مقصد",
    "New location": "موقعیت جدید",
    "Transferring...": "در حال انتقال...",
    "Confirm Transfer": "تأیید انتقال",
    "Delete Asset?": "حذف دارایی؟",
    "Change Asset Status?": "تغییر وضعیت دارایی؟",
    "Are you sure you want to delete": "آیا از حذف این دارایی اطمینان دارید؟",
    "This action cannot be undone.": "این عملیات قابل بازگشت نیست.",
    "Change the status of": "آیا می‌خواهید وضعیت این دارایی را تغییر دهید؟",
    "from": "از",
    "to": "به",
    "Please wait...": "لطفاً صبر کنید...",
    "Confirm Change": "تأیید تغییر",
    "Failed to load assets.": "بارگذاری دارایی‌ها ناموفق بود.",
    "Failed to load rooms.": "بارگذاری اتاق‌ها ناموفق بود.",
    "Failed to load maintenance skills.": "بارگذاری مهارت‌های تعمیراتی ناموفق بود.",
    "Failed to load asset history.": "بارگذاری تاریخچه دارایی ناموفق بود.",
    "Asset code and name are required.": "کد و نام دارایی الزامی هستند.",
    "Asset type and status are required.": "نوع و وضعیت دارایی الزامی هستند.",
    "Purchase price must be a non-negative whole number.": "قیمت خرید باید عدد صحیح و غیرمنفی باشد.",
    "Asset updated successfully.": "دارایی با موفقیت به‌روزرسانی شد.",
    "Asset created successfully.": "دارایی با موفقیت ایجاد شد.",
    "Failed to save asset.": "ذخیره دارایی ناموفق بود.",
    "Asset transferred successfully.": "دارایی با موفقیت منتقل شد.",
    "Failed to transfer asset.": "انتقال دارایی ناموفق بود.",
    "Asset deleted successfully.": "دارایی با موفقیت حذف شد.",
    "Asset status updated successfully.": "وضعیت دارایی با موفقیت به‌روزرسانی شد.",
    "The operation failed.": "عملیات ناموفق بود.",
    "Delete retired asset": "حذف دارایی از رده خارج‌شده",
    "Dismiss message": "بستن پیام",
    "Close dialog": "بستن پنجره",
    "Change status for": "تغییر وضعیت برای",
};

const assetTypeTranslations: Record<string, string> = {
    AIR_CONDITIONER: "کولر",
    TV: "تلویزیون",
    REFRIGERATOR: "یخچال",
    HAIR_DRYER: "سشوار",
    SAFE: "گاوصندوق",
    ELECTRIC_KETTLE: "کتری برقی",
    IRON: "اتو",
    TELEPHONE: "تلفن",
    MIRROR: "آینه",
    BED: "تخت",
    VACUUM_CLEANER: "جاروبرقی",
    WASHING_MACHINE: "ماشین لباسشویی",
    DRYER: "خشک‌کن",
    OTHER: "سایر",
};

const assetStatusTranslations: Record<string, string> = {
    ACTIVE: "فعال",
    UNDER_MAINTENANCE: "در حال تعمیر",
    DAMAGED: "آسیب‌دیده",
    RETIRED: "از رده خارج",
    LOST: "مفقودشده",
};

const assetActionTranslations: Record<string, string> = {
    CREATED: "ایجاد شد",
    UPDATED: "به‌روزرسانی شد",
    TRANSFERRED: "منتقل شد",
    STATUS_CHANGED: "وضعیت تغییر کرد",
    DELETED: "حذف شد",
};

export function assetText(value: string, language: Language): string {
    if (language === "en") return value;
    return translations[value] ?? value;
}

export function assetTypeLabel(value: string, language: Language): string {
    if (language === "en") {
        return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return assetTypeTranslations[value] ?? value;
}

export function assetStatusLabel(value: string, language: Language): string {
    if (language === "en") {
        return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return assetStatusTranslations[value] ?? value.replaceAll("_", " ");
}

export function assetActionLabel(value: string, language: Language): string {
    if (language === "en") {
        return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return assetActionTranslations[value] ?? value.replaceAll("_", " ");
}
