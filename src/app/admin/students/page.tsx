"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  Layers,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Loader2,
  KeyRound,
  Calendar,
  CheckSquare,
  Square,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStaffScope } from "@/lib/supabase/staff-scope";
import type { Group, Profile } from "@/types/database";
import { formatDateUz, formatUZS, getInitials } from "@/lib/utils";
import { useToast } from "@/components/ToastProvider";
import { CoinModal } from "@/components/admin/CoinModal";

export default function AdminStudentsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<"students" | "groups">("students");
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [isAdmin, setIsAdmin] = useState(true);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");

  // Student Modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Profile | null>(null);
  const [sFullName, setSFullName] = useState("");
  const [sUsername, setSUsername] = useState("");
  const [sPassword, setSPassword] = useState("");
  const [sGroupId, setSGroupId] = useState("");
  const [sBirthDate, setSBirthDate] = useState("");
  const [savingStudent, setSavingStudent] = useState(false);

  // Group Modal
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [gName, setGName] = useState("");
  const [gSchedule, setGSchedule] = useState("");
  const [gFee, setGFee] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  // Quick & Bulk Coin Modal
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [coinTargets, setCoinTargets] = useState<
    { id: string; full_name: string }[]
  >([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const [scope, gRes, sRes] = await Promise.all([
        getStaffScope(),
        supabase.from("groups").select("*").order("name"),
        supabase
          .from("profiles")
          .select("*, groups:groups!profiles_group_id_fkey(id, name, monthly_fee, schedule_days)")
          .eq("role", "student")
          .order("full_name"),
      ]);

      setIsAdmin(scope?.isAdmin ?? false);
      const allGroups = (gRes.data as Group[]) || [];
      const scopedGroups =
        scope?.assignedGroupIds !== null && scope?.assignedGroupIds !== undefined
          ? allGroups.filter((g) => scope.assignedGroupIds!.includes(g.id))
          : allGroups;

      setGroups(scopedGroups);
      setStudents((sRes.data as Profile[]) || []);
    } catch {
      showToast("O'quvchilarni yuklashda xatolik", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Student handlers
  function openCreateStudent() {
    setEditingStudent(null);
    setSFullName("");
    setSUsername("");
    setSPassword("");
    setSGroupId(groups[0]?.id || "");
    setSBirthDate("");
    setStudentModalOpen(true);
  }

  function openEditStudent(s: Profile) {
    setEditingStudent(s);
    setSFullName(s.full_name);
    setSUsername(s.username);
    setSPassword("");
    setSGroupId(s.group_id || "");
    setSBirthDate(s.birth_date || "");
    setStudentModalOpen(true);
  }

  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    setSavingStudent(true);
    try {
      if (editingStudent) {
        const res = await fetch(`/api/admin/students/${editingStudent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: sFullName,
            username: sUsername,
            password: sPassword || undefined,
            group_id: sGroupId || null,
            birth_date: sBirthDate || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Xatolik yuz berdi", "error");
          return;
        }
        showToast("O'quvchi ma'lumotlari yangilandi", "success");
      } else {
        const res = await fetch("/api/admin/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: sFullName,
            username: sUsername,
            password: sPassword,
            group_id: sGroupId || null,
            birth_date: sBirthDate || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "O'quvchi yaratishda xatolik", "error");
          return;
        }
        showToast("Yangi o'quvchi yaratildi!", "success");
      }
      setStudentModalOpen(false);
      loadData();
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleDeleteStudent(s: Profile) {
    if (
      !confirm(
        `"${s.full_name}" hisobini butunlay o'chirmoqchimisiz? Barcha coin va davomat tarixi ham o'chadi.`
      )
    )
      return;

    const res = await fetch(`/api/admin/students/${s.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "O'chirishda xatolik", "error");
      return;
    }
    showToast("O'quvchi o'chirildi", "info");
    loadData();
  }

  // Group handlers
  function openCreateGroup() {
    setEditingGroup(null);
    setGName("");
    setGSchedule("Dush-Chor-Jum");
    setGFee("400000");
    setGroupModalOpen(true);
  }

  function openEditGroup(g: Group) {
    setEditingGroup(g);
    setGName(g.name);
    setGSchedule(g.schedule_days);
    setGFee(String(g.monthly_fee));
    setGroupModalOpen(true);
  }

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    setSavingGroup(true);
    const supabase = createClient();
    const payload = {
      name: gName.trim(),
      schedule_days: gSchedule.trim(),
      monthly_fee: parseInt(gFee || "0", 10) || 0,
    };

    try {
      if (editingGroup) {
        const { error } = await supabase
          .from("groups")
          .update(payload)
          .eq("id", editingGroup.id);
        if (error) {
          showToast("Xatolik: " + error.message, "error");
          return;
        }
        showToast("Guruh yangilandi", "success");
      } else {
        const { error } = await supabase.from("groups").insert(payload);
        if (error) {
          showToast("Xatolik: " + error.message, "error");
          return;
        }
        showToast("Yangi guruh yaratildi", "success");
      }
      setGroupModalOpen(false);
      loadData();
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleDeleteGroup(g: Group) {
    if (!confirm(`"${g.name}" guruhini o'chirmoqchimisiz?`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("groups").delete().eq("id", g.id);
    if (error) {
      showToast("Guruhni o'chirishda xatolik: " + error.message, "error");
      return;
    }
    showToast("Guruh o'chirildi", "info");
    loadData();
  }

  const filteredStudents = students.filter((s) => {
    const matchesGroup =
      groupFilter === "all"
        ? true
        : groupFilter === "none"
        ? !s.group_id
        : s.group_id === groupFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      s.full_name.toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q);
    return matchesGroup && matchesQuery;
  });

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllFiltered() {
    const allSelected =
      filteredStudents.length > 0 &&
      filteredStudents.every((s) => selectedIds.has(s.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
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
    setCoinTargets(chosen);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            O&apos;quvchilar va Guruhlar
          </h1>
          <p className="text-sm text-slate-500">
            Jami {students.length} ta o&apos;quvchi • {groups.length} ta guruh
          </p>
        </div>

        <div className="flex items-center gap-2">
          {tab === "students" && (
            <button
              onClick={() => {
                setSelectMode((v) => !v);
                setSelectedIds(new Set());
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
                selectMode
                  ? "bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/20"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              {selectMode ? "Tanlashni yopish" : "Ommaviy Coin"}
            </button>
          )}
          {(tab === "students" || isAdmin) && (
            <button
              onClick={tab === "students" ? openCreateStudent : openCreateGroup}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-md shadow-brand-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              {tab === "students" ? "Yangi o'quvchi" : "Yangi guruh"}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-200/70">
        <button
          onClick={() => setTab("students")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
            tab === "students"
              ? "bg-white text-brand-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users className="w-4 h-4" />
          O&apos;quvchilar ({students.length})
        </button>
        <button
          onClick={() => setTab("groups")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
            tab === "groups"
              ? "bg-white text-brand-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Layers className="w-4 h-4" />
          Guruhlar ({groups.length})
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : tab === "students" ? (
        <>
          {/* Search & Group Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism yoki login bo'yicha qidirish..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-semibold"
            >
              <option value="all">Barcha guruhlar</option>
              <option value="none">Guruhsizlar</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          {selectMode && filteredStudents.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-200/80 rounded-2xl px-4 py-2.5">
              <span className="text-xs font-bold text-amber-900">
                {selectedIds.size} ta o&apos;quvchi tanlandi
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSelectAllFiltered}
                  className="text-xs font-bold text-brand-700 bg-white border border-brand-200 hover:bg-brand-50 px-3 py-1.5 rounded-xl transition"
                >
                  {filteredStudents.every((s) => selectedIds.has(s.id))
                    ? "Barchasini bekor qilish"
                    : `Barchasini tanlash (${filteredStudents.length})`}
                </button>
                {selectedIds.size > 0 && (
                  <button
                    onClick={openBulkCoinModal}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 px-3.5 py-1.5 rounded-xl shadow-sm transition"
                  >
                    <span className="text-sm leading-none" aria-hidden="true">🪙</span>
                    Coin (+/-)
                  </button>
                )}
              </div>
            </div>
          )}

          {filteredStudents.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
              O&apos;quvchilar topilmadi.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredStudents.map((s) => {
                const isSelected = selectedIds.has(s.id);
                return (
                <div
                  key={s.id}
                  onClick={() => selectMode && toggleSelect(s.id)}
                  className={`bg-white rounded-2xl p-4 border shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    selectMode ? "cursor-pointer" : ""
                  } ${
                    isSelected
                      ? "border-brand-400 ring-2 ring-brand-500/15"
                      : "border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {selectMode && (
                      <span className="text-brand-600 shrink-0">
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-300" />
                        )}
                      </span>
                    )}
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(s.full_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate">
                        {s.full_name}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-slate-600">
                          @{s.username}
                        </span>
                        <span>•</span>
                        <span>{s.groups?.name || "Guruhsiz"}</span>
                        {s.birth_date && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDateUz(s.birth_date)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-extrabold inline-flex items-center gap-1">
                      <span className="text-sm leading-none" aria-hidden="true">🪙</span>
                      {s.coin_balance}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setCoinTargets([{ id: s.id, full_name: s.full_name }]);
                        }}
                        className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-600 transition"
                        title="Coin qo'shish / ayirish"
                      >
                        <span className="text-base leading-none" aria-hidden="true">🪙</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditStudent(s);
                        }}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                        title="Tahrirlash / Parolni yangilash"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteStudent(s);
                        }}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                        title="O'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Groups Tab */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 bg-white rounded-2xl p-10 text-center border border-slate-200/80 text-slate-500 text-sm">
              Hozircha guruhlar yo&apos;q. &quot;Yangi guruh&quot; tugmasini bosing.
            </div>
          ) : (
            groups.map((g) => {
              const count = students.filter((s) => s.group_id === g.id).length;
              function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllFiltered() {
    const allSelected =
      filteredStudents.length > 0 &&
      filteredStudents.every((s) => selectedIds.has(s.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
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
    setCoinTargets(chosen);
  }

  return (
                <div
                  key={g.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-card flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-slate-900 text-lg">
                        {g.name}
                      </h3>
                      <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold">
                        {count} ta o&apos;quvchi
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Dars kunlari: {g.schedule_days || "Belgilanmagan"}
                    </p>
                    <p className="text-sm font-bold text-emerald-700 mt-2">
                      Oylik to&apos;lov: {formatUZS(g.monthly_fee)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => openEditGroup(g)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Tahrirlash
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteGroup(g)}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                        title="O'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">
                {editingStudent ? "O'quvchini tahrirlash" : "Yangi o'quvchi yaratish"}
              </h2>
              <button
                onClick={() => setStudentModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  To&apos;liq ism-familiya
                </label>
                <input
                  type="text"
                  required
                  value={sFullName}
                  onChange={(e) => setSFullName(e.target.value)}
                  placeholder="Masalan: Karimov Ali"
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
                  value={sUsername}
                  onChange={(e) => setSUsername(e.target.value)}
                  placeholder="masalan: ali_07"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-mono"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  {editingStudent
                    ? "Yangi parol (o'zgartirmasangiz bo'sh qoldiring)"
                    : "Parol / PIN (kamida 6 belgi tavsiya etiladi)"}
                </label>
                <input
                  type="text"
                  required={!editingStudent}
                  value={sPassword}
                  onChange={(e) => setSPassword(e.target.value)}
                  placeholder={editingStudent ? "Ixtiyoriy..." : "Masalan: 123456"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guruh
                  </label>
                  <select
                    required={!isAdmin}
                    value={sGroupId}
                    onChange={(e) => setSGroupId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm"
                  >
                    {isAdmin && <option value="">Guruhsiz</option>}
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tug&apos;ilgan sana
                  </label>
                  <input
                    type="date"
                    value={sBirthDate}
                    onChange={(e) => setSBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  {savingStudent && <Loader2 className="w-4 h-4 animate-spin" />}
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Group Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">
                {editingGroup ? "Guruhni tahrirlash" : "Yangi guruh yaratish"}
              </h2>
              <button
                onClick={() => setGroupModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guruh nomi
                </label>
                <input
                  type="text"
                  required
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="Masalan: Zenith, Solutions..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dars kunlari va vaqti
                </label>
                <input
                  type="text"
                  value={gSchedule}
                  onChange={(e) => setGSchedule(e.target.value)}
                  placeholder="Masalan: Dush-Chor-Jum 15:00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Oylik to&apos;lov (so&apos;m)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  required
                  value={gFee}
                  onChange={(e) => setGFee(e.target.value)}
                  placeholder="400000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none text-sm font-bold"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setGroupModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingGroup}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  {savingGroup && <Loader2 className="w-4 h-4 animate-spin" />}
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Bulk Coin Action Bar */}
      {tab === "students" && selectMode && selectedIds.size > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 lg:left-72 lg:right-8 z-30 flex justify-center pointer-events-none">
          <button
            onClick={openBulkCoinModal}
            className="pointer-events-auto inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-xl shadow-amber-500/30 transition active:scale-95"
          >
            <span className="text-lg leading-none" aria-hidden="true">🪙</span>
            Coin qo&apos;shish / ayirish ({selectedIds.size} ta o&apos;quvchi)
          </button>
        </div>
      )}

      {/* Quick & Bulk Coin Modal */}
      <CoinModal
        open={coinTargets.length > 0}
        onClose={() => setCoinTargets([])}
        students={coinTargets}
        onSuccess={() => {
          loadData();
          setSelectMode(false);
          setSelectedIds(new Set());
        }}
      />
    </div>
  );
}
