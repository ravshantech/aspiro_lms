"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Sparkles,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStaffScope } from "@/lib/supabase/staff-scope";
import type { Group, PaymentStatus, Profile, TuitionPayment } from "@/types/database";
import {
  formatDateUz,
  formatMonthYearUz,
  formatUZS,
  getCurrentMonthYear,
  getTodayISO,
} from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";

export default function AdminTuitionPage() {
  const { showToast } = useToast();
  const [monthYear, setMonthYear] = useState(getCurrentMonthYear());
  const [selectedGroupId, setSelectedGroupId] = useState("all");
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [paymentsMap, setPaymentsMap] = useState<Record<string, TuitionPayment>>({});
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [dateDrafts, setDateDrafts] = useState<Record<string, string>>({});
  const [earlyBonusAwarded, setEarlyBonusAwarded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const bonusReason = `10-sanagacha oylik to'lov qildi (${monthYear})`;

      const [scope, groupsRes, studentsRes, paymentsRes, bonusLogsRes] = await Promise.all([
        getStaffScope(),
        supabase.from("groups").select("*").order("name"),
        supabase
          .from("profiles")
          .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
          .eq("role", "student")
          .order("full_name"),
        supabase
          .from("tuition_payments")
          .select("*")
          .eq("month_year", monthYear),
        supabase
          .from("coin_logs")
          .select("student_id")
          .eq("reason", bonusReason),
      ]);

      const allGroups = (groupsRes.data as Group[]) || [];
      const scopedGroups =
        scope?.assignedGroupIds !== null && scope?.assignedGroupIds !== undefined
          ? allGroups.filter((g) => scope.assignedGroupIds!.includes(g.id))
          : allGroups;
      setGroups(scopedGroups);
      const sList = (studentsRes.data as Profile[]) || [];
      setStudents(sList);

      const pMap: Record<string, TuitionPayment> = {};
      const drafts: Record<string, string> = {};
      const dates: Record<string, string> = {};
      ((paymentsRes.data as TuitionPayment[]) || []).forEach((p) => {
        pMap[p.student_id] = p;
        drafts[p.student_id] = String(p.amount_paid);
        if (p.paid_at) {
          dates[p.student_id] = p.paid_at.slice(0, 10);
        }
      });
      setPaymentsMap(pMap);
      setAmountDrafts(drafts);
      setDateDrafts(dates);
      setEarlyBonusAwarded(
        new Set((bonusLogsRes.data || []).map((l) => l.student_id))
      );
    } catch {
      showToast("To'lov ma'lumotlarini yuklashda xatolik", "error");
    } finally {
      setLoading(false);
    }
  }, [monthYear, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents =
    selectedGroupId === "all"
      ? students
      : students.filter((s) => s.group_id === selectedGroupId);

  const totalExpected = filteredStudents.reduce(
    (sum, s) => sum + (s.groups?.monthly_fee ?? 0),
    0
  );
  const totalCollected = filteredStudents.reduce(
    (sum, s) => sum + (paymentsMap[s.id]?.amount_paid ?? 0),
    0
  );
  const unpaidCount = filteredStudents.filter((s) => {
    const st = paymentsMap[s.id]?.status ?? "unpaid";
    return st === "unpaid";
  }).length;

  function isEligibleForEarlyBonus(paidDateISO: string): boolean {
    const [y, m, d] = paidDateISO.split("-").map(Number);
    if (!y || !m || !d) return false;
    const paidMonth = `${y}-${String(m).padStart(2, "0")}`;
    if (paidMonth < monthYear) return true;
    if (paidMonth === monthYear && d <= 10) return true;
    return false;
  }

  async function awardEarlyTuitionBonus(student: Profile) {
    if (earlyBonusAwarded.has(student.id)) return;
    const supabase = createClient();
    const bonusReason = `10-sanagacha oylik to'lov qildi (${monthYear})`;

    const { data: existing } = await supabase
      .from("coin_logs")
      .select("id")
      .eq("student_id", student.id)
      .eq("reason", bonusReason)
      .limit(1);

    if (existing && existing.length > 0) {
      setEarlyBonusAwarded((prev) => new Set(prev).add(student.id));
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.from("coin_logs").insert({
      student_id: student.id,
      amount: 15,
      reason: bonusReason,
      created_by: user?.id ?? null,
    });

    if (!error) {
      setEarlyBonusAwarded((prev) => new Set(prev).add(student.id));
      showToast(
        `${student.full_name}ga 10-sanagacha to'lov uchun +15 coin berildi!`,
        "success"
      );
    }
  }

  async function savePayment(
    student: Profile,
    status: PaymentStatus,
    overrideAmount?: number,
    overrideDate?: string
  ) {
    setSavingId(student.id);
    const supabase = createClient();
    const groupFee = student.groups?.monthly_fee ?? 0;

    let amountPaid =
      overrideAmount !== undefined
        ? overrideAmount
        : parseInt(amountDrafts[student.id] || "0", 10) || 0;

    if (status === "paid" && overrideAmount === undefined) {
      amountPaid = amountPaid > 0 ? amountPaid : groupFee;
    } else if (status === "unpaid") {
      amountPaid = 0;
    }

    const chosenDate =
      overrideDate || dateDrafts[student.id] || getTodayISO();

    try {
      const payload = {
        student_id: student.id,
        month_year: monthYear,
        amount_paid: amountPaid,
        status,
        paid_at: status === "unpaid" ? null : `${chosenDate}T12:00:00.000Z`,
      };

      const { data, error } = await supabase
        .from("tuition_payments")
        .upsert(payload, { onConflict: "student_id,month_year" })
        .select("*")
        .single();

      if (error) {
        showToast("To'lovni saqlashda xatolik: " + error.message, "error");
        return;
      }

      setPaymentsMap((prev) => ({
        ...prev,
        [student.id]: data as TuitionPayment,
      }));
      setAmountDrafts((prev) => ({
        ...prev,
        [student.id]: String(amountPaid),
      }));
      setDateDrafts((prev) => ({
        ...prev,
        [student.id]: status === "unpaid" ? "" : chosenDate,
      }));

      showToast(`${student.full_name}: to'lov holati saqlandi`, "success");

      // Auto-coin if marked Paid on or before 10th of the month
      if (status === "paid" && isEligibleForEarlyBonus(chosenDate)) {
        await awardEarlyTuitionBonus(student);
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Oylik to&apos;lovlar
        </h1>
        <p className="text-sm text-slate-500">
          {formatMonthYearUz(monthYear)} • 10-sanagacha to&apos;liq to&apos;laganlarga
          avtomatik +15 coin
        </p>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card">
          <div className="text-xs font-semibold text-slate-500">Kutilayotgan</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {formatUZS(totalExpected)}
          </div>
        </div>
        <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200/80 shadow-card">
          <div className="text-xs font-semibold text-emerald-700">Yig&apos;ilgan</div>
          <div className="text-xl font-extrabold text-emerald-800 mt-1">
            {formatUZS(totalCollected)}
          </div>
        </div>
        <div className="bg-rose-50 rounded-2xl p-4 border border-rose-200/80 shadow-card">
          <div className="text-xs font-semibold text-rose-700">To&apos;lamaganlar</div>
          <div className="text-xl font-extrabold text-rose-800 mt-1">
            {unpaidCount} ta o&apos;quvchi
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Oy / Yil
          </label>
          <input
            type="month"
            value={monthYear}
            onChange={(e) => setMonthYear(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-semibold text-slate-900"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
            <Users className="w-3.5 h-3.5" />
            Guruh
          </label>
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-semibold text-slate-900"
          >
            <option value="all">Barcha guruhlar</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({formatUZS(g.monthly_fee)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Student Tuition List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
          O&apos;quvchilar topilmadi.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStudents.map((student) => {
            const payment = paymentsMap[student.id];
            const status: PaymentStatus = payment?.status ?? "unpaid";
            const fee = student.groups?.monthly_fee ?? 0;
            const draft =
              amountDrafts[student.id] !== undefined
                ? amountDrafts[student.id]
                : String(payment?.amount_paid ?? 0);
            const hasBonus = earlyBonusAwarded.has(student.id);
            const isSaving = savingId === student.id;

            return (
              <div
                key={student.id}
                className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      {student.full_name}
                      {hasBonus && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-bold">
                          <Sparkles className="w-3 h-3" />
                          +15 coin
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{student.groups?.name || "Guruhsiz"}</span>
                      <span>•</span>
                      <span>
                        Oylik:{" "}
                        <span className="font-semibold text-slate-700">
                          {formatUZS(fee)}
                        </span>
                      </span>
                      {payment?.paid_at && (
                        <>
                          <span>•</span>
                          <span className="text-slate-400">
                            To&apos;langan: {formatDateUz(payment.paid_at)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Status Toggles */}
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={isSaving}
                      onClick={() => savePayment(student, "paid", fee)}
                      className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                        status === "paid"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      To&apos;ladi
                    </button>

                    <button
                      disabled={isSaving}
                      onClick={() => savePayment(student, "partial")}
                      className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                        status === "partial"
                          ? "bg-amber-500 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Qisman
                    </button>

                    <button
                      disabled={isSaving}
                      onClick={() => savePayment(student, "unpaid", 0)}
                      className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                        status === "unpaid"
                          ? "bg-rose-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      To&apos;lamadi
                    </button>
                  </div>
                </div>

                {/* Editable Amount + Subtle Payment Date + Optional Manual Early Bonus */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 flex-1 min-w-[200px]">
                    <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={draft}
                      onChange={(e) =>
                        setAmountDrafts((prev) => ({
                          ...prev,
                          [student.id]: e.target.value,
                        }))
                      }
                      placeholder="To'langan summa (UZS)"
                      className="flex-1 min-w-[110px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-xs font-bold text-slate-900"
                    />
                    <input
                      type="date"
                      value={dateDrafts[student.id] || ""}
                      onChange={(e) =>
                        setDateDrafts((prev) => ({
                          ...prev,
                          [student.id]: e.target.value,
                        }))
                      }
                      title="To'lov sanasi"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-xs font-medium text-slate-500"
                    />
                    <button
                      disabled={isSaving}
                      onClick={() => {
                        const val = parseInt(draft || "0", 10) || 0;
                        const inferred: PaymentStatus =
                          val <= 0
                            ? "unpaid"
                            : fee > 0 && val >= fee
                            ? "paid"
                            : "partial";
                        savePayment(student, inferred, val);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Saqlash
                    </button>
                  </div>

                  {status === "paid" && !hasBonus && (
                    <button
                      onClick={() => awardEarlyTuitionBonus(student)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      +15 coin (10-sana)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
