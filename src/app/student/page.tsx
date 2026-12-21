"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Award,
  CalendarCheck2,
  Sparkles,
  ArrowRight,
  Loader2,
  TrendingUp,
  TrendingDown,
  Flame,
  Target,
  Gift,
  CheckCircle2,
  Quote,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { CoinLog, LeaderboardEntry, Profile, Reward } from "@/types/database";
import {
  formatDateTimeUz,
  formatMonthYearUz,
  getCurrentMonthYear,
} from "@/lib/utils";
import {
  getDailyMotivation,
  getLevelProgress,
  getStudentLevel,
} from "@/lib/levels";
import { CoinIcon } from "@/components/CoinIcon";

export default function StudentHomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [groupRank, setGroupRank] = useState<{ rank: number; total: number }>({
    rank: 0,
    total: 0,
  });
  const [academyRank, setAcademyRank] = useState<{
    rank: number;
    total: number;
  }>({ rank: 0, total: 0 });
  const [monthlyAttendance, setMonthlyAttendance] = useState(0);
  const [recentLogs, setRecentLogs] = useState<CoinLog[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [loading, setLoading] = useState(true);

  const currentMonth = getCurrentMonthYear();

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const monthStart = `${currentMonth}-01`;

      const [profileRes, lbRes, attRes, logsRes, rewardsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
          .eq("id", user.id)
          .single(),
        supabase.rpc("get_leaderboard"),
        supabase
          .from("attendance")
          .select("status")
          .eq("student_id", user.id)
          .gte("date", monthStart)
          .in("status", ["present", "late"]),
        supabase
          .from("coin_logs")
          .select("*")
          .eq("student_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("rewards")
          .select("*")
          .eq("is_active", true)
          .gt("stock_count", 0)
          .order("cost_coins", { ascending: true }),
      ]);

      const prof = profileRes.data as Profile | null;
      setProfile(prof);

      const lb = (lbRes.data as LeaderboardEntry[]) || [];
      const acIdx = lb.findIndex((entry) => entry.id === user.id);
      setAcademyRank({
        rank: acIdx >= 0 ? acIdx + 1 : 0,
        total: lb.length,
      });

      if (prof?.group_id) {
        const groupLb = lb.filter((e) => e.group_id === prof.group_id);
        const grpIdx = groupLb.findIndex((e) => e.id === user.id);
        setGroupRank({
          rank: grpIdx >= 0 ? grpIdx + 1 : 0,
          total: groupLb.length,
        });
      }

      setMonthlyAttendance(attRes.data?.length ?? 0);
      setRecentLogs((logsRes.data as CoinLog[]) || []);
      setRewards((rewardsRes.data as Reward[]) || []);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Supabase Realtime sync for student's coin_balance and coin_logs
  useEffect(() => {
    if (!profile?.id) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`student-realtime-${profile.id}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${profile.id}`,
        },
        (payload) => {
          const updated = payload.new as Profile;
          setProfile((prev) =>
            prev ? { ...prev, coin_balance: updated.coin_balance } : prev
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "coin_logs",
          filter: `student_id=eq.${profile.id}`,
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id, loadData]);

  if (loading) {
    return (
      <div className="flex justify-center py-24 text-brand-500">
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
    );
  }

  const balance = profile?.coin_balance ?? 0;
  const level = getStudentLevel(balance);
  const levelPct = getLevelProgress(balance, level);
  const coinsToNextLevel =
    level.nextCoins !== null ? Math.max(0, level.nextCoins - balance) : 0;

  // Pick next motivating reward goal: closest unaffordable, or best affordable
  const nextGoalReward =
    rewards.find((r) => r.cost_coins > balance) ||
    rewards[rewards.length - 1] ||
    null;
  const affordableCount = rewards.filter((r) => balance >= r.cost_coins).length;

  return (
    <div className="space-y-5">
      {/* Greeting + Group Pill */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-100/80 text-indigo-700 text-[11px] font-bold">
            <Flame className="w-3.5 h-3.5" />
            {profile?.groups?.name || "Aspiro Academy"}
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
            Salom, {(profile?.full_name || "O'quvchi").split(" ")[0]}!
          </h1>
        </div>
      </div>

      {/* Hero Gamified Coin & Level Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-xl shadow-indigo-600/25">
        {/* Decorative ambient glow */}
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-amber-300/25 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-44 h-44 rounded-full bg-cyan-300/25 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold backdrop-blur-sm ${level.badgeClass}`}
              >
                <Sparkles className="w-3 h-3" />
                {level.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                Jonli
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-5xl font-extrabold tracking-tight tabular-nums">
                {balance}
              </span>
              <span className="text-lg font-bold text-amber-200">coin</span>
            </div>
          </div>

          <div className="w-16 h-16 rounded-2xl bg-slate-950/35 backdrop-blur-md border border-amber-300/40 flex items-center justify-center shadow-lg animate-float-slow shrink-0 p-1.5">
            <CoinIcon className="w-12 h-12 ring-2 ring-amber-300/60" />
          </div>
        </div>

        {/* XP / Level Progress Bar */}
        <div className="relative z-10 mt-5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-white/90 mb-1.5">
            {level.nextName ? (
              <>
                <span>Keyingi daraja: {level.nextName}</span>
                <span className="font-bold text-amber-200 inline-flex items-center gap-1">
                  yana {coinsToNextLevel} <CoinIcon className="w-4 h-4" />
                </span>
              </>
            ) : (
              <>
                <span>Eng yuqori darajaga yetdingiz!</span>
                <span className="font-bold text-amber-200">100%</span>
              </>
            )}
          </div>
          <div className="h-2.5 w-full bg-black/20 rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${level.barClass}`}
              style={{ width: `${Math.max(8, levelPct)}%` }}
            />
          </div>
        </div>

        {/* Footer Action */}
        <div className="relative z-10 mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between text-xs">
          <span className="text-indigo-100 font-medium">
            {affordableCount > 0
              ? `${affordableCount} ta sovg'a sizni kutmoqda`
              : "Har bir darsda coin yig'ing"}
          </span>
          <Link
            href="/student/rewards"
            className="inline-flex items-center gap-1 font-bold text-amber-200 hover:text-white transition"
          >
            Sovg&apos;alar
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <Link
          href="/student/leaderboard"
          className="bg-white rounded-2xl p-3.5 border border-amber-100 shadow-card hover:shadow-md hover:-translate-y-0.5 transition text-center"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-100/80 text-amber-600 flex items-center justify-center mx-auto mb-2">
            <Trophy className="w-4 h-4" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 leading-none tabular-nums">
            {groupRank.rank > 0 ? `#${groupRank.rank}` : "—"}
          </div>
          <div className="text-[11px] font-bold text-slate-600 mt-1.5 leading-tight">
            Guruhdagi o&apos;rin
          </div>
          {groupRank.total > 0 && (
            <div className="text-[10px] font-medium text-slate-400 mt-0.5">
              {groupRank.total} tadan
            </div>
          )}
        </Link>

        <Link
          href="/student/leaderboard"
          className="bg-white rounded-2xl p-3.5 border border-indigo-100 shadow-card hover:shadow-md hover:-translate-y-0.5 transition text-center"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-100/80 text-indigo-600 flex items-center justify-center mx-auto mb-2">
            <Award className="w-4 h-4" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 leading-none tabular-nums">
            {academyRank.rank > 0 ? `#${academyRank.rank}` : "—"}
          </div>
          <div className="text-[11px] font-bold text-slate-600 mt-1.5 leading-tight">
            Akademiya
          </div>
          {academyRank.total > 0 && (
            <div className="text-[10px] font-medium text-slate-400 mt-0.5">
              {academyRank.total} tadan
            </div>
          )}
        </Link>

        <Link
          href="/student/history"
          className="bg-white rounded-2xl p-3.5 border border-emerald-100 shadow-card hover:shadow-md hover:-translate-y-0.5 transition text-center"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-100/80 text-emerald-600 flex items-center justify-center mx-auto mb-2">
            <CalendarCheck2 className="w-4 h-4" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 leading-none tabular-nums">
            {monthlyAttendance}
          </div>
          <div className="text-[11px] font-bold text-slate-600 mt-1.5 leading-tight">
            Oylik davomat
          </div>
          <div className="text-[10px] font-medium text-slate-400 mt-0.5 truncate">
            {formatMonthYearUz(currentMonth)}
          </div>
        </Link>
      </div>

      {/* Next Reward Goal Teaser */}
      {nextGoalReward && (
        <Link
          href="/student/rewards"
          className="block bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card hover:border-indigo-200 hover:shadow-md transition"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-fuchsia-100 text-fuchsia-600">
                <Target className="w-4 h-4" />
              </div>
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                Keyingi maqsadingiz
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white p-1 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200/70">
              {nextGoalReward.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={nextGoalReward.image_url}
                  alt={nextGoalReward.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Gift className="w-6 h-6 text-slate-400" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-slate-900 text-sm truncate">
                  {nextGoalReward.title}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-extrabold shrink-0 inline-flex items-center gap-1">
                  {nextGoalReward.cost_coins} <CoinIcon className="w-4 h-4" />
                </span>
              </div>

              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full transition-all ${
                    balance >= nextGoalReward.cost_coins
                      ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                      : "bg-gradient-to-r from-indigo-500 to-fuchsia-500"
                  }`}
                  style={{
                    width: `${
                      nextGoalReward.cost_coins > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (balance / nextGoalReward.cost_coins) * 100
                            )
                          )
                        : 100
                    }%`,
                  }}
                />
              </div>

              <div className="mt-1.5 text-[11px] font-semibold">
                {balance >= nextGoalReward.cost_coins ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Olishingiz mumkin! Ustozingizga murojaat qiling
                  </span>
                ) : (
                  <span className="text-slate-500">
                    Yana{" "}
                    <strong className="text-indigo-700 inline-flex items-center gap-1 align-middle">
                      {nextGoalReward.cost_coins - balance} <CoinIcon className="w-4 h-4" />
                    </strong>{" "}
                    qoldi — davom eting!
                  </span>
                )}
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* Daily Motivation Card */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/60 to-rose-50/60 border border-amber-200/70 p-4 flex items-start gap-3">
        <div className="p-2 rounded-xl bg-amber-100 text-amber-600 shrink-0">
          <Quote className="w-4 h-4" />
        </div>
        <div>
          <div className="text-[11px] font-extrabold text-amber-700 uppercase tracking-wider">
            Kun ilhomi
          </div>
          <p className="text-xs font-semibold text-slate-700 mt-0.5 leading-relaxed">
            {getDailyMotivation()}
          </p>
        </div>
      </div>

      {/* Recent Coin Activity */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-extrabold text-slate-900 text-sm">
            Oxirgi yutuqlar
          </h2>
          <Link
            href="/student/history"
            className="text-xs font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-0.5"
          >
            Barchasi
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Hozircha coin harakatlari yo&apos;q. Darslarda faol qatnashing!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentLogs.map((log) => {
              const positive = log.amount >= 0;
              return (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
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
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {log.reason}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatDateTimeUz(log.created_at)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 inline-flex items-center gap-1.5 ${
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
        )}
      </div>
    </div>
  );
}
