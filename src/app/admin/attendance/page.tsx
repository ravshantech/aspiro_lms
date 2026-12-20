"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Clock,
  X,
  CheckSquare,
  Square,
  Loader2,
  Calendar,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStaffScope } from "@/lib/supabase/staff-scope";
import type { AttendanceRecord, AttendanceStatus, Group, Profile } from "@/types/database";
import { formatDateUz, getInitials, getTodayISO } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";
import { CoinModal } from "@/components/admin/CoinModal";

export default function AdminAttendancePage() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [date, setDate] = useState<string>(getTodayISO());
  const [students, setStudents] = useState<Profile[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Multi-select mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [coinModalStudents, setCoinModalStudents] = useState<
    { id: string; full_name: string }[]
  >([]);
  const [coinModalOpen, setCoinModalOpen] = useState(false);

  // Load groups on mount (scoped for teachers)
  useEffect(() => {
    async function loadGroups() {
      const supabase = createClient();
      const [scope, { data }] = await Promise.all([
        getStaffScope(),
        supabase.from("groups").select("*").order("name"),
      ]);
      const all = (data as Group[]) || [];
      const list =
        scope?.assignedGroupIds !== null && scope?.assignedGroupIds !== undefined
          ? all.filter((g) => scope.assignedGroupIds!.includes(g.id))
          : all;
      setGroups(list);
      if (list.length > 0) {
        setSelectedGroupId(list[0].id);
      } else {
        setLoading(false);
      }
    }
    loadGroups();
  }, []);

  const loadGroupData = useCallback(async () => {
    if (!selectedGroupId) return;
    setLoading(true);
    try {
      const supabase = createClient();

      const [studentsRes, attRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("role", "student")
          .eq("group_id", selectedGroupId)
          .order("full_name"),
        supabase
          .from("attendance")
          .select("*")
          .eq("group_id", selectedGroupId)
          .eq("date", date),
      ]);

      setStudents((studentsRes.data as Profile[]) || []);
      const map: Record<string, AttendanceStatus> = {};
      ((attRes.data as AttendanceRecord[]) || []).forEach((rec) => {
        map[rec.student_id] = rec.status;
      });
      setAttendanceMap(map);
      setSelectedIds(new Set());
    } catch {
      showToast("Davomat ma'lumotlarini yuklashda xatolik", "error");
    } finally {
      setLoading(false);
    }
  }, [selectedGroupId, date, showToast]);

  useEffect(() => {
    loadGroupData();
  }, [loadGroupData]);

  async function handleSetStatus(student: Profile, newStatus: AttendanceStatus) {
    const prevStatus = attendanceMap[student.id];
    if (prevStatus === newStatus) return;

    setSavingId(student.id);
    const supabase = createClient();
    const attendanceReason = `Darsga kelgani uchun (${formatDateUz(date)})`;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Upsert attendance
      const { error: attError } = await supabase.from("attendance").upsert(
        {
          student_id: student.id,
          group_id: selectedGroupId,
          date,
          status: newStatus,
        },
        { onConflict: "student_id,date" }
      );

      if (attError) {
        showToast("Davomat saqlashda xatolik: " + attError.message, "error");
        return;
      }

      let balanceDelta = 0;

      // Auto-coin logic:
      // 1) Marking 'present' -> award +1 coin once per student per date
      if (newStatus === "present") {
        const { data: existingLog } = await supabase
          .from("coin_logs")
          .select("id")
          .eq("student_id", student.id)
          .eq("reason", attendanceReason)
          .limit(1);

        if (!existingLog || existingLog.length === 0) {
          const { error: coinErr } = await supabase.from("coin_logs").insert({
            student_id: student.id,
            amount: 1,
            reason: attendanceReason,
            created_by: user?.id ?? null,
          });
          if (!coinErr) {
            balanceDelta = 1;
            showToast(`${student.full_name}: Keldi (+1 coin)`, "success");
          }
        }
      }

      // 2) Changing from 'present' to 'absent' (or 'late') -> reverse that day's attendance coin
      if (prevStatus === "present" && newStatus !== "present") {
        const { data: existingLogs } = await supabase
          .from("coin_logs")
          .select("id, amount")
          .eq("student_id", student.id)
          .eq("reason", attendanceReason);

        if (existingLogs && existingLogs.length > 0) {
          const ids = existingLogs.map((l) => l.id);
          const { error: delErr } = await supabase
            .from("coin_logs")
            .delete()
            .in("id", ids);
          if (!delErr) {
            balanceDelta = -existingLogs.reduce((s, l) => s + l.amount, 0);
            showToast(
              `${student.full_name}: Davomat coini bekor qilindi (-1 coin)`,
              "info"
            );
          }
        }
      }

      setAttendanceMap((prev) => ({ ...prev, [student.id]: newStatus }));
      if (balanceDelta !== 0) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id
              ? { ...s, coin_balance: s.coin_balance + balanceDelta }
              : s
          )
        );
      }
    } finally {
      setSavingId(null);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === students.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(students.map((s) => s.id)));
    }
  }

  function openBulkCoinModal() {
    const chosen = students
      .filter((s) => selectedIds.has(s.id))
      .map((s) => ({ id: s.id, full_name: s.full_name }));
    if (chosen.length === 0) {
      showToast("Avval o'quvchilarni tanlang", "info");
      return;
    }
    setCoinModalStudents(chosen);
    setCoinModalOpen(true);
  }

  function openSingleCoinModal(student: Profile) {
    setCoinModalStudents([{ id: student.id, full_name: student.full_name }]);
    setCoinModalOpen(true);
  }

  const presentCount = Object.values(attendanceMap).filter(
    (s) => s === "present"
  ).length;
  const lateCount = Object.values(attendanceMap).filter(
    (s) => s === "late"
  ).length;
  const absentCount = Object.values(attendanceMap).filter(
    (s) => s === "absent"
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Davomat</h1>
          <p className="text-sm text-slate-500">
            Keldi tugmasi avtomatik +1 coin beradi
          </p>
        </div>
        <button
          onClick={() => {
            setSelectMode((v) => !v);
            setSelectedIds(new Set());
          }}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
            selectMode
              ? "bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-600/20"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          {selectMode ? "Tanlashni yopish" : "Ko'p tanlash (Coin)"}
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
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
            {groups.length === 0 ? (
              <option value="">Guruhlar mavjud emas</option>
            ) : (
              groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} {g.schedule_days ? `(${g.schedule_days})` : ""}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Sana
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-semibold text-slate-900"
          />
        </div>
      </div>

      {/* Mini Summary + Select All */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700">
            Keldi: {presentCount}
          </span>
          <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-700">
            Kechikdi: {lateCount}
          </span>
          <span className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-700">
            Kelmadi: {absentCount}
          </span>
        </div>

        {selectMode && students.length > 0 && (
          <button
            onClick={toggleSelectAll}
            className="text-xs font-bold text-brand-600 hover:text-brand-700 px-3 py-1.5 rounded-lg bg-brand-50"
          >
            {selectedIds.size === students.length
              ? "Barchasini bekor qilish"
              : `Barchasini tanlash (${students.length})`}
          </button>
        )}
      </div>

      {/* Student List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
          Bu guruhda hozircha o&apos;quvchilar yo&apos;q.
        </div>
      ) : (
        <div className="space-y-2.5">
          {students.map((student) => {
            const status = attendanceMap[student.id];
            const isSelected = selectedIds.has(student.id);
            const isSaving = savingId === student.id;

            return (
              <div
                key={student.id}
                className={`bg-white rounded-2xl p-3.5 sm:p-4 border shadow-card transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isSelected
                    ? "border-brand-400 ring-2 ring-brand-500/15"
                    : "border-slate-200/80"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {selectMode && (
                    <button
                      onClick={() => toggleSelect(student.id)}
                      className="text-brand-600 shrink-0"
                      aria-label="Tanlash"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                  )}
                  <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(student.full_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">
                      {student.full_name}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>@{student.username}</span>
                      <span>•</span>
                      <span className="font-bold text-amber-600">
                        {student.coin_balance} coin
                      </span>
                    </div>
                  </div>
                </div>

                {/* Attendance buttons + single coin */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    disabled={isSaving}
                    onClick={() => handleSetStatus(student, "present")}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                      status === "present"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Keldi
                  </button>

                  <button
                    disabled={isSaving}
                    onClick={() => handleSetStatus(student, "late")}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                      status === "late"
                        ? "bg-amber-500 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Kechikdi
                  </button>

                  <button
                    disabled={isSaving}
                    onClick={() => handleSetStatus(student, "absent")}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition ${
                      status === "absent"
                        ? "bg-rose-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    Kelmadi
                  </button>

                  <button
                    onClick={() => openSingleCoinModal(student)}
                    className="p-2 rounded-xl bg-amber-50 text-amber-600 hover:bg-amber-100 transition shrink-0"
                    title="Coin qo'shish"
                  >
                    <span className="text-base leading-none" aria-hidden="true">🪙</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bulk Coin Action Bar */}
      {selectMode && selectedIds.size > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 lg:left-72 lg:right-8 z-30 flex justify-center pointer-events-none">
          <button
            onClick={openBulkCoinModal}
            className="pointer-events-auto inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-xl shadow-amber-500/30 transition active:scale-95"
          >
            <span className="text-lg leading-none" aria-hidden="true">🪙</span>
            Coin qo&apos;shish ({selectedIds.size} ta o&apos;quvchi)
          </button>
        </div>
      )}

      <CoinModal
        open={coinModalOpen}
        onClose={() => setCoinModalOpen(false)}
        students={coinModalStudents}
        date={date}
        onSuccess={() => {
          loadGroupData();
          setSelectMode(false);
          setSelectedIds(new Set());
        }}
      />
    </div>
  );
}
