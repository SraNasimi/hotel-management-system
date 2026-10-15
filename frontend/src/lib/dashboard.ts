import { apiFetch } from "./api";

export interface DashboardRoomStatus {
  total: number;
  available: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
}

export interface DashboardToday {
  check_ins: number;
  check_outs: number;
  new_reservations: number;
}

export interface DashboardNeedsAttention {
  housekeeping_pending?: number;
  maintenance_open?: number;
  maintenance_urgent?: number;
  low_stock?: number;
  guest_requests?: number;
  unread_notifications?: number;
}

export interface DashboardReservation {
  id: number;
  guest: string;
  room: string | number;
  check_in: string;
  check_out: string;
  status: string;
  number_of_guests: number;
  total_amount: number | string;
}

export interface DashboardActivity {
  id: number;
  title: string;
  description: string;
  event_type: string;
  room_number: string | number | null;
  created_at: string;
}

export interface DashboardTaskSummary {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
}

export interface DashboardMaintenanceSummary {
  total: number;
  open: number;
  in_progress: number;
  urgent: number;
}

export interface DashboardGuestRequestSummary {
  pending: number;
  in_progress: number;
}

export interface DashboardInventorySummary {
  total_items: number;
  low_stock: number;
}

export interface DashboardData {
  role?: string;

  hotel_status?: {
    rooms: DashboardRoomStatus;
    today?: DashboardToday;
  };

  needs_attention?: DashboardNeedsAttention;
  my_tasks?: DashboardTaskSummary;
  my_maintenance?: DashboardMaintenanceSummary;
  guest_requests?: DashboardGuestRequestSummary;
  inventory?: DashboardInventorySummary;
  upcoming_reservations?: DashboardReservation[];
  recent_activity?: DashboardActivity[];

  analysis?: {
    period: {
      from: string;
      to: string;
    };

    financial: {
      reservation_revenue: number | string;
      expenses: number | string;
      net_revenue: number | string;
    };

    reservations: {
      total: number;
      completed: number;
      cancelled: number;
      confirmed: number;
      checked_in: number;
    };

    stay: {
      total_nights: number;
      guest_nights: number;
      average_stay: number;
    };

    occupancy: {
      total_rooms: number;
      occupied_room_nights: number;
      available_room_nights: number;
      occupancy_rate: number;
    };

    expenses_by_category: Array<{
      category: string;
      label: string;
      total: number | string;
    }>;

    room_performance: Array<{
      room: string | number;
      reservations: number;
      revenue: number | string;
    }>;

    daily_trends: Array<{
      date: string;
      revenue: number | string;
      expenses: number | string;
      reservations: number;
    }>;
  };
}

export async function getDashboard(
  from?: string,
  to?: string
): Promise<DashboardData> {
  const params = new URLSearchParams();

  if (from) {
    params.set("from", from);
  }

  if (to) {
    params.set("to", to);
  }

  const query = params.toString();
  const endpoint = query ? `/dashboard/?${query}` : "/dashboard/";

  return apiFetch(endpoint);
}