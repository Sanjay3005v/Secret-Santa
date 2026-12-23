"use client";

const FLAKES = [
  { left: "4%", size: "12px", duration: "13s", delay: "0s" },
  { left: "12%", size: "16px", duration: "17s", delay: "2s" },
  { left: "21%", size: "10px", duration: "11s", delay: "4s" },
  { left: "30%", size: "14px", duration: "15s", delay: "1s" },
  { left: "41%", size: "18px", duration: "19s", delay: "3s" },
  { left: "52%", size: "11px", duration: "12s", delay: "5s" },
  { left: "63%", size: "15px", duration: "16s", delay: "2.5s" },
  { left: "74%", size: "13px", duration: "14s", delay: "0.5s" },
  { left: "84%", size: "17px", duration: "18s", delay: "3.5s" },
  { left: "93%", size: "12px", duration: "13s", delay: "1.5s" },
];

export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake select-none"
          style={{
            left: flake.left,
            fontSize: flake.size,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
