import { apiFetch } from "./api";

export interface DashboardData {
  hotel_status: {
    rooms: {
      total: number;
      available: number;
      occupied: number;
      cleaning: number;
      maintenance: number;
    };

    today: {
      check_ins: number;
      check_outs: number;
      new_reservations: number;
    };
  };

  needs_attention: {
    housekeeping_pending: number;
    maintenance_open: number;
    maintenance_urgent: number;
    low_stock: number;
    guest_requests: number;
    unread_notifications: number;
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

  recent_activity: Array<{
    id: number;
    title: string;
    description: string;
    event_type: string;
    room_number: string | number | null;
    created_at: string;
  }>;

  analysis: {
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

  return apiFetch(`/dashboard/${query ? `?${query}` : ""}`);
}