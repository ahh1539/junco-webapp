import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number | null): string {
  if (seconds == null) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    published: "Published",
    pending: "Pending",
    summarizing: "Summarizing",
    generating_audio: "Generating audio",
    failed: "Failed",
  };
  return map[status] ?? status;
}
