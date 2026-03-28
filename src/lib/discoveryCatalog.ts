import raw from "../../../discovery-newsletters.json";

export interface DiscoveryNewsletter {
  name: string;
  description: string;
  url: string;
  email_domain: string;
  category: string;
}

function normalizeEntry(e: unknown): DiscoveryNewsletter {
  const o = e as Record<string, unknown>;
  const cat = o.category;
  return {
    name: String(o.name ?? ""),
    description: String(o.description ?? ""),
    url: String(o.url ?? ""),
    email_domain: String(o.email_domain ?? ""),
    category: typeof cat === "string" && cat.trim() ? cat : "Uncategorized",
  };
}

export const discoveryNewsletters: DiscoveryNewsletter[] = (raw as unknown[]).map(normalizeEntry);

export function uniqueCategories(entries: DiscoveryNewsletter[]): string[] {
  const set = new Set(entries.map((e) => e.category));
  return [...set].sort((a, b) => a.localeCompare(b));
}
