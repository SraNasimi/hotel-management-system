import type { Language } from "./LanguageProvider";

/**
 * تبدیل ارقام فارسی و عربی به ارقام انگلیسی
 * برای پردازش ورودی‌ها و ارسال اطلاعات به API
 */
export function toEnglishDigits(value: string | number): string {
    return String(value)
        .replace(/[۰-۹]/g, (digit) =>
            String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
        )
        .replace(/[٠-٩]/g, (digit) =>
            String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
        );
}

/**
 * نمایش عدد متناسب با زبان انتخاب‌شده
 */
export function formatNumber(
    value: number,
    language: Language,
    options?: Intl.NumberFormatOptions
): string {
    return new Intl.NumberFormat(
        language === "fa" ? "fa-IR" : "en-US",
        options
    ).format(value);
}

/**
 * تبدیل ورودی عددی فارسی یا عربی به عدد قابل پردازش
 */
export function parseLocalizedNumber(
    value: string
): number | null {
    const normalizedValue = toEnglishDigits(value).replace(/,/g, "").trim();

    if (normalizedValue === "") {
        return null;
    }

    const parsedValue = Number(normalizedValue);

    return Number.isFinite(parsedValue) ? parsedValue : null;
}