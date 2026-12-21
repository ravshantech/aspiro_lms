import React from "react";

export function CoinIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/coin.png"
      alt=""
      aria-hidden="true"
      className={`inline-block object-contain shrink-0 select-none ${className}`}
    />
  );
}
