"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarDays,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AttendanceRecord, CoinLog } from "@/types/database";
import {
  formatDateTimeUz,
  formatDateUz,
  formatMonthYearUz,
  getCurrentMonthYear,
} from "@/lib/utils";
import { CoinIcon } from "@/components/CoinIcon";

export default function StudentHistoryPage() {
  const [tab, setTab] = useState<"coins" | "attendance">("coins");
  const [coinLogs, setCoinLogs] = useState<CoinLog[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthYear());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const [logsRes, attRes] = await Promise.all([
          supabase
            .from("coin_logs")
            .select("*")
            .eq("student_id", user.id)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("attendance")
            .select("*")
            .eq("student_id", user.id)
            .order("date", { ascending: false }),
        ]);

        setCoinLogs((logsRes.data as CoinLog[]) || []);
        setAttendance((attRes.data as AttendanceRecord[]) || []);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const totalEarned = coinLogs
    .filter((l) => l.amount > 0)
    .reduce((sum, l) => sum + l.amount, 0);

  const monthAttendance = attendance.filter((a) =>
    a.date.startsWith(selectedMonth)
  );
  const presentCount = monthAttendance.filter(
    (a) => a.status === "present"
  ).length;
  const lateCount = monthAttendance.filter((a) => a.status === "late").length;
  const absentCount = monthAttendance.filter(
    (a) => a.status === "absent"
  ).length;
  const attendancePct =
    monthAttendance.length > 0
      ? Math.round(((presentCount + lateCount) / monthAttendance.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-5 text-white shadow-lg shadow-teal-600/20 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-100 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Mening natijalarim
            </div>
            <h1 className="text-2xl font-extrabold mt-0.5">Tarix</h1>
          </div>
          <div className="text-right bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl px-3.5 py-2">
            <div className="text-[10px] font-semibold text-emerald-100 uppercase">
              {tab === "coins" ? "Jami yig'ilgan" : "Oylik davomat"}
            </div>
            <div className="text-lg font-extrabold leading-tight tabular-nums inline-flex items-center gap-1.5">
              {tab === "coins" ? (
                <>
                  +{totalEarned} <CoinIcon className="w-5 h-5" />
                </>
              ) : (
                `${attendancePct}%`
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-slate-200/80 shadow-card">
        <button
          onClick={() => setTab("coins")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            tab === "coins"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <CoinIcon className="w-5 h-5" />
          Coin tarixi
        </button>
        <button
          onClick={() => setTab("attendance")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            tab === "attendance"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Davomat
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20 text-brand-500">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : tab === "coins" ? (
        coinLogs.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
            Hozircha coin harakatlari mavjud emas.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card divide-y divide-slate-100">
            {coinLogs.map((log) => {
              const positive = log.amount >= 0;
              return (
                <div
                  key={log.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-xl flex items-center justify-center shrink-0 ${
                        positive
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {positive ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 leading-snug">
                        {log.reason}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeUz(log.created_at)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 tabular-nums inline-flex items-center gap-1.5 ${
                      positive
                        ? "bg-emerald-950 text-emerald-300"
                        : "bg-rose-950 text-rose-300"
                    }`}
                  >
                    {positive ? `+${log.amount}` : log.amount}{" "}
                    <CoinIcon className="w-4 h-4" />
                  </span>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Month Picker */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-card flex items-center justify-between gap-3">
            <span className="text-xs font-extrabold text-slate-700">
              {formatMonthYearUz(selectedMonth)}
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 outline-none focus:border-brand-500"
            />
          </div>

          {/* Attendance Summary Pills */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3 text-center">
              <div className="text-xl font-extrabold text-emerald-700 tabular-nums">
                {presentCount}
              </div>
              <div className="text-[11px] font-bold text-emerald-700">Keldi</div>
            </div>
            <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3 text-center">
              <div className="text-xl font-extrabold text-amber-700 tabular-nums">
                {lateCount}
              </div>
              <div className="text-[11px] font-bold text-amber-700">
                Kechikdi
              </div>
            </div>
            <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-3 text-center">
              <div className="text-xl font-extrabold text-rose-700 tabular-nums">
                {absentCount}
              </div>
              <div className="text-[11px] font-bold text-rose-700">Kelmadi</div>
            </div>
          </div>

          {/* Attendance Day List */}
          {monthAttendance.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
              Bu oyda davomat yozuvlari yo&apos;q.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card divide-y divide-slate-100">
              {monthAttendance.map((rec) => {
                const isPresent = rec.status === "present";
                const isLate = rec.status === "late";
                return (
                  <div
                    key={rec.id}
                    className="p-3.5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-1.5 rounded-lg ${
                          isPresent
                            ? "bg-emerald-50 text-emerald-600"
                            : isLate
                            ? "bg-amber-50 text-amber-600"
                            : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {isPresent ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : isLate ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-sm font-bold text-slate-800">
                        {formatDateUz(rec.date)}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        isPresent
                          ? "bg-emerald-100 text-emerald-700"
                          : isLate
                          ? "bg-amber-100 text-amber-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {isPresent
                        ? "Keldi"
                        : isLate
                        ? "Kechikdi"
                        : "Kelmadi"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
