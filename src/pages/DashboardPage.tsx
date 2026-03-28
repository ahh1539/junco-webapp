import { useState, useEffect } from "react";
import { Link } from "react-router";
import { apiFetch } from "@/lib/api";
import { formatCalendarDate } from "@/lib/formatDate";
import { formatDuration, statusLabel } from "@/lib/utils";
import { Headphones, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface NewsletterSender {
  id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  created_at: string;
}

interface EpisodeListItem {
  id: string;
  title: string;
  episode_date: string;
  status: string;
  duration_seconds: number | null;
}

function DashboardSkeleton() {
  return (
    <div data-testid="dashboard-skeleton" className="flex flex-col gap-10">
      {/* Header row: title + count */}
      <div className="flex items-baseline justify-between">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
      {/* Featured episode: icon square + two text lines */}
      <div className="flex items-center gap-5 px-4 py-5">
        <Skeleton className="h-14 w-14 rounded-lg flex-shrink-0" />
        <div className="flex flex-col gap-2 flex-1">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      {/* Recent episodes: 3 placeholder rows */}
      <div className="flex flex-col gap-3 px-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4 py-2">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3 flex-1" />
            <Skeleton className="h-3 w-8" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const [senders, setSenders] = useState<NewsletterSender[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<Error | null>(null);

  if (fetchError) throw fetchError;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      apiFetch<NewsletterSender[]>("/newsletters", { signal: controller.signal }),
      apiFetch<EpisodeListItem[]>("/episodes", { signal: controller.signal }),
    ])
      .then(([sendersData, episodesData]) => {
        setSenders(sendersData);
        setEpisodes(episodesData);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setFetchError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const hasEpisodes = episodes.length > 0;

  // Empty state — no episodes yet
  if (!hasEpisodes) {
    return (
      <div
        className="animate-fade-up flex flex-col items-center justify-center text-center"
        style={{ minHeight: "55vh" }}
      >
        <Headphones
          size={40}
          strokeWidth={1}
          className="text-primary/40"
        />
        <h2
          className="text-foreground mt-6"
          style={{ fontSize: "clamp(24px, 3vw, 32px)", fontWeight: 600, lineHeight: 1.2 }}
        >
          Your inbox, out loud.
        </h2>
        <p
          className="text-muted-foreground mt-3"
          style={{ maxWidth: "360px", fontSize: "14px", lineHeight: 1.6 }}
        >
          Add a newsletter and we'll turn each issue into a podcast episode — delivered daily.
        </p>
        <Link
          to="/newsletters"
          viewTransition
          className="cta-group mt-8 flex items-center gap-2"
          style={{ padding: "8px 0" }}
        >
          <span className="cta-text">Add your first newsletter</span>
          <span className="cta-arrow">
            <ArrowRight size={16} strokeWidth={1.5} />
          </span>
        </Link>
      </div>
    );
  }

  // Populated state — latest episode front and center
  const latest = episodes[0];
  const rest = episodes.slice(1, 4);

  return (
    <div className="flex flex-col gap-10">
      {/* Header */}
      <div className="animate-fade-up flex justify-end">
        <span className="text-muted-foreground text-xs">
          {episodes.length} episode{episodes.length !== 1 ? "s" : ""} · {senders.length} source{senders.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Featured episode */}
      <Link
        to={`/episodes/${latest.id}`}
        viewTransition
        className="animate-fade-up delay-100 group -mx-4 flex items-center gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/30"
      >
        <div
          className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: "var(--primary-subtle)" }}
        >
          <Headphones size={24} strokeWidth={1.5} className="text-primary" />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <span className="text-foreground text-base font-medium group-hover:text-primary transition-colors">
            {latest.title}
          </span>
          <span className="text-muted-foreground text-sm">
            {formatCalendarDate(latest.episode_date, { includeYear: false })}
            {latest.duration_seconds ? ` · ${formatDuration(latest.duration_seconds)}` : ""}
            {` · ${statusLabel(latest.status)}`}
          </span>
        </div>
        <ArrowRight size={16} strokeWidth={1.5} className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </Link>

      {/* Recent episodes */}
      {rest.length > 0 && (
        <div className="animate-fade-up delay-200 flex flex-col gap-1">
          <span className="text-muted-foreground text-xs uppercase tracking-wider mb-2 px-4">
            Recent
          </span>
          {rest.map((ep) => (
            <Link
              key={ep.id}
              to={`/episodes/${ep.id}`}
              viewTransition
              className="group -mx-4 flex items-center gap-4 rounded-lg px-4 py-3 transition-colors hover:bg-muted/30"
            >
              <span className="text-muted-foreground text-sm" style={{ minWidth: "48px" }}>
                {formatCalendarDate(ep.episode_date, { includeYear: false })}
              </span>
              <span className="text-foreground text-sm font-medium flex-1 truncate group-hover:text-primary transition-colors">
                {ep.title}
              </span>
              <span className="text-muted-foreground text-xs">
                {ep.duration_seconds ? formatDuration(ep.duration_seconds) : statusLabel(ep.status)}
              </span>
            </Link>
          ))}

          {episodes.length > 4 && (
            <Link
              to="/episodes"
              viewTransition
              className="text-muted-foreground hover:text-foreground mt-2 px-4 text-sm transition-colors"
            >
              View all episodes →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
