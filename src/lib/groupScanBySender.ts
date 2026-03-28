import type { ScanResultItem } from "@/lib/api";

/**
 * Groups scan results by sender email (case-insensitive), sorted newest-first within each group.
 * Returns a Map keyed by lowercase sender email.
 */
export function groupScanBySenderEmail(results: ScanResultItem[]): Map<string, ScanResultItem[]> {
  const map = new Map<string, ScanResultItem[]>();
  for (const r of results) {
    const key = r.sender_email.toLowerCase();
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  for (const group of map.values()) {
    group.sort(
      (a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime()
    );
  }
  return map;
}
