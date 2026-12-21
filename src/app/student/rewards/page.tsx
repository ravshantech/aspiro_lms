"use client";

import React, { useEffect, useState } from "react";
import { Gift, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Reward } from "@/types/database";
import { CoinIcon } from "@/components/CoinIcon";

export default function StudentRewardsPage() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        const [profRes, rewRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("coin_balance")
            .eq("id", user.id)
            .single(),
          supabase
            .from("rewards")
            .select("*")
            .eq("is_active", true)
            .order("cost_coins", { ascending: true }),
        ]);

        if (cancelled) return;

        setBalance(profRes.data?.coin_balance ?? 0);
        setRewards((rewRes.data as Reward[]) || []);

        // Realtime balance update
        channel = supabase
          .channel(`rewards-balance-${user.id}-${Date.now()}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "profiles",
              filter: `id=eq.${user.id}`,
            },
            (payload) => {
              const next = payload.new as { coin_balance: number };
              setBalance(next.coin_balance);
            }
          )
          .subscribe();
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  const unlockableCount = rewards.filter(
    (r) => r.stock_count > 0 && balance >= r.cost_coins
  ).length;

  return (
    <div className="space-y-5">
      {/* Exciting Shop Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-5 text-white shadow-lg shadow-orange-500/20 relative overflow-hidden">
        <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-yellow-200/30 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-100 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Aspiro Do&apos;koni
            </div>
            <h1 className="text-2xl font-extrabold mt-0.5">Sovg&apos;alar</h1>
            <p className="text-xs text-white/90 mt-1">
              {unlockableCount > 0
                ? `Siz ${unlockableCount} ta sovg'ani hoziroq olishingiz mumkin!`
                : "Coin yig'ing va orzuingizdagi sovg'ani qo'lga kiriting!"}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-950/45 backdrop-blur-md border border-amber-300/40 text-amber-200 font-extrabold text-base shrink-0 tabular-nums shadow-md">
            <CoinIcon className="w-6 h-6" />
            {balance}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20 text-brand-500">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : rewards.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
          Hozircha faol sovg&apos;alar yo&apos;q. Tez orada qo&apos;shiladi!
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {rewards.map((reward) => {
            const affordable = balance >= reward.cost_coins;
            const remaining = Math.max(0, reward.cost_coins - balance);
            const pct =
              reward.cost_coins > 0
                ? Math.min(100, Math.round((balance / reward.cost_coins) * 100))
                : 100;
            const outOfStock = reward.stock_count <= 0;

            return (
              <div
                key={reward.id}
                className={`bg-white rounded-2xl border overflow-hidden flex flex-col transition hover:-translate-y-0.5 hover:shadow-md ${
                  affordable && !outOfStock
                    ? "border-emerald-300 ring-2 ring-emerald-500/15 shadow-card"
                    : "border-slate-200/80 shadow-card"
                }`}
              >
                {/* Image */}
                <div className="aspect-square bg-white relative overflow-hidden flex items-center justify-center p-3 border-b border-slate-100">
                  {reward.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={reward.image_url}
                      alt={reward.title}
                      className={`w-full h-full object-contain ${
                        outOfStock ? "grayscale opacity-60" : ""
                      }`}
                    />
                  ) : (
                    <div className="p-4 rounded-2xl bg-white/80 text-slate-300">
                      <Gift className="w-10 h-10" />
                    </div>
                  )}

                  {/* Price Badge */}
                  <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-slate-900/90 backdrop-blur-sm text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 shadow">
                    <CoinIcon className="w-4 h-4" />
                    {reward.cost_coins}
                  </span>

                  {/* Stock Badge */}
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      outOfStock
                        ? "bg-rose-600 text-white"
                        : "bg-white/90 text-slate-700 shadow-xs"
                    }`}
                  >
                    {outOfStock ? "Tugagan" : `${reward.stock_count} ta`}
                  </span>
                </div>

                {/* Details + Progress */}
                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm leading-snug line-clamp-2">
                      {reward.title}
                    </h3>
                    {reward.description && (
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                        {reward.description}
                      </p>
                    )}
                  </div>

                  <div>
                    {/* Progress Bar */}
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          affordable
                            ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                            : "bg-gradient-to-r from-indigo-500 to-violet-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-2">
                      {outOfStock ? (
                        <span className="text-[11px] font-bold text-rose-600">
                          Omborda qolmagan
                        </span>
                      ) : affordable ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-extrabold">
                          <CheckCircle2 className="w-3 h-3" />
                          Olishingiz mumkin!
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Yana{" "}
                          <strong className="text-indigo-700 inline-flex items-center gap-1 align-middle">
                            {remaining} <CoinIcon className="w-4 h-4" />
                          </strong>{" "}
                          kerak
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
