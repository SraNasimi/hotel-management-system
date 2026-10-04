import { apiFetch } from "@/lib/api";

export interface ProfileData {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
}

export async function getProfile(): Promise<ProfileData> {
  return apiFetch("/users/me/");
}

export async function updateProfile(
  data: Partial<ProfileData>
): Promise<ProfileData> {
  return apiFetch("/users/me/", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  return apiFetch("/users/change-password/", {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    }),
  });
}