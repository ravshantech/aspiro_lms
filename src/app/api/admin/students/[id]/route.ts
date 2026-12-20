import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { usernameToEmail } from "@/lib/utils";

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Avtorizatsiyadan o'ting" }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "admin" && profile.role !== "teacher")) {
    return { error: NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 }) };
  }

  return { user, role: profile.role as "admin" | "teacher" };
}

async function verifyTeacherAccess(
  adminClient: ReturnType<typeof createAdminClient>,
  teacherId: string,
  studentId: string,
  newGroupId?: string | null
) {
  const { data: student } = await adminClient
    .from("profiles")
    .select("group_id, role")
    .eq("id", studentId)
    .single();

  if (!student || student.role !== "student" || !student.group_id) {
    return false;
  }

  const { data: assigned } = await adminClient
    .from("group_teachers")
    .select("group_id")
    .eq("teacher_id", teacherId);

  const allowedIds = new Set((assigned || []).map((r) => r.group_id));
  if (!allowedIds.has(student.group_id)) return false;
  if (newGroupId !== undefined && (!newGroupId || !allowedIds.has(newGroupId))) {
    return false;
  }
  return true;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireStaff();
    if ("error" in authCheck) return authCheck.error;

    const { id } = await context.params;
    const body = await request.json();
    const adminClient = createAdminClient();

    if (authCheck.role === "teacher") {
      const targetGroup =
        body.group_id !== undefined
          ? body.group_id
            ? String(body.group_id)
            : null
          : undefined;
      const allowed = await verifyTeacherAccess(
        adminClient,
        authCheck.user.id,
        id,
        targetGroup
      );
      if (!allowed) {
        return NextResponse.json(
          { error: "Bu o'quvchi yoki guruh sizga biriktirilmagan" },
          { status: 403 }
        );
      }
    }

    const updates: Record<string, unknown> = {};
    if (body.full_name !== undefined) {
      updates.full_name = String(body.full_name).trim();
    }
    if (body.group_id !== undefined) {
      updates.group_id = body.group_id ? String(body.group_id) : null;
    }
    if (body.birth_date !== undefined) {
      updates.birth_date = body.birth_date ? String(body.birth_date) : null;
    }

    const authUpdates: { email?: string; password?: string } = {};

    if (body.username !== undefined) {
      const cleanUsername = String(body.username)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "");
      if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
        return NextResponse.json(
          { error: "Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo'lishi kerak" },
          { status: 400 }
        );
      }
      updates.username = cleanUsername;
      authUpdates.email = usernameToEmail(cleanUsername);
    }

    if (body.password && String(body.password).trim().length > 0) {
      const pwd = String(body.password).trim();
      if (pwd.length < 4) {
        return NextResponse.json(
          { error: "Parol kamida 4 ta belgidan iborat bo'lishi kerak" },
          { status: 400 }
        );
      }
      authUpdates.password = pwd;
    }

    if (Object.keys(authUpdates).length > 0) {
      const { error: authErr } = await adminClient.auth.admin.updateUserById(
        id,
        authUpdates
      );
      if (authErr) {
        return NextResponse.json(
          { error: "Auth yangilashda xatolik: " + authErr.message },
          { status: 400 }
        );
      }
    }

    if (Object.keys(updates).length > 0) {
      const { data: updated, error: profErr } = await adminClient
        .from("profiles")
        .update(updates)
        .eq("id", id)
        .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
        .single();

      if (profErr) {
        return NextResponse.json(
          { error: "Profilni yangilashda xatolik: " + profErr.message },
          { status: 400 }
        );
      }
      return NextResponse.json({ student: updated });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server xatoligi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireStaff();
    if ("error" in authCheck) return authCheck.error;

    const { id } = await context.params;
    const adminClient = createAdminClient();

    if (authCheck.role === "teacher") {
      const allowed = await verifyTeacherAccess(
        adminClient,
        authCheck.user.id,
        id
      );
      if (!allowed) {
        return NextResponse.json(
          { error: "Bu o'quvchi sizning guruhingizda emas" },
          { status: 403 }
        );
      }
    }

    const { error } = await adminClient.auth.admin.deleteUser(id);
    if (error) {
      return NextResponse.json(
        { error: "O'quvchini o'chirishda xatolik: " + error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server xatoligi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
