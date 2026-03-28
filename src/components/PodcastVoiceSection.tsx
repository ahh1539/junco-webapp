import { useEffect, useState } from "react";
import { ChevronDown, Headphones, Loader2 } from "lucide-react";
import { ApiError, getTtsVoicesCached, patchUserMe, type TTSVoiceItem } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type VoiceUiMode = "loading" | "mistral" | "unavailable" | "error";

type PodcastVoiceSectionProps = {
  /** `modal`: nested in a dialog — no top margin, lighter outer chrome */
  variant?: "page" | "modal";
};

export function PodcastVoiceSection({ variant = "page" }: PodcastVoiceSectionProps) {
  const { user, refreshUser } = useAuth();
  const isModal = variant === "modal";
  const shellClass = isModal
    ? "rounded-xl border-0 bg-transparent px-0 py-0 shadow-none"
    : "mt-6 rounded-xl border border-border/50 px-5 py-4 shadow-sm";
  const shellStyle = isModal ? undefined : { backgroundColor: "var(--card-translucent)" };
  const [mode, setMode] = useState<VoiceUiMode>("loading");
  const [voices, setVoices] = useState<TTSVoiceItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Local selection for preview; saved voice only after "Save as default". */
  const [pendingVoiceId, setPendingVoiceId] = useState<string | null>(null);

  useEffect(() => {
    setPendingVoiceId(user?.mistral_tts_voice_id ?? null);
  }, [user?.mistral_tts_voice_id]);

  useEffect(() => {
    let cancelled = false;
    setMode("loading");
    setLoadError(null);
    getTtsVoicesCached()
      .then((res) => {
        if (cancelled) return;
        if (!res.voice_selection_available) {
          setMode("unavailable");
          return;
        }
        setVoices(res.voices);
        setMode("mistral");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 503) {
          setLoadError("Voice catalog is not available (check server configuration).");
        } else {
          setLoadError("Could not load voices.");
        }
        setMode("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const savedVoiceId = user?.mistral_tts_voice_id ?? null;
  const serverDefaultVoiceId = user?.mistral_default_voice_id?.trim() || null;
  const defaultVoiceFromCatalog = serverDefaultVoiceId
    ? voices.find((v) => v.id === serverDefaultVoiceId)
    : undefined;
  const defaultOptionLabel = defaultVoiceFromCatalog?.name ?? "Server default";
  const voicesForSelect = serverDefaultVoiceId
    ? voices.filter((v) => v.id !== serverDefaultVoiceId)
    : voices;
  const knownVoiceIds = new Set(voices.map((v) => v.id));
  const hasOrphanPending =
    Boolean(pendingVoiceId) && !knownVoiceIds.has(pendingVoiceId as string);

  const isDirty = (pendingVoiceId ?? "") !== (savedVoiceId ?? "");

  async function applyVoice(voiceId: string | null) {
    setSaving(true);
    try {
      await patchUserMe({ mistral_tts_voice_id: voiceId });
      await refreshUser();
      toast.success(voiceId ? "Saved as your default voice" : "Saved — using server default voice");
    } catch {
      toast.error("Couldn't save voice — try again");
    } finally {
      setSaving(false);
    }
  }

  if (mode === "loading") {
    return (
      <div className={shellClass} style={shellStyle}>
        <div className="flex items-center gap-2 mb-3">
          <Headphones size={18} className="text-muted-foreground" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-14 w-full max-w-2xl rounded-xl" />
      </div>
    );
  }

  if (mode === "unavailable") {
    return (
      <div className={shellClass} style={shellStyle}>
        <div className="flex items-start gap-2">
          <Headphones size={18} className="text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <h2 className="text-foreground text-sm font-medium">Podcast voice</h2>
            <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
              In-app voice selection only appears when the API uses{" "}
              <span className="text-foreground/90">Mistral TTS</span> (
              <code className="text-[11px] bg-muted/80 px-1 py-0.5 rounded">TTS_PROVIDER=mistral</code>
              ). If your server uses Gemini TTS or another provider, the voice is fixed in server configuration
              and there is nothing to pick here.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "error" && loadError) {
    return (
      <div className={shellClass} style={shellStyle}>
        <div className="flex items-center gap-2 mb-1">
          <Headphones size={18} className="text-muted-foreground" />
          <span className="text-foreground text-sm font-medium">Podcast voice</span>
        </div>
        <p className="text-muted-foreground text-xs">{loadError}</p>
      </div>
    );
  }

  const previewAudioVoice =
    pendingVoiceId === null
      ? defaultVoiceFromCatalog
      : voices.find((v) => v.id === pendingVoiceId);

  const selectClassName =
    "h-11 w-full cursor-pointer appearance-none rounded-xl border border-border/60 bg-background/90 pl-4 pr-11 text-sm text-foreground shadow-sm outline-none transition-[border-color,box-shadow,background-color] hover:border-primary/30 hover:bg-background hover:shadow-md focus:border-primary/45 focus:ring-[3px] focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-55";

  return (
    <div className={shellClass} style={shellStyle}>
      <div className="flex items-start gap-2.5 mb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          <Headphones size={18} strokeWidth={2} />
        </div>
        <div className="min-w-0 pt-0.5">
          <h2 className="text-foreground text-sm font-semibold tracking-tight">Podcast voice</h2>
          <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
            Preview voices in the list, then use <span className="text-foreground/90">Save as default</span> to
            store your choice — nothing is saved until you click.
          </p>
        </div>
      </div>

      <div className="flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label
            htmlFor="podcast-voice-select"
            className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Voice
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
            <div className="relative group min-w-0 flex-1">
              <select
                id="podcast-voice-select"
                value={pendingVoiceId ?? ""}
                disabled={saving}
                onChange={(e) => {
                  const v = e.target.value;
                  setPendingVoiceId(v === "" ? null : v);
                }}
                className={selectClassName}
              >
                <option value="">{defaultOptionLabel}</option>
                {hasOrphanPending && pendingVoiceId ? (
                  <option value={pendingVoiceId}>Saved voice (not in current catalog)</option>
                ) : null}
                {voicesForSelect.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                    {v.languages && v.languages.length > 0 ? ` · ${v.languages.join(", ")}` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/80 transition-colors group-hover:text-primary/80"
              />
            </div>
            <Button
              type="button"
              variant="default"
              disabled={!isDirty || saving}
              onClick={() => void applyVoice(pendingVoiceId)}
              className="h-11 shrink-0 px-4"
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save as default"
              )}
            </Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:max-w-md">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Preview
          </span>
          {previewAudioVoice ? (
            <div className="overflow-hidden rounded-xl border border-border/50 bg-background/60 shadow-inner ring-1 ring-black/[0.03] dark:ring-white/[0.06]">
              <audio
                controls
                src={previewAudioVoice.sample_url}
                preload="none"
                className="h-11 w-full min-w-0 [&::-webkit-media-controls-panel]:bg-transparent"
              />
            </div>
          ) : (
            <div
              className="flex h-11 items-center rounded-xl border border-dashed border-border/55 bg-muted/25 px-3 text-center text-muted-foreground text-xs leading-snug sm:text-left"
              title={
                pendingVoiceId === null
                  ? serverDefaultVoiceId
                    ? "Default voice isn’t in the loaded catalog (check filters)."
                    : "Set MISTRAL_TTS_VOICE_ID on the API"
                  : "This voice isn’t in the catalog — no sample."
              }
            >
              {pendingVoiceId === null
                ? serverDefaultVoiceId
                  ? "Default voice isn’t in the catalog — can’t preview."
                  : "No default voice configured on the server."
                : "This voice isn’t in the catalog — can’t preview."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
