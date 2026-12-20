export type UserRole = "admin" | "teacher" | "student";
export type AttendanceStatus = "present" | "late" | "absent";
export type PaymentStatus = "paid" | "partial" | "unpaid";

export interface GroupTeacher {
  group_id: string;
  teacher_id: string;
  created_at?: string;
}

export interface Group {
  id: string;
  name: string;
  schedule_days: string;
  monthly_fee: number;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  username: string;
  role: UserRole;
  group_id: string | null;
  birth_date: string | null;
  coin_balance: number;
  created_at: string;
  groups?: Pick<Group, "id" | "name" | "monthly_fee" | "schedule_days"> | null;
}

export interface LeaderboardEntry {
  id: string;
  full_name: string;
  group_id: string | null;
  coin_balance: number;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  group_id: string;
  date: string;
  status: AttendanceStatus;
  created_at: string;
}

export interface CoinReason {
  id: number;
  title: string;
  max_coins: number;
  is_auto: boolean;
  auto_trigger: string | null;
  is_active: boolean;
}

export interface CoinLog {
  id: string;
  student_id: string;
  amount: number;
  reason: string;
  created_by: string | null;
  created_at: string;
}

export interface TuitionPayment {
  id: string;
  student_id: string;
  month_year: string;
  amount_paid: number;
  status: PaymentStatus;
  paid_at: string | null;
  note: string | null;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  cost_coins: number;
  image_url: string | null;
  stock_count: number;
  is_active: boolean;
  created_at: string;
}

export interface RewardRedemption {
  id: string;
  student_id: string;
  reward_id: string;
  cost_coins: number;
  redeemed_at: string;
  rewards?: Pick<Reward, "title" | "image_url"> | null;
  profiles?: Pick<Profile, "full_name" | "username"> | null;
}
