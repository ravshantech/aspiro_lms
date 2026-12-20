"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Layers,
  ClipboardCheck,
  Wallet,
  Cake,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Gift,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStaffScope } from "@/lib/supabase/staff-scope";
import type { Group, Profile, TuitionPayment, AttendanceRecord } from "@/types/database";
import {
  formatMonthYearUz,
  formatUZS,
  getCurrentMonthYear,
  getTodayISO,
  isBirthdayToday,
} from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Profile[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord[]>([]);
  const [monthPayments, setMonthPayments] = useState<TuitionPayment[]>([]);
  const [awardedBirthdayIds, setAwardedBirthdayIds] = useState<Set<string>>(
    new Set()
  );
  const [awardingId, setAwardingId] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const currentMonth = getCurrentMonthYear();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      const todayStart = `${todayISO}T00:00:00`;
      const todayEnd = `${todayISO}T23:59:59`;
      const scope = await getStaffScope();

      const [studentsRes, groupsRes, attRes, payRes, bdayLogsRes] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
            .eq("role", "student")
            .order("full_name"),
          supabase.from("groups").select("*").order("name"),
          supabase.from("attendance").select("*").eq("date", todayISO),
          supabase
            .from("tuition_payments")
            .select("*")
            .eq("month_year", currentMonth),
          supabase
            .from("coin_logs")
            .select("student_id")
            .eq("reason", "Tug'ilgan kun")
            .gte("created_at", todayStart)
            .lte("created_at", todayEnd),
        ]);

      const allGroups = (groupsRes.data as Group[]) || [];
      const scopedGroups =
        scope?.assignedGroupIds !== null && scope?.assignedGroupIds !== undefined
          ? allGroups.filter((g) => scope.assignedGroupIds!.includes(g.id))
          : allGroups;

      setStudents((studentsRes.data as Profile[]) || []);
      setGroups(scopedGroups);
      setTodayAttendance((attRes.data as AttendanceRecord[]) || []);
      setMonthPayments((payRes.data as TuitionPayment[]) || []);
      setAwardedBirthdayIds(
        new Set((bdayLogsRes.data || []).map((r) => r.student_id))
      );
    } catch {
      showToast("Ma'lumotlarni yuklashda xatolik yuz berdi", "error");
    } finally {
      setLoading(false);
    }
  }, [todayISO, currentMonth, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const birthdayStudents = students.filter((s) =>
    isBirthdayToday(s.birth_date)
  );

  // Stats calculations
  const totalStudents = students.length;
  const totalGroups = groups.length;

  const presentOrLate = todayAttendance.filter(
    (a) => a.status === "present" || a.status === "late"
  ).length;
  const attendancePct =
    todayAttendance.length > 0
      ? Math.round((presentOrLate / todayAttendance.length) * 100)
      : 0;

  const expectedTuition = students.reduce(
    (sum, s) => sum + (s.groups?.monthly_fee ?? 0),
    0
  );
  const collectedTuition = monthPayments.reduce(
    (sum, p) => sum + (p.amount_paid ?? 0),
    0
  );
  const tuitionPct =
    expectedTuition > 0
      ? Math.min(100, Math.round((collectedTuition / expectedTuition) * 100))
      : 0;

  async function handleAwardBirthday(student: Profile) {
    if (awardedBirthdayIds.has(student.id)) return;
    setAwardingId(student.id);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Double check duplicate for today
      const { data: existing } = await supabase
        .from("coin_logs")
        .select("id")
        .eq("student_id", student.id)
        .eq("reason", "Tug'ilgan kun")
        .gte("created_at", `${todayISO}T00:00:00`)
        .lte("created_at", `${todayISO}T23:59:59`)
        .limit(1);

      if (existing && existing.length > 0) {
        setAwardedBirthdayIds((prev) => new Set(prev).add(student.id));
        showToast("Bu o'quvchiga bugun allaqachon berilgan", "info");
        return;
      }

      const { error } = await supabase.from("coin_logs").insert({
        student_id: student.id,
        amount: 20,
        reason: "Tug'ilgan kun",
        created_by: user?.id ?? null,
      });

      if (error) {
        showToast("Xatolik: " + error.message, "error");
        return;
      }

      setAwardedBirthdayIds((prev) => new Set(prev).add(student.id));
      showToast(`${student.full_name}ga +20 coin tabrik sifatida berildi!`, "success");
    } finally {
      setAwardingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Bosh sahifa</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Aspiro Academy umumiy ko&apos;rsatkichlari •{" "}
          {formatMonthYearUz(currentMonth)}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              O&apos;quvchilar
            </span>
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {totalStudents}
          </div>
          <div className="text-xs text-slate-400 mt-1">Faol o&apos;quvchilar</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              Guruhlar
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {totalGroups}
          </div>
          <div className="text-xs text-slate-400 mt-1">Jami guruhlar</div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              Bugungi davomat
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {attendancePct}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {presentOrLate} / {todayAttendance.length} belgilangan
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">
              Oylik to&apos;lov
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
            {formatUZS(collectedTuition)}
          </div>
          <div className="mt-2">
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all"
                style={{ width: `${tuitionPct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Kutilayotgan: {formatUZS(expectedTuition)} ({tuitionPct}%)
            </div>
          </div>
        </div>
      </div>

      {/* Birthday Alert Card */}
      <div className="bg-gradient-to-br from-amber-50 via-white to-rose-50 rounded-2xl p-5 border border-amber-200/80 shadow-card">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Cake className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-base">
              Tug&apos;ilgan kunlar
            </h2>
            <p className="text-xs text-slate-500">
              Bugun tug&apos;ilgan kuni bo&apos;lgan o&apos;quvchilar
            </p>
          </div>
        </div>

        {birthdayStudents.length === 0 ? (
          <p className="text-sm text-slate-500 bg-white/70 rounded-xl px-4 py-3 border border-amber-100">
            Bugun tug&apos;ilgan kuni nishonlanayotgan o&apos;quvchilar yo&apos;q.
          </p>
        ) : (
          <div className="space-y-2.5">
            {birthdayStudents.map((s) => {
              const awarded = awardedBirthdayIds.has(s.id);
              return (
                <div
                  key={s.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl p-3.5 border border-amber-200/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-amber-100 text-amber-600 shrink-0">
                      <Cake className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate">
                        {s.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.groups?.name || "Guruhsiz"} • Joriy balans:{" "}
                        <span className="font-semibold text-amber-600">
                          {s.coin_balance} coin
                        </span>
                      </div>
                    </div>
                  </div>
                  {awarded ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      +20 coin berildi
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAwardBirthday(s)}
                      disabled={awardingId === s.id}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition"
                    >
                      {awardingId === s.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      +20 coin berish
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            href: "/admin/attendance",
            title: "Davomat olish",
            desc: "Bugungi dars davomati va coinlar",
            icon: ClipboardCheck,
            color: "text-emerald-600 bg-emerald-50",
          },
          {
            href: "/admin/tuition",
            title: "Oylik to'lovlar",
            desc: "To'lov holati va 10-sana bonusi",
            icon: Wallet,
            color: "text-amber-600 bg-amber-50",
          },
          {
            href: "/admin/rewards",
            title: "Sovg'alar do'koni",
            desc: "Sovg'a qo'shish va topshirish",
            icon: Gift,
            color: "text-rose-600 bg-rose-50",
          },
          {
            href: "/admin/students",
            title: "O'quvchilar & Guruhlar",
            desc: "Yangi o'quvchi yaratish va guruhlar",
            icon: Users,
            color: "text-brand-600 bg-brand-50",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card hover:border-brand-300 hover:shadow-md transition flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-sm truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {item.desc}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition shrink-0" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
