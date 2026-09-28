import { apiFetch } from "./api";

export interface DashboardData {
  rooms: {
    total: number;
    available: number;
    occupied: number;
    cleaning: number;
    maintenance: number;
  };

  reservations: {
    today: number;
    upcoming: number;
  };

  check_in_out: {
    check_ins_today: number;
    check_outs_today: number;
  };

  today_activity: {
    check_ins: number;
    check_outs: number;
    new_reservations: number;
  };

  upcoming_reservations: Array<{
    id: number;
    guest: string;
    room: string | number;
    check_in: string;
    check_out: string;
    status: string;
    number_of_guests: number;
    total_amount: number | string;
  }>;

  housekeeping: {
    pending: number;
    in_progress: number;
  };

  maintenance: {
    open: number;
    in_progress: number;
    urgent: number;
  };

  inventory: {
    low_stock: number;
  };

  guest_requests: {
    pending: number;
  };

  expenses: {
    total: number | string;
  };

  notifications: {
    unread: number;
  };

  timeline: {
    recent: Array<{
      id: number;
      title: string;
      description: string;
      event_type: string;
      room_number: string | number | null;
      created_at: string;
    }>;
  };
}

export async function getDashboard(): Promise<DashboardData> {
  return apiFetch("/dashboard/");
}