import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";
import { apiFetch, retryEpisode } from "@/lib/api";
import { formatCalendarDate } from "@/lib/formatDate";
import { formatDuration } from "@/lib/utils";
import { usePlayerStore } from "@/stores/playerStore";
import type { PlayerEpisode } from "@/stores/playerStore";
import { Play, Pause, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PixelRecord } from "@/components/PixelRecord";
import { Skeleton } from "@/components/ui/skeleton";

interface EpisodeDetail {
  id: string;
  title: string;
  episode_date: string;
  episode_number: number;
  script: string;
  status: string;
  error_message: string | null;
  audio_url: string | null;
  duration_seconds: number | null;
  published_at: string | null;
}

function EpisodeDetailSkeleton() {
  return (
    <div data-testid="episode-detail-skeleton" className="max-w-3xl mx-auto">
      <Skeleton className="h-4 w-28 mb-8" />
      <div className="flex justify-center mb-8">
        <Skeleton className="w-64 h-64 rounded-full" />
      </div>
      <Skeleton className="h-9 w-3/4 mb-2" />
      <Skeleton className="h-4 w-24 mb-1" />
      <Skeleton className="h-4 w-16 mb-6" />
      <Skeleton className="h-11 w-28 rounded-lg mb-8" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className={`h-4 ${i % 5 === 4 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
    </div>
  )
}

export function EpisodeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [episode, setEpisode] = useState<EpisodeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const PENDING_STATUSES = new Set(["pending", "summarizing", "generating_audio"]);

  const playEpisode = usePlayerStore((s) => s.playEpisode);
  const currentEpisode = usePlayerStore((s) => s.currentEpisode);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  const isThisPlaying = currentEpisode?.id === id && isPlaying;

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<EpisodeDetail>(`/episodes/${id}`, { signal: controller.signal })
      .then((data) => setEpisode(data))
      .catch(() => {
        if (controller.signal.aborted) return;
        setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const inProgress = episode ? PENDING_STATUSES.has(episode.status) : false;
  useEffect(() => {
    if (!id || !inProgress) return;
    const interval = setInterval(() => {
      void apiFetch<EpisodeDetail>(`/episodes/${id}`).then(setEpisode).catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [id, inProgress]);

  async function handleRetry() {
    if (!id) return;
    setRetrying(true);
    try {
      await retryEpisode(id);
      toast.success("Retry started — this page will update shortly.");
      const data = await apiFetch<EpisodeDetail>(`/episodes/${id}`);
      setEpisode(data);
      setTimeout(() => {
        void apiFetch<EpisodeDetail>(`/episodes/${id}`).then(setEpisode).catch(() => {});
      }, 2000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to retry";
      toast.error(msg.replace(/^API error \d+: /, ""));
    } finally {
      setRetrying(false);
    }
  }

  function handlePlayPause() {
    if (!episode) return;
    if (isThisPlaying) {
      usePlayerStore.getState().pause();
    } else if (currentEpisode?.id === id) {
      usePlayerStore.getState().resume();
    } else {
      const playerEp: PlayerEpisode = {
        id: episode.id,
        title: episode.title,
        episode_date: episode.episode_date,
        duration_seconds: episode.duration_seconds,
        status: episode.status,
        audio_url: episode.audio_url,
      };
      playEpisode(playerEp);
    }
  }

  if (loading) {
    return <EpisodeDetailSkeleton />;
  }

  if (notFound || !episode) {
    return (
      <div className="flex flex-col items-center justify-center text-center gap-4" style={{ minHeight: "40vh" }}>
        <p className="text-foreground font-medium">Episode not found</p>
        <p className="text-muted-foreground text-sm max-w-xs">
          This episode may have been removed or the link is invalid.
        </p>
        <Link
          to="/episodes"
          className="text-primary hover:text-primary/80 text-sm transition-colors"
        >
          ← Back to Episodes
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-up max-w-3xl mx-auto">
      {/* Back link */}
      <Link
        to="/episodes"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
      >
        <ArrowLeft size={16} />
        Back to Episodes
      </Link>

      {/* Record player hero */}
      <div className="flex justify-center mb-8">
        <PixelRecord className="w-64 h-64" />
      </div>

      {/* Metadata header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground mb-2">
          {episode.title}
        </h1>
        <p className="text-muted-foreground">
          {formatCalendarDate(episode.episode_date)}
        </p>
        {episode.duration_seconds != null && (
          <p className="text-sm text-muted-foreground mt-1">
            {formatDuration(episode.duration_seconds)}
          </p>
        )}
      </div>

      {inProgress && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden />
          <span>Generating your podcast… This page refreshes automatically.</span>
        </div>
      )}

      {episode.status === "failed" && (
        <div className="mb-6 rounded-lg border border-destructive/35 bg-destructive/10 px-4 py-3">
          <p className="text-sm font-medium text-destructive mb-2">Generation failed</p>
          {episode.error_message ? (
            <p className="text-sm text-destructive/90 mb-3 whitespace-pre-wrap break-words">
              {episode.error_message}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={retrying}
            onClick={() => void handleRetry()}
          >
            {retrying ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Retrying…
              </>
            ) : (
              "Retry generation"
            )}
          </Button>
        </div>
      )}

      {/* Play/Pause button */}
      <button
        onClick={handlePlayPause}
        disabled={!episode.audio_url}
        aria-label={isThisPlaying ? "Pause episode" : "Play episode"}
        className="flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors mb-8 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isThisPlaying
          ? <Pause size={18} fill="currentColor" />
          : <Play size={18} fill="currentColor" />
        }
        {isThisPlaying ? "Pause" : "Play"}
      </button>

      {/* Script */}
      <div className="prose prose-invert max-w-none">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Transcript
        </h2>
        <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">
          {episode.script || (episode.status === "failed" ? "—" : "")}
        </p>
      </div>
    </div>
  );
}
