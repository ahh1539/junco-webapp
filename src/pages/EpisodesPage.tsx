import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router";
import { apiFetch, retryEpisode } from "@/lib/api";
import { formatCalendarDate } from "@/lib/formatDate";
import { SenderAvatar } from "@/components/SenderAvatar";
import { formatDuration, statusLabel } from "@/lib/utils";
import { usePlayerStore } from "@/stores/playerStore";
import type { PlayerEpisode } from "@/stores/playerStore";
import { Headphones, Clock, Play, Pause, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface EpisodeSender {
  email: string;
  display_name: string | null;
}

interface EpisodeListItem {
  id: string;
  title: string;
  episode_date: string;
  status: string;
  error_message: string | null;
  duration_seconds: number | null;
  audio_url: string | null;
  source_senders: EpisodeSender[];
}

type FilterTab = "all" | "published" | "pending" | "failed";

/** Status badge: opaque backgrounds for readability over chromatic art. */
const statusBadge: Record<string, string> = {
  published: "bg-[oklch(0.18_0.04_155)] text-[oklch(0.72_0.16_155)] ring-1 ring-[oklch(0.65_0.15_155/0.25)]",
  pending: "bg-[oklch(0.18_0.04_88)] text-[oklch(0.82_0.14_88)] ring-1 ring-[oklch(0.78_0.14_88/0.25)]",
  failed: "bg-[oklch(0.18_0.04_27)] text-status-error ring-1 ring-status-error/25",
  summarizing: "bg-[oklch(0.18_0.04_265)] text-status-info ring-1 ring-status-info/25",
  generating_audio: "bg-[oklch(0.18_0.04_265)] text-status-info ring-1 ring-status-info/25",
};

/* ---------- Chromatic bit-grid art ---------- */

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

function BitGridArt({ seed: seedStr, size = 140 }: { seed: string; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const COLS = 10;
  const ROWS = 6;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const seed = seedStr.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const rand = seededRand(seed);
    const cellW = canvas.width / COLS;
    const cellH = canvas.height / ROWS;

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        ctx.fillStyle = CHROMATIC_PALETTE[Math.floor(rand() * CHROMATIC_PALETTE.length)];
        ctx.fillRect(col * cellW, row * cellH, cellW, cellH);
      }
    }
  }, [seedStr]);

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size}
      style={{ width: "100%", height: `${size}px`, display: "block", imageRendering: "pixelated" }}
      aria-hidden="true"
    />
  );
}

/* ---------- Tabs ---------- */

const TABS: { label: string; value: FilterTab }[] = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Pending", value: "pending" },
  { label: "Failed", value: "failed" },
];

/* ---------- Skeleton ---------- */

