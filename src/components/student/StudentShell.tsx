"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Trophy, Gift, Clock, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";

const STUDENT_NAV = [
  { href: "/student", label: "Asosiy", icon: Home },
  { href: "/student/leaderboard", label: "Reyting", icon: Trophy },
  { href: "/student/rewards", label: "Sovg'alar", icon: Gift },
  { href: "/student/history", label: "Tarix", icon: Clock },
];

export function StudentShell({
  studentName,
  children,
}: {
  studentName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    showToast("Tizimdan chiqdingiz", "info");
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    if (href === "/student") return pathname === "/student";
    return pathname.startsWith(href);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/60 via-slate-50 to-slate-100/80 flex flex-col">
      {/* Sticky Frosted Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-lg border-b border-indigo-100/80">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white border border-indigo-100 shadow-sm overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.jpg"
                alt="Aspiro Academy"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-slate-900 text-sm leading-none tracking-tight">
                Aspiro Academy
              </div>
              <div className="text-[11px] font-medium text-indigo-600 truncate mt-0.5">
                {studentName}
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
            title="Chiqish"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Chiqish</span>
          </button>
        </div>
      </header>

      {/* Main Mobile-First Container */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-5 pb-28">
        {children}
      </main>

      {/* Floating Bottom Navigation Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pt-1 pointer-events-none safe-bottom">
        <nav className="pointer-events-auto max-w-lg mx-auto bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-3xl shadow-soft px-2 py-1.5">
          <div className="grid grid-cols-4 gap-1">
            {STUDENT_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] font-bold transition-all ${
                    active
                      ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/70"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
