
import { apiFetch } from "@/lib/api";
import { getApiBaseUrl } from "@/lib/apiBaseUrl";

interface LoginResponse {
  access: string;
  refresh: string;
}

export async function login(
  username: string,
  password: string
): Promise<LoginResponse> {
  const data = await apiFetch("/token/", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
    }),
  });

  localStorage.setItem("access_token", data.access);
  localStorage.setItem("refresh_token", data.refresh);

  return data;
}

export async function logout(): Promise<void> {
  const refreshToken = localStorage.getItem("refresh_token");
  const accessToken = localStorage.getItem("access_token");

  try {
    if (refreshToken && accessToken) {
      await fetch(`${getApiBaseUrl()}/users/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          refresh: refreshToken,
        }),
      });
    }
  } catch {
    // Local logout must still complete if the server is unavailable.
  } finally {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  }
}