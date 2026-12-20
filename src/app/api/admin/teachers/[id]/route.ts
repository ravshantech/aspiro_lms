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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireAdminOnly();
    if ("error" in authCheck) return authCheck.error;

    const { id } = await context.params;
    const body = await request.json();
    const adminClient = createAdminClient();

    const updates: Record<string, unknown> = {};
    if (body.full_name !== undefined) {
      updates.full_name = String(body.full_name).trim();
    }

    const authUpdates: { email?: string; password?: string } = {};
    if (body.username !== undefined) {
      const cleanUsername = String(body.username)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "");
      if (!/^[a-z0-9._-]+$/.test(cleanUsername)) {
        return NextResponse.json(
          {
            error:
              "Login faqat lotin harflari, raqamlar va . _ - belgilaridan iborat bo'lishi kerak",
          },
          { status: 400 }
        );
      }
      updates.username = cleanUsername;
      authUpdates.email = usernameToEmail(cleanUsername);
    }

    if (body.password && String(body.password).trim().length > 0) {
      const pwd = String(body.password).trim();
      if (pwd.length < 6) {
        return NextResponse.json(
          { error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" },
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
      const { error: profErr } = await adminClient
        .from("profiles")
        .update(updates)
        .eq("id", id)
        .eq("role", "teacher");
      if (profErr) {
        return NextResponse.json(
          { error: "Profilni yangilashda xatolik: " + profErr.message },
          { status: 400 }
        );
      }
    }

    // Replace allocated groups if group_ids array was provided
    if (Array.isArray(body.group_ids)) {
      const groupIds: string[] = body.group_ids.map(String).filter(Boolean);
      await adminClient.from("group_teachers").delete().eq("teacher_id", id);
      if (groupIds.length > 0) {
        const rows = groupIds.map((gid) => ({
          group_id: gid,
          teacher_id: id,
        }));
        const { error: gtErr } = await adminClient
          .from("group_teachers")
          .insert(rows);
        if (gtErr) {
          return NextResponse.json(
            { error: "Guruhlarni biriktirishda xatolik: " + gtErr.message },
            { status: 400 }
          );
        }
      }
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
    const authCheck = await requireAdminOnly();
    if ("error" in authCheck) return authCheck.error;

    const { id } = await context.params;
    const adminClient = createAdminClient();

    const { error } = await adminClient.auth.admin.deleteUser(id);
    if (error) {
      return NextResponse.json(
        { error: "O'qituvchini o'chirishda xatolik: " + error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server xatoligi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
