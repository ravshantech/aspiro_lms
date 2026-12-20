import React from "react";
import Link from "next/link";
import { Home } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center border border-slate-200/80 shadow-soft space-y-4">
        <div className="text-5xl font-extrabold text-brand-600">404</div>
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Sahifa topilmadi
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Siz qidirgan sahifa mavjud emas yoki ko&apos;chirilgan.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition"
        >
          <Home className="w-4 h-4" />
          Bosh sahifaga qaytish
        </Link>
      </div>
    </div>
  );
}
