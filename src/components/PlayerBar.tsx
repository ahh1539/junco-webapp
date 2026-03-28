import { Pause, Play, Volume2 } from "lucide-react";
import { Slider } from "@base-ui/react/slider";
import { Link } from "react-router";
import { usePlayerStore } from "@/stores/playerStore";
import { FrequencyVisualizer } from "./FrequencyVisualizer";

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function PlayerBar() {
  // Subscribe to UI-relevant state (these cause re-renders, which is fine — they're low-frequency)
  const currentEpisode = usePlayerStore((s) => s.currentEpisode);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const analyserNode = usePlayerStore((s) => s.analyserNode);

  // Actions — read from getState() to avoid re-renders on action reference changes
  const { pause, resume, seek, setVolume } = usePlayerStore.getState();

  if (!currentEpisode) return null;

  function handlePlayPause() {
    if (isPlaying) {
      pause();
    } else {
      resume();
    }
  }

  const seekSlider = (
    <Slider.Root
      value={currentTime}
      onValueChange={(val) => seek(Array.isArray(val) ? val[0] : val)}
      min={0}
      max={duration || 1}
      step={0.1}
      className="w-full"
    >
      <Slider.Control className="relative flex h-5 items-center cursor-pointer">
        <Slider.Track className="relative h-1 w-full rounded-full bg-white/10">
          <Slider.Indicator className="rounded-full bg-primary" />
          <Slider.Thumb
            aria-label="Seek position"
            className="block h-3 w-3 rounded-full bg-primary shadow focus-visible:outline-2 focus-visible:outline-ring"
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );

  const playPauseBtn = (
    <button
      onClick={handlePlayPause}
      aria-label={isPlaying ? "Pause" : "Play"}
      className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
    >
      {isPlaying
        ? <Pause size={18} fill="currentColor" />
        : <Play size={18} fill="currentColor" />
      }
    </button>
  );

  return (
    <div className="fixed left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-sm bottom-[60px] md:bottom-0">

      {/* ── Mobile layout (< md) ── */}
      <div className="flex md:hidden flex-col px-4 pt-3 pb-2 gap-2">
        {/* Row 1: title + play button */}
        <div className="flex items-center gap-3">
          <Link to={`/episodes/${currentEpisode.id}`} className="flex-1 min-w-0 group">
            <p className="text-sm font-medium text-foreground truncate leading-tight group-hover:text-primary transition-colors">
              {currentEpisode.title}
            </p>
            <p className="text-xs text-muted-foreground">{currentEpisode.episode_date}</p>
          </Link>
          {playPauseBtn}
        </div>
        {/* Row 2: seek bar */}
        <div className="flex items-center gap-2">
          <span className="flex-shrink-0 text-xs text-muted-foreground tabular-nums w-8 text-right">
            {formatTime(currentTime)}
          </span>
          <div className="flex-1">{seekSlider}</div>
          <span className="flex-shrink-0 text-xs text-muted-foreground tabular-nums w-8">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* ── Desktop layout (≥ md) ── */}
      <div className="hidden md:flex items-center h-[80px] px-4 gap-4">

        {/* Episode info — left */}
        <Link to={`/episodes/${currentEpisode.id}`} className="flex-shrink-0 w-48 min-w-0 group">
          <p className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">{currentEpisode.title}</p>
          <p className="text-xs text-muted-foreground">{currentEpisode.episode_date}</p>
        </Link>

        {playPauseBtn}

        {/* Seek bar + time display */}
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <span className="flex-shrink-0 text-xs text-muted-foreground tabular-nums w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <div className="flex-1">{seekSlider}</div>
          <span className="flex-shrink-0 text-xs text-muted-foreground tabular-nums w-10">
            {formatTime(duration)}
          </span>
        </div>

        {/* Frequency visualizer */}
        <div className="flex-shrink-0 w-32 h-10">
          <FrequencyVisualizer analyserNode={analyserNode} className="w-full h-full" />
        </div>

        {/* Volume control */}
        <div className="flex-shrink-0 flex items-center gap-2 w-28">
          <Volume2 size={14} className="text-muted-foreground flex-shrink-0" aria-hidden="true" />
          <Slider.Root
            value={volume}
            onValueChange={(val) => setVolume(Array.isArray(val) ? val[0] : val)}
            min={0}
            max={1}
            step={0.01}
            className="flex-1"
          >
            <Slider.Control className="relative flex h-5 items-center cursor-pointer">
              <Slider.Track className="relative h-1 w-full rounded-full bg-white/10">
                <Slider.Indicator className="rounded-full bg-primary" />
                <Slider.Thumb
                  aria-label="Volume"
                  className="block h-3 w-3 rounded-full bg-primary shadow focus-visible:outline-2 focus-visible:outline-ring"
                />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </div>

      </div>
    </div>
  );
}
