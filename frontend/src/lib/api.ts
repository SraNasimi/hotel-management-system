
import { getApiBaseUrl } from "@/lib/apiBaseUrl";

let refreshPromise: Promise<string | null> | null = null;

function getErrorMessage(errorData: unknown): string {
  if (typeof errorData === "string" && errorData.trim()) {
    return errorData;
  }

  if (!errorData || typeof errorData !== "object") {
    return "An unexpected error occurred.";
  }

  const data = errorData as Record<string, unknown>;

  if (typeof data.detail === "string" && data.detail.trim()) {
    return data.detail;
  }

  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }

  const preferredKeys = [
    "non_field_errors",
    "quantity",
    "item",
    "movement_type",
    "expiration_date",
  ];

  for (const key of preferredKeys) {
    const value = data[key];

    if (Array.isArray(value) && value.length > 0) {
      return String(value[0]);
    }

    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  for (const value of Object.values(data)) {
    if (Array.isArray(value) && value.length > 0) {
      return String(value[0]);
    }

    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return "The request could not be completed.";
}

export async function refreshAccessToken(
  API_URL: string
): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = localStorage.getItem("refresh_token");

    if (!refreshToken) {
      return null;
    }

    try {
      const refreshResponse = await fetch(
        `${API_URL}/token/refresh/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            refresh: refreshToken,
          }),
        }
      );

      if (!refreshResponse.ok) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        return null;
      }

      const refreshData = await refreshResponse.json();

      if (
        typeof refreshData.access !== "string" ||
        !refreshData.access
      ) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        return null;
      }

      localStorage.setItem(
        "access_token",
        refreshData.access
      );

      if (
        typeof refreshData.refresh === "string" &&
        refreshData.refresh
      ) {
        localStorage.setItem(
          "refresh_token",
          refreshData.refresh
        );
      }

      return refreshData.access;
    } catch {
      return null;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function apiFetch(
  endpoint: string,
  options: RequestInit = {}
) {
  const API_URL = getApiBaseUrl();

  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("access_token")
      : null;

  const makeHeaders = (accessToken: string | null) => {
    const headers = new Headers(options.headers);

    if (!headers.has("Content-Type") && options.body) {
      headers.set("Content-Type", "application/json");
    }

    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    return headers;
  };

  let response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: makeHeaders(token),
  });

  // Refresh the access token if it has expired.
  if (
    response.status === 401 &&
    typeof window !== "undefined"
  ) {
    const newAccessToken = await refreshAccessToken(API_URL);

    if (newAccessToken) {
      response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: makeHeaders(newAccessToken),
      });
    }
  }

  if (!response.ok) {
    let message = `API Error: ${response.status}`;

    try {
      const errorData: unknown = await response.json();
      message = getErrorMessage(errorData);
    } catch {
      // Keep the default error message if the response is not JSON.
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
