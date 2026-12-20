"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardCheck,
  Wallet,
  Gift,
  Users,
  GraduationCap,
  LogOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";

const BASE_NAV_ITEMS = [
  { href: "/admin", label: "Bosh sahifa", icon: LayoutDashboard },
  { href: "/admin/attendance", label: "Davomat", icon: ClipboardCheck },
  { href: "/admin/tuition", label: "To'lovlar", icon: Wallet },
  { href: "/admin/rewards", label: "Sovg'alar", icon: Gift },
  { href: "/admin/students", label: "O'quvchilar", icon: Users },
];

const ADMIN_ONLY_ITEMS = [
  { href: "/admin/teachers", label: "O'qituvchilar", icon: GraduationCap },
];

export function AdminShell({
  adminName,
  role = "admin",
  children,
}: {
  adminName: string;
  role?: "admin" | "teacher";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();

  const navItems =
    role === "admin" ? [...BASE_NAV_ITEMS, ...ADMIN_ONLY_ITEMS] : BASE_NAV_ITEMS;
  const panelLabel = role === "admin" ? "Admin Panel" : "O'qituvchi Paneli";
  const roleLabel = role === "admin" ? "Administrator" : "O'qituvchi";

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    showToast("Tizimdan chiqdingiz", "info");
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="p-5 flex items-center gap-3 border-b border-slate-100">
          <div className="w-11 h-11 rounded-full bg-white border border-slate-200 shadow-sm overflow-hidden shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.jpg"
              alt="Aspiro Academy"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="font-extrabold text-slate-900 text-base leading-tight">
              Aspiro Academy
            </div>
            <div className="text-[11px] font-semibold text-brand-600">
              {panelLabel}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? "text-brand-600" : "text-slate-400"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {adminName}
              </div>
              <div className="text-[11px] text-slate-500">{roleLabel}</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
              title="Chiqish"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.jpg"
              alt="Aspiro Academy"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="font-extrabold text-slate-900 text-sm block leading-none">
              {role === "admin" ? "Aspiro Admin" : "Aspiro O'qituvchi"}
            </span>
            <span className="text-[11px] text-slate-500">{adminName}</span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
        >
          <LogOut className="w-4 h-4" />
          Chiqish
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-bottom">
        <div
          className={`grid h-16 max-w-lg mx-auto ${
            navItems.length === 6 ? "grid-cols-6" : "grid-cols-5"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                  active ? "text-brand-600" : "text-slate-500"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[64px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
