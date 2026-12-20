import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

export interface StaffScope {
  userId: string;
  role: UserRole;
  isAdmin: boolean;
  isTeacher: boolean;
  assignedGroupIds: string[] | null; // null means ALL groups (admin)
}

export async function getStaffScope(): Promise<StaffScope | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  const role = profile.role as UserRole;
  if (role === "admin") {
    return {
      userId: user.id,
      role,
      isAdmin: true,
      isTeacher: false,
      assignedGroupIds: null,
    };
  }

  if (role === "teacher") {
    const { data: rows } = await supabase
      .from("group_teachers")
      .select("group_id")
      .eq("teacher_id", user.id);

    return {
      userId: user.id,
      role,
      isAdmin: false,
      isTeacher: true,
      assignedGroupIds: (rows || []).map((r) => r.group_id),
    };
  }

  return {
    userId: user.id,
    role,
    isAdmin: false,
    isTeacher: false,
    assignedGroupIds: [],
  };
}
