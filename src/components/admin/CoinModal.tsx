"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Loader2,
  Sparkles,
  PlusCircle,
  MinusCircle,
  SlidersHorizontal,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { CoinReason } from "@/types/database";
import { formatDateUz, getTodayISO } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";
import { CoinIcon } from "@/components/CoinIcon";

interface SelectedStudent {
  id: string;
  full_name: string;
}

interface CoinModalProps {
  open: boolean;
  onClose: () => void;
  students: SelectedStudent[];
  date?: string;
  onSuccess?: () => void;
}

export function CoinModal({
  open,
  onClose,
  students,
  date,
  onSuccess,
}: CoinModalProps) {
  const { showToast } = useToast();
  const [reasons, setReasons] = useState<CoinReason[]>([]);
  const [operation, setOperation] = useState<"add" | "remove">("add");
  const [selectedReasonId, setSelectedReasonId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [customMode, setCustomMode] = useState(false);
  const [customReason, setCustomReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingReasons, setFetchingReasons] = useState(false);

  const displayDate = formatDateUz(date || getTodayISO());

  useEffect(() => {
    if (!open) return;
    setOperation("add");
    setSelectedReasonId("");
    setAmount("");
    setCustomMode(false);
    setCustomReason("");

    async function loadReasons() {
      setFetchingReasons(true);
      const supabase = createClient();
      const { data } = await supabase
        .from("coin_reasons")
        .select("*")
        .eq("is_active", true)
        .order("title", { ascending: true });
      setReasons((data as CoinReason[]) || []);
      setFetchingReasons(false);
    }

    loadReasons();
  }, [open]);

  if (!open) return null;

  const selectedReason = reasons.find(
    (r) => String(r.id) === selectedReasonId
  );

  function handleReasonChange(value: string) {
    setSelectedReasonId(value);
    const found = reasons.find((r) => String(r.id) === value);
    if (found) {
      setAmount(String(found.max_coins));
    } else {
      setAmount("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (students.length === 0) return;

    const rawAmount = Math.abs(parseInt(amount, 10));
    if (Number.isNaN(rawAmount) || rawAmount <= 0) {
      showToast("Coin miqdorini to'g'ri kiriting (1 dan katta son)", "error");
      return;
    }

    let finalReason = "";
    let finalAmount = rawAmount;

    if (operation === "remove") {
      finalReason = customReason.trim();
      if (!finalReason) {
        showToast("Ayirish sababini kiriting", "error");
        return;
      }
      finalAmount = -rawAmount;
    } else if (customMode) {
      finalReason = customReason.trim();
      if (!finalReason) {
        showToast("Sababni kiriting", "error");
        return;
      }
      finalAmount = rawAmount;
    } else {
      if (!selectedReason) {
        showToast("Sababni tanlang", "error");
        return;
      }
      if (rawAmount < 1 || rawAmount > selectedReason.max_coins) {
        showToast(
          `Coin miqdori 1 dan ${selectedReason.max_coins} gacha bo'lishi kerak`,
          "error"
        );
        return;
      }
      finalReason = selectedReason.title;
      finalAmount = rawAmount;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const rows = students.map((s) => ({
        student_id: s.id,
        amount: finalAmount,
        reason: finalReason,
        created_by: user?.id ?? null,
      }));

      const { error } = await supabase.from("coin_logs").insert(rows);
      if (error) {
        showToast("Xatolik: " + error.message, "error");
        setLoading(false);
        return;
      }

      const sign = finalAmount > 0 ? `+${finalAmount}` : `${finalAmount}`;
      showToast(
        `${students.length} ta o'quvchiga ${sign} coin yozildi!`,
        finalAmount > 0 ? "success" : "info"
      );
      onSuccess?.();
      onClose();
    } catch {
      showToast("Coin yozishda xatolik yuz berdi", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
        {/* Header */}
        <div
          className={`px-6 py-4 text-white flex items-center justify-between transition-colors ${
            operation === "remove"
              ? "bg-gradient-to-r from-rose-600 to-red-600"
              : "bg-gradient-to-r from-brand-600 to-indigo-600"
          }`}
        >
          <div>
            <div className="flex items-center gap-2 font-bold text-base">
              <CoinIcon className="w-5 h-5" />
              {operation === "remove" ? "Coin ayirish" : "Coin qo'shish"}
            </div>
            <div className="text-xs text-white/80 mt-0.5">
              {displayDate} • {students.length} ta o&apos;quvchi
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 transition"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Selected students preview */}
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
            {students.slice(0, 12).map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700"
              >
                {s.full_name}
              </span>
            ))}
            {students.length > 12 && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                +{students.length - 12} ta boshqa
              </span>
            )}
          </div>

          {/* Add vs Remove Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setOperation("add");
                setAmount("");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
                operation === "add"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              Qo&apos;shish (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setOperation("remove");
                setAmount("");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
                operation === "remove"
                  ? "bg-white text-rose-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <MinusCircle className="w-4 h-4" />
              Ayirish (-)
            </button>
          </div>

          {operation === "add" && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                Erkin miqdor / sabab yozish
              </div>
              <button
                type="button"
                onClick={() => {
                  setCustomMode((v) => !v);
                  setAmount("");
                }}
                className={`w-11 h-6 rounded-full transition relative ${
                  customMode ? "bg-brand-600" : "bg-slate-300"
                }`}
                aria-pressed={customMode}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow absolute top-1 transition-all ${
                    customMode ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </div>
          )}

          {operation === "add" && !customMode ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sabab
                </label>
                <select
                  value={selectedReasonId}
                  onChange={(e) => handleReasonChange(e.target.value)}
                  disabled={fetchingReasons}
                  required
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm font-medium text-slate-900"
                >
                  <option value="">Sabab tanlang...</option>
                  {reasons.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} (max: {r.max_coins} coin)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Coin miqdori{" "}
                  {selectedReason && (
                    <span className="text-slate-400 font-normal">
                      (1 – {selectedReason.max_coins} oralig&apos;ida)
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  min={1}
                  max={selectedReason?.max_coins ?? 100}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Masalan: 5"
                  required
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm font-bold text-slate-900"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {operation === "remove" ? "Ayirish sababi" : "Erkin sabab"}
                </label>
                <input
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder={
                    operation === "remove"
                      ? "Masalan: Intizom jarimasi yoki tuzatish"
                      : "Masalan: Bayram bonusi"
                  }
                  required
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {operation === "remove"
                    ? "Ayiriladigan coin miqdori"
                    : "Qo'shiladigan coin miqdori"}
                </label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Masalan: 10"
                  required
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none text-sm font-bold text-slate-900"
                />
              </div>
            </>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`flex-1 py-3 px-4 rounded-xl disabled:opacity-60 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition ${
                operation === "remove"
                  ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/25"
                  : "bg-amber-500 hover:bg-amber-600 shadow-amber-500/25"
              }`}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : operation === "remove" ? (
                <MinusCircle className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {operation === "remove" ? "Ayirish" : "Saqlash"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
