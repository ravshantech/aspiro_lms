"use client";

import React from "react";
import { Snowflake } from "lucide-react";

interface FlakeConfig {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
}

// Deterministic snowflake layout (no hydration mismatch, smooth 60fps CSS)
const FLAKES: FlakeConfig[] = [
  { id: 1, left: "3%", size: 13, duration: "13s", delay: "-2s", drift: "22px", opacity: 0.42 },
  { id: 2, left: "9%", size: 11, duration: "16s", delay: "-9s", drift: "-18px", opacity: 0.36 },
  { id: 3, left: "15%", size: 15, duration: "14s", delay: "-5s", drift: "26px", opacity: 0.4 },
  { id: 4, left: "22%", size: 12, duration: "18s", delay: "-12s", drift: "-20px", opacity: 0.34 },
  { id: 5, left: "29%", size: 14, duration: "15s", delay: "-3s", drift: "20px", opacity: 0.42 },
  { id: 6, left: "36%", size: 16, duration: "12s", delay: "-8s", drift: "-24px", opacity: 0.38 },
  { id: 7, left: "43%", size: 12, duration: "17s", delay: "-1s", drift: "18px", opacity: 0.36 },
  { id: 8, left: "50%", size: 14, duration: "14s", delay: "-11s", drift: "-22px", opacity: 0.4 },
  { id: 9, left: "57%", size: 15, duration: "15s", delay: "-6s", drift: "24px", opacity: 0.4 },
  { id: 10, left: "64%", size: 11, duration: "19s", delay: "-14s", drift: "-16px", opacity: 0.34 },
  { id: 11, left: "70%", size: 13, duration: "13s", delay: "-4s", drift: "20px", opacity: 0.42 },
  { id: 12, left: "77%", size: 16, duration: "16s", delay: "-10s", drift: "-26px", opacity: 0.38 },
  { id: 13, left: "83%", size: 12, duration: "14s", delay: "-7s", drift: "22px", opacity: 0.4 },
  { id: 14, left: "89%", size: 14, duration: "17s", delay: "-15s", drift: "-18px", opacity: 0.38 },
  { id: 15, left: "94%", size: 15, duration: "12s", delay: "-3s", drift: "18px", opacity: 0.4 },
];

export function WinterVibes() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none"
    >
      {/* Subtle frosty top shimmer line */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-300/60 via-blue-300/70 to-indigo-400/60" />

      {/* Gently rotating snowflakes */}
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="winter-flake absolute top-0 text-sky-300 drop-shadow-[0_0_6px_rgba(125,211,252,0.7)]"
          style={
            {
              left: f.left,
              animationDuration: f.duration,
              animationDelay: f.delay,
              "--flake-drift": f.drift,
              "--flake-opacity": f.opacity,
            } as React.CSSProperties
          }
        >
          <Snowflake
            style={{ width: f.size, height: f.size }}
            strokeWidth={1.75}
          />
        </span>
      ))}
    </div>
  );
}
