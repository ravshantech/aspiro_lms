"use client";

import React, { useEffect, useState } from "react";
import { Crown, Loader2, Users, Globe, Zap, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Group, LeaderboardEntry } from "@/types/database";
import { getInitials } from "@/lib/utils";
import { CoinIcon } from "@/components/CoinIcon";

export default function StudentLeaderboardPage() {
  const [tab, setTab] = useState<"group" | "all">("group");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [groupsMap, setGroupsMap] = useState<Record<string, string>>({});
  const [myId, setMyId] = useState<string>("");
  const [myGroupId, setMyGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        setMyId(user.id);

        const [profRes, lbRes, grpRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("group_id")
            .eq("id", user.id)
            .single(),
          supabase.rpc("get_leaderboard"),
          supabase.from("groups").select("id, name"),
        ]);

        setMyGroupId(profRes.data?.group_id ?? null);
        setEntries((lbRes.data as LeaderboardEntry[]) || []);

        const gMap: Record<string, string> = {};
        ((grpRes.data as Pick<Group, "id" | "name">[]) || []).forEach((g) => {
          gMap[g.id] = g.name;
        });
        setGroupsMap(gMap);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const list =
    tab === "group" && myGroupId
      ? entries.filter((e) => e.group_id === myGroupId)
      : entries;

  const myIndex = list.findIndex((e) => e.id === myId);
  const myRank = myIndex >= 0 ? myIndex + 1 : 0;
  const studentAhead = myIndex > 0 ? list[myIndex - 1] : null;
  const myEntry = myIndex >= 0 ? list[myIndex] : null;
  const gapToNext =
    studentAhead && myEntry
      ? Math.max(1, studentAhead.coin_balance - myEntry.coin_balance + 1)
      : 0;

  const top3 = list.slice(0, 3);
  const rest = list.slice(3);

  // Podium order: 2nd, 1st, 3rd
  const podiumOrder = [top3[1], top3[0], top3[2]];

  return (
    <div className="space-y-5">
      {/* Championship Header */}
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-brand-600 to-violet-700 p-5 text-white shadow-lg shadow-indigo-600/20 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-amber-300/25 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200 uppercase tracking-wider">
              <Trophy className="w-3.5 h-3.5" />
              Aspiro Chempionati
            </div>
            <h1 className="text-2xl font-extrabold mt-0.5">Reyting</h1>
          </div>
          {myRank > 0 && (
            <div className="text-right bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl px-3.5 py-2">
              <div className="text-[10px] font-semibold text-indigo-100 uppercase">
                Sizning o&apos;rningiz
              </div>
              <div className="text-xl font-extrabold text-amber-200 leading-tight">
                #{myRank}
              </div>
            </div>
          )}
        </div>

        {/* Motivating gap to next rank */}
        {myRank === 1 ? (
          <div className="relative z-10 mt-3 pt-3 border-t border-white/15 flex items-center gap-2 text-xs font-bold text-amber-200">
            <Crown className="w-4 h-4 shrink-0" />
            Tabriklaymiz! Siz 1-o&apos;rindasiz — yetakchilikni saqlab qoling!
          </div>
        ) : studentAhead && gapToNext > 0 ? (
          <div className="relative z-10 mt-3 pt-3 border-t border-white/15 flex items-center gap-2 text-xs font-medium text-indigo-100">
            <Zap className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              <strong className="text-white">#{myRank - 1} o&apos;ringa</strong>{" "}
              chiqish uchun yana{" "}
              <strong className="text-amber-200 inline-flex items-center gap-1 align-middle">
                {gapToNext} <CoinIcon className="w-4 h-4" />
              </strong> kerak!
            </span>
          </div>
        ) : null}
      </div>

      {/* Toggle Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-white border border-slate-200/80 shadow-card">
        <button
          onClick={() => setTab("group")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            tab === "group"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users className="w-4 h-4" />
          Mening guruhim
        </button>
        <button
          onClick={() => setTab("all")}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            tab === "all"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Globe className="w-4 h-4" />
          Umumiy
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20 text-brand-500">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
          Reytingda hali o&apos;quvchilar yo&apos;q.
        </div>
      ) : (
        <>
          {/* Elevated Top 3 Podium */}
          <div className="bg-white rounded-3xl px-3 pt-6 pb-0 border border-slate-200/80 shadow-card overflow-hidden">
            <div className="grid grid-cols-3 gap-2 items-end">
              {podiumOrder.map((student, idx) => {
                const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                if (!student) {
                  return <div key={rank} />;
                }

                const isMe = student.id === myId;
                const isFirst = rank === 1;
                const isSecond = rank === 2;

                const ringClass = isFirst
                  ? "ring-amber-400 bg-gradient-to-br from-amber-100 to-yellow-50 text-amber-800 w-14 h-14 text-base"
                  : isSecond
                  ? "ring-slate-300 bg-gradient-to-br from-slate-100 to-slate-50 text-slate-700 w-12 h-12 text-sm"
                  : "ring-orange-300 bg-gradient-to-br from-orange-100 to-amber-50 text-orange-800 w-12 h-12 text-sm";

                const barClass = isFirst
                  ? "bg-gradient-to-t from-amber-500 via-amber-400 to-yellow-300 text-white h-28 shadow-lg shadow-amber-400/30"
                  : isSecond
                  ? "bg-gradient-to-t from-slate-400 to-slate-300 text-white h-20"
                  : "bg-gradient-to-t from-orange-500 to-orange-400 text-white h-14";

                return (
                  <div
                    key={student.id}
                    className="flex flex-col items-center text-center"
                  >
                    {isFirst && (
                      <div className="p-1.5 rounded-xl bg-amber-100 text-amber-600 mb-2 animate-float-slow">
                        <Crown className="w-4 h-4" />
                      </div>
                    )}
                    <div
                      className={`rounded-2xl ring-4 font-extrabold flex items-center justify-center shadow-sm ${ringClass}`}
                    >
                      {getInitials(student.full_name)}
                    </div>
                    <div className="mt-2 text-xs font-extrabold text-slate-900 line-clamp-1 max-w-full px-1">
                      {student.full_name.split(" ")[0]}
                      {isMe ? " (Siz)" : ""}
                    </div>
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1 shadow-xs">
                      <CoinIcon className="w-4 h-4" />
                      {student.coin_balance}
                    </div>
                    <div
                      className={`w-full mt-2.5 rounded-t-2xl flex items-center justify-center font-extrabold text-2xl ${barClass}`}
                    >
                      {rank}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ranked List (4th+) */}
          {rest.length > 0 && (
            <div className="space-y-2">
              {rest.map((student, index) => {
                const rank = index + 4;
                const isMe = student.id === myId;
                return (
                  <div
                    key={student.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition ${
                      isMe
                        ? "bg-gradient-to-r from-brand-50 to-indigo-50 border-brand-300 ring-2 ring-brand-500/20 shadow-sm"
                        : "bg-white border-slate-200/80 shadow-card"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-center font-extrabold text-sm tabular-nums ${
                          isMe ? "text-brand-700" : "text-slate-400"
                        }`}
                      >
                        #{rank}
                      </span>
                      <div
                        className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
                          isMe
                            ? "bg-brand-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {getInitials(student.full_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
                          {student.full_name}
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded-md bg-brand-600 text-white text-[10px] font-bold">
                              Siz
                            </span>
                          )}
                        </div>
                        {tab === "all" && student.group_id && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {groupsMap[student.group_id] || ""}
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900 text-amber-300 text-xs font-extrabold shrink-0 tabular-nums shadow-xs">
                      <CoinIcon className="w-5 h-5" />
                      {student.coin_balance}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
