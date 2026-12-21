import React from "react";

export function CoinIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 select-none ring-1 ring-amber-600/40 shadow-sm ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/coin.png"
        alt=""
        className="w-full h-full object-cover scale-[1.22] contrast-110 saturate-125"
      />
    </span>
  );
}
