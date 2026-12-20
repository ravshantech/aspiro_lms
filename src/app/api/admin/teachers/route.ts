import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { usernameToEmail } from "@/lib/utils";

async function requireAdminOnly() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Avtorizatsiyadan o'ting" },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Faqat admin o'qituvchilarni boshqarishi mumkin" },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export async function POST(request: Request) {
  try {
    const authCheck = await requireAdminOnly();
    if ("error" in authCheck) return authCheck.error;

    const body = await request.json();
    const fullName = String(body.full_name || "").trim();
    const username = String(body.username || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    const password = String(body.password || "").trim();
    const groupIds: string[] = Array.isArray(body.group_ids)
      ? body.group_ids.map(String).filter(Boolean)
      : [];

    if (!fullName || !username || !password) {
      return NextResponse.json(
        { error: "Ism-familiya, login va parol majburiy" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]+$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo'lishi kerak",
        },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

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

    const email = usernameToEmail(username);
    const { data: createdUser, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username,
          role: "teacher",
        },
      });

    if (createError || !createdUser.user) {
      return NextResponse.json(
        { error: createError?.message || "O'qituvchi yaratishda xatolik" },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .insert({
        id: createdUser.user.id,
        full_name: fullName,
        username,
        role: "teacher",
        coin_balance: 0,
      })
      .select("*")
      .single();

    if (profileError) {
      await adminClient.auth.admin.deleteUser(createdUser.user.id);
      return NextResponse.json(
        { error: "Profil yaratishda xatolik: " + profileError.message },
        { status: 400 }
      );
    }

    if (groupIds.length > 0) {
      const rows = groupIds.map((gid) => ({
        group_id: gid,
        teacher_id: createdUser.user.id,
      }));
      await adminClient.from("group_teachers").insert(rows);
    }

    return NextResponse.json({ teacher: profile }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server xatoligi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
