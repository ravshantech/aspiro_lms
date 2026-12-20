"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  GraduationCap,
  Plus,
  Edit2,
  Trash2,
  X,
  Loader2,
  KeyRound,
  Layers,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Group, GroupTeacher, Profile } from "@/types/database";
import { getInitials } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";

export default function AdminTeachersPage() {
  const { showToast } = useToast();
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [allocations, setAllocations] = useState<GroupTeacher[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(
    new Set()
  );
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      const [tRes, gRes, gtRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("role", "teacher")
          .order("full_name"),
        supabase.from("groups").select("*").order("name"),
        supabase.from("group_teachers").select("*"),
      ]);

      setTeachers((tRes.data as Profile[]) || []);
      setGroups((gRes.data as Group[]) || []);
      setAllocations((gtRes.data as GroupTeacher[]) || []);
    } catch {
      showToast("O'qituvchilarni yuklashda xatolik", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function getTeacherGroupIds(teacherId: string): string[] {
    return allocations
      .filter((a) => a.teacher_id === teacherId)
      .map((a) => a.group_id);
  }

  function openCreateModal() {
    setEditingTeacher(null);
    setFullName("");
    setUsername("");
    setPassword("");
    setSelectedGroupIds(new Set());
    setModalOpen(true);
  }

  function openEditModal(teacher: Profile) {
    setEditingTeacher(teacher);
    setFullName(teacher.full_name);
    setUsername(teacher.username);
    setPassword("");
    setSelectedGroupIds(new Set(getTeacherGroupIds(teacher.id)));
    setModalOpen(true);
  }

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const groupIds = Array.from(selectedGroupIds);

    try {
      if (editingTeacher) {
        const res = await fetch(`/api/admin/teachers/${editingTeacher.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            username,
            password: password || undefined,
            group_ids: groupIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Xatolik yuz berdi", "error");
          return;
        }
        showToast("O'qituvchi ma'lumotlari yangilandi", "success");
      } else {
        const res = await fetch("/api/admin/teachers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            username,
            password,
            group_ids: groupIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "O'qituvchi yaratishda xatolik", "error");
          return;
        }
        showToast("Yangi o'qituvchi yaratildi!", "success");
      }

      setModalOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(teacher: Profile) {
    if (
      !confirm(
        `"${teacher.full_name}" o'qituvchi hisobini butunlay o'chirmoqchimisiz?`
      )
    )
      return;

    const res = await fetch(`/api/admin/teachers/${teacher.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "O'chirishda xatolik", "error");
      return;
    }
    showToast("O'qituvchi o'chirildi", "info");
    loadData();
  }

  const groupMap = new Map(groups.map((g) => [g.id, g]));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            O&apos;qituvchilar
          </h1>
          <p className="text-sm text-slate-500">
            O&apos;qituvchi hisoblarini yarating va ularga guruhlarni biriktiring
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-md shadow-brand-600/20 transition"
        >
          <Plus className="w-4 h-4" />
          Yangi o&apos;qituvchi
        </button>
      </div>

      {/* Teachers List */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : teachers.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 space-y-2">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-bold text-slate-700 text-sm">
            Hozircha o&apos;qituvchilar qo&apos;shilmagan
          </div>
          <p className="text-xs text-slate-400">
            &quot;Yangi o&apos;qituvchi&quot; tugmasini bosib login/parol yarating va
            guruhlarni biriktiring.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teachers.map((t) => {
            const assignedIds = getTeacherGroupIds(t.id);
            const assignedGroups = assignedIds
              .map((id) => groupMap.get(id))
              .filter(Boolean) as Group[];

            return (
              <div
                key={t.id}
                className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-card flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 font-extrabold text-sm flex items-center justify-center shrink-0">
                      {getInitials(t.full_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-base truncate">
                        {t.full_name}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        @{t.username}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openEditModal(t)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                      title="Tahrirlash va guruh biriktirish"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(t)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                      title="O'chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    <Layers className="w-3.5 h-3.5" />
                    Biriktirilgan guruhlar ({assignedGroups.length})
                  </div>
                  {assignedGroups.length === 0 ? (
                    <span className="text-xs text-slate-400">
                      Hali guruh biriktirilmagan
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {assignedGroups.map((g) => (
                        <span
                          key={g.id}
                          className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold"
                        >
                          {g.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Teacher Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">
                {editingTeacher
                  ? "O'qituvchini tahrirlash"
                  : "Yangi o'qituvchi yaratish"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  To&apos;liq ism-familiya
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masalan: Ravshan Mamatov"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Login (Username)
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="masalan: ravshan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-mono"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  {editingTeacher
                    ? "Yangi parol (o'zgartirmasangiz bo'sh qoldiring)"
                    : "Parol (kamida 6 belgi)"}
                </label>
                <input
                  type="text"
                  required={!editingTeacher}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editingTeacher ? "Ixtiyoriy..." : "Masalan: ravshan123"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-mono"
                />
              </div>

              {/* Group Allocation Checkboxes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Guruhlarni biriktirish ({selectedGroupIds.size} ta tanlandi)
                </label>
                {groups.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Avval Guruhlar bo&apos;limida guruh yarating.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {groups.map((g) => {
                      const checked = selectedGroupIds.has(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleGroup(g.id)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-bold transition ${
                            checked
                              ? "bg-brand-50 border-brand-400 text-brand-700"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-brand-600 text-white"
                                : "border border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className="truncate">{g.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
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
    </div>
  );
}
