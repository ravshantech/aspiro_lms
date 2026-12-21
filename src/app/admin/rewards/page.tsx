"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Gift,
  Plus,
  Edit2,
  Eye,
  EyeOff,
  Trash2,
  Loader2,
  Upload,
  X,
  ShoppingBag,
  History,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStaffScope } from "@/lib/supabase/staff-scope";
import type { Profile, Reward, RewardRedemption } from "@/types/database";
import { formatDateTimeUz } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";
import { CoinIcon } from "@/components/CoinIcon";

export default function AdminRewardsPage() {
  const { showToast } = useToast();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [isAdmin, setIsAdmin] = useState(true);
  const [loading, setLoading] = useState(true);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [costCoins, setCostCoins] = useState("");
  const [stockCount, setStockCount] = useState("1");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Redeem modal state
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemStudentId, setRedeemStudentId] = useState("");
  const [redeemRewardId, setRedeemRewardId] = useState("");
  const [studentQuery, setStudentQuery] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      const [scope, rewardsRes, studentsRes, redemptionsRes] = await Promise.all([
        getStaffScope(),
        supabase.from("rewards").select("*").order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("*")
          .eq("role", "student")
          .order("full_name"),
        supabase
          .from("reward_redemptions")
          .select("*, rewards(title, image_url), profiles(full_name, username)")
          .order("redeemed_at", { ascending: false })
          .limit(20),
      ]);

      setIsAdmin(scope?.isAdmin ?? false);
      setRewards((rewardsRes.data as Reward[]) || []);
      setStudents((studentsRes.data as Profile[]) || []);
      setRedemptions((redemptionsRes.data as RewardRedemption[]) || []);
    } catch {
      showToast("Sovg'alarni yuklashda xatolik", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreateModal() {
    setEditingReward(null);
    setTitle("");
    setDescription("");
    setCostCoins("");
    setStockCount("5");
    setImageUrl("");
    setFormOpen(true);
  }

  function openEditModal(r: Reward) {
    setEditingReward(r);
    setTitle(r.title);
    setDescription(r.description);
    setCostCoins(String(r.cost_coins));
    setStockCount(String(r.stock_count));
    setImageUrl(r.image_url || "");
    setFormOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      showToast("Rasm hajmi 3 MB dan oshmasligi kerak", "error");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "png";
      const filePath = `reward-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("rewards")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        showToast("Rasm yuklashda xatolik: " + uploadError.message, "error");
        return;
      }

      const { data } = supabase.storage.from("rewards").getPublicUrl(filePath);
      setImageUrl(data.publicUrl);
      showToast("Rasm muvaffaqiyatli yuklandi", "success");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveReward(e: React.FormEvent) {
    e.preventDefault();
    const cost = parseInt(costCoins, 10);
    const stock = parseInt(stockCount, 10);

    if (!title.trim() || Number.isNaN(cost) || cost <= 0) {
      showToast("Nomi va coin narxini to'g'ri kiriting", "error");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const payload = {
      title: title.trim(),
      description: description.trim(),
      cost_coins: cost,
      stock_count: Number.isNaN(stock) || stock < 0 ? 0 : stock,
      image_url: imageUrl.trim() || null,
    };

    try {
      if (editingReward) {
        const { error } = await supabase
          .from("rewards")
          .update(payload)
          .eq("id", editingReward.id);
        if (error) {
          showToast("Xatolik: " + error.message, "error");
          return;
        }
        showToast("Sovg'a yangilandi", "success");
      } else {
        const { error } = await supabase.from("rewards").insert(payload);
        if (error) {
          showToast("Xatolik: " + error.message, "error");
          return;
        }
        showToast("Yangi sovg'a qo'shildi", "success");
      }
      setFormOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(r: Reward) {
    const supabase = createClient();
    const { error } = await supabase
      .from("rewards")
      .update({ is_active: !r.is_active })
      .eq("id", r.id);

    if (error) {
      showToast("Xatolik: " + error.message, "error");
      return;
    }
    showToast(r.is_active ? "Sovg'a yashirildi" : "Sovg'a faollashtirildi", "info");
    loadData();
  }

  async function handleDeleteReward(r: Reward) {
    if (!confirm(`"${r.title}" sovg'asini o'chirmoqchimisiz?`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("rewards").delete().eq("id", r.id);
    if (error) {
      showToast(
        "O'chirib bo'lmadi (ehtimol avval berilgan, uning o'rniga yashiring)",
        "error"
      );
      return;
    }
    showToast("Sovg'a o'chirildi", "info");
    loadData();
  }

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!redeemStudentId || !redeemRewardId) {
      showToast("O'quvchi va sovg'ani tanlang", "error");
      return;
    }

    setRedeeming(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("redeem_reward", {
        p_student_id: redeemStudentId,
        p_reward_id: redeemRewardId,
      });

      if (error) {
        showToast(error.message, "error");
        return;
      }

      showToast("Sovg'a muvaffaqiyatli topshirildi!", "success");
      setRedeemOpen(false);
      setRedeemStudentId("");
      setRedeemRewardId("");
      setStudentQuery("");
      loadData();
    } finally {
      setRedeeming(false);
    }
  }

  const selectedStudent = students.find((s) => s.id === redeemStudentId);
  const selectedReward = rewards.find((r) => r.id === redeemRewardId);
  const canAfford =
    selectedStudent &&
    selectedReward &&
    selectedStudent.coin_balance >= selectedReward.cost_coins &&
    selectedReward.stock_count > 0;

  const filteredStudents = students.filter(
    (s) =>
      s.full_name.toLowerCase().includes(studentQuery.toLowerCase()) ||
      s.username.toLowerCase().includes(studentQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Sovg&apos;alar do&apos;koni
          </h1>
          <p className="text-sm text-slate-500">
            Sovg&apos;alarni boshqaring va o&apos;quvchilarga topshiring
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setRedeemOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold shadow-md shadow-amber-500/20 transition"
          >
            <ShoppingBag className="w-4 h-4" />
            Sovg&apos;a berish
          </button>
          {isAdmin && (
            <button
              onClick={openCreateModal}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-md shadow-brand-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Yangi sovg&apos;a
            </button>
          )}
        </div>
      </div>

      {/* Rewards Grid */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : rewards.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
          Hozircha sovg&apos;alar qo&apos;shilmagan. &quot;Yangi sovg&apos;a&quot; tugmasini bosing.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rewards.map((r) => (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border shadow-card overflow-hidden flex flex-col transition ${
                r.is_active
                  ? "border-slate-200/80"
                  : "border-slate-200 opacity-60"
              }`}
            >
              <div className="aspect-[16/10] bg-white relative overflow-hidden flex items-center justify-center p-2 border-b border-slate-100">
                {r.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.image_url}
                    alt={r.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Gift className="w-12 h-12 text-slate-300" />
                )}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-white/95 border border-slate-200/80 text-slate-900 text-xs font-extrabold flex items-center gap-1 shadow-xs">
                    <CoinIcon className="w-4 h-4" />
                    {r.cost_coins}
                  </span>
                  {!r.is_active && (
                    <span className="px-2.5 py-1 rounded-full bg-slate-800 text-white text-[11px] font-bold">
                      Yashirin
                    </span>
                  )}
                </div>
                <span
                  className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    r.stock_count > 0
                      ? "bg-white/90 text-slate-800"
                      : "bg-rose-600 text-white"
                  }`}
                >
                  {r.stock_count > 0 ? `${r.stock_count} dona` : "Tugagan"}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col">
                <h3 className="font-bold text-slate-900 text-base">{r.title}</h3>
                {r.description && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 flex-1">
                    {r.description}
                  </p>
                )}

                {isAdmin && (
                  <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => openEditModal(r)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Tahrirlash
                    </button>
                    <button
                      onClick={() => handleToggleActive(r)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                      title={r.is_active ? "Yashirish" : "Ko'rsatish"}
                    >
                      {r.is_active ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDeleteReward(r)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                      title="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Redemptions */}
      {redemptions.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-card">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-brand-600" />
            <h2 className="font-bold text-slate-900 text-base">
              Oxirgi berilgan sovg&apos;alar
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {redemptions.map((item) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {item.profiles?.full_name || "O'quvchi"} —{" "}
                    <span className="text-brand-600">
                      {item.rewards?.title || "Sovg'a"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {formatDateTimeUz(item.redeemed_at)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold shrink-0">
                  -{item.cost_coins} coin
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Reward Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">
                {editingReward ? "Sovg'ani tahrirlash" : "Yangi sovg'a qo'shish"}
              </h2>
              <button
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReward} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sovg&apos;a nomi
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Aspiro Termos"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tavsif
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qisqacha ma'lumot..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Narxi (coin)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={costCoins}
                    onChange={(e) => setCostCoins(e.target.value)}
                    placeholder="50"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ombordagi soni
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stockCount}
                    onChange={(e) => setStockCount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rasm yuklash (Supabase Storage)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-brand-500 bg-slate-50 text-xs font-semibold text-slate-700 transition">
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {uploading ? "Yuklanmoqda..." : "Rasm tanlash"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 border border-slate-200"
                    />
                  )}
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Redeem Reward Modal */}
      {redeemOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
            <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <ShoppingBag className="w-5 h-5" />
                Sovg&apos;a berish
              </div>
              <button
                onClick={() => setRedeemOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRedeem} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  O&apos;quvchini qidirish va tanlash
                </label>
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Ism yoki login bo'yicha qidiring..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs mb-2 outline-none focus:border-brand-500"
                />
                <select
                  required
                  value={redeemStudentId}
                  onChange={(e) => setRedeemStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-brand-500"
                >
                  <option value="">O&apos;quvchini tanlang...</option>
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.coin_balance} coin)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sovg&apos;ani tanlash
                </label>
                <select
                  required
                  value={redeemRewardId}
                  onChange={(e) => setRedeemRewardId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium outline-none focus:border-brand-500"
                >
                  <option value="">Sovg&apos;ani tanlang...</option>
                  {rewards
                    .filter((r) => r.is_active && r.stock_count > 0)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} — {r.cost_coins} coin ({r.stock_count} dona)
                      </option>
                    ))}
                </select>
              </div>

              {selectedStudent && selectedReward && (
                <div
                  className={`p-3.5 rounded-xl border text-xs font-semibold ${
                    canAfford
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-700"
                  }`}
                >
                  <div className="flex justify-between">
                    <span>O&apos;quvchi balansi:</span>
                    <span>{selectedStudent.coin_balance} coin</span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span>Sovg&apos;a narxi:</span>
                    <span>-{selectedReward.cost_coins} coin</span>
                  </div>
                  <div className="flex justify-between mt-1.5 pt-1.5 border-t border-current/15 font-bold">
                    <span>Qoladigan balans:</span>
                    <span>
                      {selectedStudent.coin_balance - selectedReward.cost_coins}{" "}
                      coin
                    </span>
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRedeemOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={redeeming || !canAfford}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  {redeeming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Tasdiqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
