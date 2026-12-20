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

export async function POST(request: Request) {
  try {
    const authCheck = await requireStaff();
    if ("error" in authCheck) return authCheck.error;

    const body = await request.json();
    const fullName = String(body.full_name || "").trim();
    const username = String(body.username || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    const password = String(body.password || "").trim();
    const groupId = body.group_id ? String(body.group_id) : null;
    const birthDate = body.birth_date ? String(body.birth_date) : null;

    const adminClient = createAdminClient();

    // If teacher, verify they are assigned to this group
    if (authCheck.role === "teacher") {
      if (!groupId) {
        return NextResponse.json(
          { error: "O'qituvchi o'quvchini o'z guruhiga biriktirishi shart" },
          { status: 403 }
        );
      }
      const { data: assignment } = await adminClient
        .from("group_teachers")
        .select("group_id")
        .eq("teacher_id", authCheck.user.id)
        .eq("group_id", groupId)
        .maybeSingle();

      if (!assignment) {
        return NextResponse.json(
          { error: "Bu guruh sizga biriktirilmagan" },
          { status: 403 }
        );
      }
    }

    if (!fullName || !username || !password) {
      return NextResponse.json(
        { error: "Ism-familiya, login va parol majburiy" },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "Parol kamida 4 ta belgidan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]+$/.test(username)) {
      return NextResponse.json(
        { error: "Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    // Check username uniqueness
    const { data: existing } = await adminClient
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Bu login allaqachon band qilingan" },
        { status: 409 }
      );
    }

    // Supabase Auth requires >= 6 char passwords by default; if PIN is 4-5 chars,
    // wait: we pass the user's password directly, and inform if Supabase min length is 6.
    const email = usernameToEmail(username);
    const { data: createdUser, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username,
          role: "student",
        },
      });

    if (createError || !createdUser.user) {
      return NextResponse.json(
        {
          error:
            createError?.message ||
            "Foydalanuvchi yaratishda xatolik yuz berdi (Parol kamida 6 belgidan iborat bo'lishi kerak bo'lishi mumkin)",
        },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .insert({
        id: createdUser.user.id,
        full_name: fullName,
        username,
        role: "student",
        group_id: groupId,
        birth_date: birthDate,
        coin_balance: 0,
      })
      .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
      .single();

    if (profileError) {
      // Rollback auth user
      await adminClient.auth.admin.deleteUser(createdUser.user.id);
      return NextResponse.json(
        { error: "Profil yaratishda xatolik: " + profileError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ student: profile }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server xatoligi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
