"use client";

import { useMemo } from "react";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";

import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";

import persian_fa from "react-date-object/locales/persian_fa";
import gregorian_en from "react-date-object/locales/gregorian_en";

import { useLanguage } from "@/i18n/LanguageProvider";
import { toEnglishDigits } from "@/i18n/numbers";

type LocalizedDatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  minDate?: string;
  maxDate?: string;
  className?: string;
};

function createDateObject(
  value: string | undefined,
  calendar: typeof gregorian,
): DateObject | undefined {
  const normalizedValue = toEnglishDigits(value ?? "");

  if (!normalizedValue || !/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return undefined;
  }

  const [year, month, day] = normalizedValue.split("-").map(Number);

  const date = new Date(year, month - 1, day, 12);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return undefined;
  }

  return new DateObject({
    date,
    calendar,
  });
}

export default function LocalizedDatePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  minDate,
  maxDate,
  className = "",
}: LocalizedDatePickerProps) {
  const { language, direction } = useLanguage();

  const isPersian = language === "fa";

  const calendar = isPersian ? persian : gregorian;
  const locale = isPersian ? persian_fa : gregorian_en;

  const pickerValue = useMemo(
    () => createDateObject(value, calendar),
    [value, calendar],
  );

  const minimumDate = useMemo(
    () => createDateObject(minDate, calendar),
    [minDate, calendar],
  );

  const maximumDate = useMemo(
    () => createDateObject(maxDate, calendar),
    [maxDate, calendar],
  );

  return (
    <div dir={direction} className={className}>
      <DatePicker
        value={pickerValue}
        onChange={(selectedDate) => {
          if (!selectedDate) {
            onChange("");
            return;
          }

          // تاریخ انتخاب‌شده را پیش از ارسال به API به میلادی تبدیل می‌کنیم.
          const gregorianDate = new DateObject(selectedDate);
          gregorianDate.convert(gregorian);

          onChange(toEnglishDigits(gregorianDate.format("YYYY-MM-DD")));
        }}
        calendar={calendar}
        locale={locale}
        format={isPersian ? "YYYY/MM/DD" : "YYYY-MM-DD"}
        calendarPosition={isPersian ? "bottom-right" : "bottom-left"}
        inputClass="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-100"
        placeholder={
          placeholder ?? (isPersian ? "انتخاب تاریخ" : "Select date")
        }
        disabled={disabled}
        required={required}
        minDate={minimumDate}
        maxDate={maximumDate}
        editable={false}
      />
    </div>
  );
}
