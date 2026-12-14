export type UserRole = 'super_admin' | 'supervisor' | 'participant';

export interface User {
  id: number;
  role: UserRole;
  full_name: string;
  username?: string;
  email?: string | null;
  group_id?: number | null;
  group_name?: string | null;
  group_color?: string | null;
  group_role?: 'member' | 'leader' | 'deputy';
  is_active?: number;
  permissions?: Record<string, boolean>;
  individual_points?: number;
  task_points?: number;
  attendance_points?: number;
  activity_points?: number;
}

export interface Group {
  id: number;
  name: string;
  color: string;
  logo_url?: string;
  leader_id?: number | null;
  deputy_id?: number | null;
  leader_name?: string | null;
  deputy_name?: string | null;
  group_points: number;
  league_points: number;
  cultural_points: number;
  member_count: number;
}

