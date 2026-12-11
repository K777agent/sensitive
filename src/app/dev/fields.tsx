"use client";

import { POINTER_SPEED_MULTIPLIERS } from "@/core/aos";

export function NumField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="text-sm">
      <span className="block text-zinc-400">{label}</span>
      <input
        type="number"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-28 rounded bg-zinc-800 px-2 py-1"
      />
    </label>
  );
}

export function PointerSpeedField({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="text-sm">
      <span className="block text-zinc-400">Windows 포인터 속도</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="rounded bg-zinc-800 px-2 py-1">
        {POINTER_SPEED_MULTIPLIERS.map((m, i) => (
          <option key={i} value={i + 1}>
            {i + 1}칸 (×{m}){i + 1 === 6 ? " 기본" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