function EpisodesSkeleton() {
  return (
    <div data-testid="episodes-skeleton" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="rounded-2xl overflow-hidden border border-border/30 bg-card/30">
          <Skeleton className="h-[140px] w-full rounded-none" />
          <div className="p-5 flex flex-col gap-3">
            <Skeleton className="h-4 w-4/5" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Page ---------- */

export function EpisodesPage() {
  const [episodes, setEpisodes] = useState<EpisodeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<Error | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [retryingIds, setRetryingIds] = useState<Set<string>>(new Set());

  const currentEpisode = usePlayerStore((s) => s.currentEpisode);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  if (fetchError) throw fetchError;

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<EpisodeListItem[]>("/episodes", { signal: controller.signal })
      .then((data) => setEpisodes(data))
      .catch((e) => {
        if (controller.signal.aborted) return;
        setFetchError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const PENDING_STATUSES = new Set(["pending", "summarizing", "generating_audio"]);

  const filtered = useMemo(
    () => {
      if (activeFilter === "all") return episodes;
      if (activeFilter === "pending") return episodes.filter((e) => PENDING_STATUSES.has(e.status));
      return episodes.filter((e) => e.status === activeFilter);
    },
    [episodes, activeFilter]
  );

  const hasInProgress = episodes.some((e) => PENDING_STATUSES.has(e.status));
  useEffect(() => {
    if (!hasInProgress) return;
    const interval = setInterval(() => {
      apiFetch<EpisodeListItem[]>("/episodes")
        .then(setEpisodes)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [hasInProgress]);

  async function handleRetry(episodeId: string) {
    setRetryingIds((prev) => new Set(prev).add(episodeId));
    try {
      await retryEpisode(episodeId);
      toast.success("Retry started — the episode will update shortly.");
      const data = await apiFetch<EpisodeListItem[]>("/episodes");
      setEpisodes(data);
      setTimeout(() => {
        void apiFetch<EpisodeListItem[]>("/episodes").then(setEpisodes).catch(() => {});
      }, 2000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to retry";
      toast.error(msg.replace(/^API error \d+: /, ""));
    } finally {
      setRetryingIds((prev) => {
        const next = new Set(prev);
        next.delete(episodeId);
        return next;
      });
    }
  }

  function handlePlayPause(e: React.MouseEvent, ep: EpisodeListItem) {
    e.preventDefault();
    e.stopPropagation();

    const store = usePlayerStore.getState();
    const isThisPlaying = currentEpisode?.id === ep.id && isPlaying;

    if (isThisPlaying) {
      store.pause();
    } else if (currentEpisode?.id === ep.id) {
      store.resume();
    } else {
      const playerEp: PlayerEpisode = {
        id: ep.id,
        title: ep.title,
        episode_date: ep.episode_date,
        duration_seconds: ep.duration_seconds,
        status: ep.status,
        audio_url: ep.audio_url,
      };
      store.playEpisode(playerEp);
    }
  }

  return (
    <div className="animate-fade-up">
      <div
        role="tablist"
        aria-label="Filter episodes"
        className="flex gap-1 mb-6 overflow-x-auto scrollbar-none -mx-1 px-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            id={`tab-${tab.value}`}
            aria-selected={activeFilter === tab.value}
            aria-controls={`tabpanel-${tab.value}`}
            data-testid={`tab-${tab.label}`}
            onClick={() => setActiveFilter(tab.value)}
            className={
              "px-4 py-2.5 sm:py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 " +
              (activeFilter === tab.value
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground active:bg-muted/60")
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`tabpanel-${activeFilter}`}
        aria-labelledby={`tab-${activeFilter}`}
      >
      {loading && <EpisodesSkeleton />}

      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center text-center py-16 gap-4">
          <Headphones size={36} strokeWidth={1} className="text-primary/40" />
          <p className="text-muted-foreground text-sm max-w-xs">
            No episodes yet. Add a newsletter source and your first episode will be generated overnight.
          </p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
          {filtered.map((ep) => {
            const primarySender = ep.source_senders[0] ?? null;
            const senderCount = ep.source_senders.length;
            const isThisPlaying = currentEpisode?.id === ep.id && isPlaying;
            const hasAudio = !!ep.audio_url;

            return (
              <div
                key={ep.id}
                className="group relative flex h-full flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-border/30 bg-card/30 backdrop-blur-md transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 active:scale-[0.98]"
              >
              <Link
                to={"/episodes/" + ep.id}
                className="flex min-h-0 flex-1 flex-col text-inherit no-underline"
              >
                {/* Art section */}
                <div className="relative aspect-[16/9] overflow-hidden">
                  <div className="h-full w-full transition-transform duration-500 group-hover:scale-110">
                    <BitGridArt seed={ep.id} size={140} />
                  </div>

                  {/* Gradient — strong at bottom for play button contrast */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                  {/* Status badge — top-left with solid dark bg */}
                  <span
                    className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-10 inline-flex items-center rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium ${
                      statusBadge[ep.status] ?? "bg-muted text-muted-foreground ring-1 ring-border/50"
                    }`}
                  >
                    {statusLabel(ep.status)}
                  </span>

                  {/* Play/Pause button — bottom-right, always visible */}
                  {hasAudio && (
                    <button
                      onClick={(e) => handlePlayPause(e, ep)}
                      aria-label={isThisPlaying ? `Pause ${ep.title}` : `Play ${ep.title}`}
                      className={`absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-10 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full shadow-lg shadow-black/40 transition-all duration-200 group-hover:scale-110 active:scale-95 ${
                        isThisPlaying
                          ? "bg-[oklch(0.12_0_0)] scale-110"
                          : "bg-[oklch(0.12_0_0)] hover:bg-[oklch(0.15_0_0)]"
                      }`}
                    >
                      {isThisPlaying ? (
                        <Pause size={17} fill="currentColor" className="text-primary" />
                      ) : (
                        <Play size={17} fill="currentColor" className="text-primary ml-0.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Content section */}
                <div className="flex flex-col gap-2 sm:gap-3 p-3 sm:p-4 pt-2.5 sm:pt-3.5">
                  <h3 className="font-semibold text-foreground text-[13px] sm:text-base leading-snug truncate transition-colors duration-200 group-hover:text-primary">
                    {ep.title}
                  </h3>

                  {primarySender && (
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <SenderAvatar email={primarySender.email} displayName={primarySender.display_name} size={20} />
                      <span className="text-[11px] sm:text-xs text-muted-foreground truncate">
                        {primarySender.display_name ?? primarySender.email}
                        {senderCount > 1 && (
                          <span className="text-muted-foreground/50"> +{senderCount - 1}</span>
                        )}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-border/30 pt-2 sm:pt-3 text-[11px] sm:text-xs text-muted-foreground">
                    <span>{formatCalendarDate(ep.episode_date)}</span>
                    {ep.duration_seconds != null && (
                      <span className="flex items-center gap-1">
                        <Clock size={10} className="sm:size-[11px]" />
                        {formatDuration(ep.duration_seconds)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>

              {ep.status === "failed" && (
                <div className="border-t border-border/30 p-2.5 sm:p-3 flex flex-col gap-2">
                  {ep.error_message ? (
                    <p className="text-[10px] sm:text-xs text-destructive leading-snug line-clamp-3">
                      {ep.error_message}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full h-8 text-xs"
                    disabled={retryingIds.has(ep.id)}
                    onClick={(e) => {
                      e.preventDefault();
                      void handleRetry(ep.id);
                    }}
                  >
                    {retryingIds.has(ep.id) ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Retrying…
                      </>
                    ) : (
                      "Retry generation"
                    )}
                  </Button>
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
