import type { Language } from "./LanguageProvider";

/**
 * بررسی معتبر بودن تاریخ میلادی با فرمت YYYY-MM-DD
 */
export function isValidISODate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
    );
}

/**
 * نمایش تاریخ میلادی ذخیره‌شده با تقویم متناسب با زبان
 * ورودی و خروجی API همچنان YYYY-MM-DD میلادی باقی می‌ماند.
 */
export function formatDate(
    isoDate: string | null | undefined,
    language: Language
): string {
    if (!isoDate || !isValidISODate(isoDate)) {
        return isoDate ?? "";
    }

    const [year, month, day] = isoDate.split("-").map(Number);

    // ساعت ۱۲ ظهر برای جلوگیری از جابه‌جایی تاریخ به دلیل منطقه زمانی
    const date = new Date(year, month - 1, day, 12);

    return new Intl.DateTimeFormat(
        language === "fa" ? "fa-IR-u-ca-persian" : "en-GB",
        {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }
    ).format(date);
}

/**
 * تبدیل تاریخ Date به رشته استاندارد میلادی YYYY-MM-DD
 */
export function toISODate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}