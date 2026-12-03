"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/i18n/LanguageProvider";

type GlobalErrorContextType = {
  showGlobalError: (message: string) => void;
  clearGlobalError: () => void;
};

const GlobalErrorContext = createContext<GlobalErrorContextType | undefined>(
  undefined,
);

export function useGlobalError() {
  const context = useContext(GlobalErrorContext);

  if (!context) {
    throw new Error("useGlobalError must be used within GlobalErrorProvider.");
  }

  return context;
}

export default function GlobalErrorProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";

  const [errorMessage, setErrorMessage] = useState("");

  const showGlobalError = useCallback(
    (message: string) => {
      const normalizedMessage = message.trim();

      setErrorMessage(
        normalizedMessage ||
          (isPersian
            ? "خطای غیرمنتظره‌ای رخ داده است."
            : "An unexpected error occurred."),
      );
    },
    [isPersian],
  );

  const clearGlobalError = useCallback(() => {
    setErrorMessage("");
  }, []);

  return (
    <GlobalErrorContext.Provider value={{ showGlobalError, clearGlobalError }}>
      {children}

      {errorMessage && (
        <div
          dir={direction}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              clearGlobalError();
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="global-error-title"
            aria-describedby="global-error-description"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2
              id="global-error-title"
              className="text-lg font-semibold text-slate-900"
            >
              {isPersian ? "مشکلی پیش آمده است" : "Something went wrong"}
            </h2>

            <p
              id="global-error-description"
              className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600"
            >
              {errorMessage}
            </p>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={clearGlobalError}
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              >
                {isPersian ? "بستن" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </GlobalErrorContext.Provider>
  );
}
