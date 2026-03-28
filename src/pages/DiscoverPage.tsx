import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  discoveryNewsletters,
  uniqueCategories,
  type DiscoveryNewsletter,
} from "@/lib/discoveryCatalog";
import { useAuth } from "@/contexts/AuthContext";
import { SenderAvatar } from "@/components/SenderAvatar";
import { buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import { Copy, Check, ExternalLink, Search, Sparkles, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

const CHROMATIC_PALETTE = [
  "#38bdf8", "#6366f1", "#8b5cf6", "#a78bfa",
  "#3b82f6", "#7c3aed", "#06b6d4",
];

function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function BitGridArt({ seed: seedStr, size = 60 }: { seed: string; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const COLS = 10;
  const ROWS = 6;
  const logicalW = size * 2;
  const logicalH = size;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const seed = seedStr.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const rand = seededRand(seed);
    const cellW = logicalW / COLS;
    const cellH = logicalH / ROWS;

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        ctx.fillStyle = CHROMATIC_PALETTE[Math.floor(rand() * CHROMATIC_PALETTE.length)];
        ctx.fillRect(col * cellW, row * cellH, cellW, cellH);
      }
    }
  }, [seedStr, logicalW, logicalH]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: `${size}px`,
        objectFit: "cover",
        objectPosition: "center",
        display: "block",
        imageRendering: "pixelated",
      }}
      aria-hidden="true"
    />
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function HeroArt({ seed }: { seed: string }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    return (
      <div
        className="w-full rounded-xl overflow-hidden"
        style={{
          height: 60,
          background: "linear-gradient(135deg, oklch(0.45 0.12 265), oklch(0.4 0.1 220))",
        }}
        aria-hidden="true"
      />
    );
  }
  return <BitGridArt seed={seed} />;
}

function matchesSearch(entry: DiscoveryNewsletter, q: string): boolean {
  if (!q.trim()) return true;
  const n = q.trim().toLowerCase();
  return (
    entry.name.toLowerCase().includes(n) ||
    entry.description.toLowerCase().includes(n) ||
    entry.email_domain.toLowerCase().includes(n) ||
    entry.category.toLowerCase().includes(n)
  );
}

function DiscoverCard({
  entry,
  inboxEmail,
  onCopyInbox,
}: {
  entry: DiscoveryNewsletter;
  inboxEmail: string | null;
  onCopyInbox: () => void;
}) {
  const syntheticEmail = `newsletter@${entry.email_domain}`;

  return (
    <article
      className="flex flex-col overflow-hidden rounded-xl border border-border/50 transition-shadow hover:shadow-lg/5"
      style={{ backgroundColor: "var(--card-translucent)" }}
    >
      <div className="relative shrink-0 border-b border-border/40">
        <HeroArt seed={entry.name + entry.email_domain} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-3">
        <div className="flex gap-3">
          <SenderAvatar email={syntheticEmail} displayName={entry.name} size={44} />
          <div className="min-w-0 flex-1">
            <h3 className="text-foreground font-semibold leading-snug tracking-tight line-clamp-2">
              {entry.name}
            </h3>
            <span
              className="mt-1 inline-block rounded-full border border-border/60 px-2 py-0.5 text-muted-foreground text-[11px] font-medium"
              title={entry.category}
            >
              {entry.category}
            </span>
          </div>
        </div>
        <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3">{entry.description}</p>
        <p className="text-muted-foreground/80 font-mono text-xs truncate" title={entry.email_domain}>
          {entry.email_domain}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <a
            href={entry.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Sign up for ${entry.name} (opens in new tab)`}
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "inline-flex gap-1.5")}
          >
            <ExternalLink className="size-3.5" aria-hidden />
            Sign up
          </a>
          {inboxEmail && (
            <button
              type="button"
              onClick={onCopyInbox}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Copy email
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function DiscoverPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [copiedInbox, setCopiedInbox] = useState(false);

  const categories = useMemo(() => uniqueCategories(discoveryNewsletters), []);

  const filtered = useMemo(() => {
    return discoveryNewsletters.filter((e) => {
      if (category && e.category !== category) return false;
      return matchesSearch(e, query);
    });
  }, [query, category]);

  async function copyInbox() {
    if (!user?.inbox_email) return;
    try {
      await navigator.clipboard.writeText(user.inbox_email);
      setCopiedInbox(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedInbox(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-4">
      <header className="flex flex-col gap-3 animate-fade-up">
        <div className="flex items-center gap-2 text-primary">
          <Sparkles className="size-6" strokeWidth={1.5} aria-hidden />
          <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">
            Curated picks
          </span>
        </div>
        <h2 className="text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
          Discover newsletters
        </h2>
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
          Open a signup page, then use your newsletter email when the form asks for your address. After mail arrives,
          add the sender on{" "}
          <Link to="/newsletters" viewTransition className="text-primary hover:underline">
            Newsletters
          </Link>{" "}
          so it flows into your daily episode.
        </p>
      </header>

      {user?.inbox_email ? (
        <div
          className="animate-fade-up rounded-xl border border-border/50 p-5"
          style={{ backgroundColor: "var(--card-translucent)", animationDelay: "60ms" }}
        >
          <div className="flex items-start gap-4">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: "oklch(0.70 0.14 265 / 0.12)" }}
            >
              <Inbox size={20} style={{ color: "oklch(0.70 0.14 265)" }} aria-hidden />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">
                Your newsletter email
              </span>
              <div className="flex items-center gap-2">
                <span className="text-foreground font-mono text-sm truncate">{user.inbox_email}</span>
                <button
                  type="button"
                  onClick={copyInbox}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted/60 flex-shrink-0 rounded-md p-1.5 transition-colors"
                  aria-label="Copy newsletter email address"
                >
                  {copiedInbox ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
              <span className="text-muted-foreground mt-0.5 text-xs">
                Paste this address when subscribing to any newsletter below.
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground animate-fade-up text-sm" style={{ animationDelay: "60ms" }}>
          Your personal newsletter inbox address will appear here when inbound email is enabled for your account.
        </p>
      )}

      <div className="flex flex-col gap-4 animate-fade-up" style={{ animationDelay: "100ms" }}>
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, topic, or domain…"
            className="border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-ring h-10 w-full rounded-lg border pl-10 pr-3 text-sm outline-none focus-visible:ring-2"
            aria-label="Search newsletters"
          />
        </div>

        <div
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="toolbar"
          aria-label="Filter by category"
        >
          <button
            type="button"
            onClick={() => setCategory(null)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              category === null
                ? "border-primary bg-primary/15 text-primary"
                : "border-border/60 text-muted-foreground hover:border-border hover:text-foreground"
            )}
            aria-pressed={category === null}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                category === c
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border/60 text-muted-foreground hover:border-border hover:text-foreground"
              )}
              aria-pressed={category === c}
            >
              {c}
            </button>
          ))}
        </div>

        <p className="text-muted-foreground text-sm">
          {filtered.length} newsletter{filtered.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((entry) => (
          <DiscoverCard
            key={entry.name + entry.url}
            entry={entry}
            inboxEmail={user?.inbox_email ?? null}
            onCopyInbox={copyInbox}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-muted-foreground py-12 text-center text-sm">No newsletters match your filters.</p>
      )}
    </div>
  );
}
