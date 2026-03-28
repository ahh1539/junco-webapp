import { Check, Plus, EyeOff, Sparkles, Mail, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FindSenderCandidateItem } from "@/lib/api";
import { SenderAvatar } from "@/components/SenderAvatar";

const tierLabels: Record<number, { label: string; icon: typeof Mail }> = {
  1: { label: "Headers", icon: Mail },
  2: { label: "Heuristic", icon: Cpu },
  3: { label: "AI", icon: Sparkles },
};

interface FindSendersResultsProps {
  senders: FindSenderCandidateItem[];
  isFinding: boolean;
  onAction: (id: string, action: "add" | "ignore") => void;
}

export function FindSendersResults({
  senders,
  isFinding,
  onAction,
}: FindSendersResultsProps) {
  if (isFinding) {
    return (
      <div className="flex flex-col gap-3" data-testid="find-senders-skeleton">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-border/30 p-4"
            style={{ backgroundColor: "var(--card-translucent)" }}
          >
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg flex-shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-44" />
              </div>
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <div className="mt-3 flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-[70%]" />
              <Skeleton className="h-2.5 w-[55%]" />
            </div>
            <div className="mt-3 flex gap-2">
              <Skeleton className="h-7 w-16 rounded-lg" />
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (senders.length === 0) {
    return (
      <p
        className="text-muted-foreground text-sm text-center py-10"
        data-testid="find-senders-empty"
      >
        No new senders discovered. All your newsletter senders are already
        tracked.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {senders.map((sender, i) => {
        const tier = tierLabels[sender.tier] ?? tierLabels[3];
        const TierIcon = tier.icon;
        const actioned = sender.action !== null;

        return (
          <div
            key={sender.id}
            className="animate-fade-up rounded-xl border border-border/30 px-4 py-3.5 transition-colors hover:border-border/50"
            style={{
              backgroundColor: "var(--card-translucent)",
              animationDelay: `${Math.min(i * 60, 300)}ms`,
            }}
          >
            <div className="flex items-center gap-3">
              <SenderAvatar email={sender.sender_email} displayName={sender.sender_name} />

              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-foreground text-sm font-medium truncate">
                  {sender.sender_name ?? sender.sender_email}
                </span>
                {sender.sender_name && (
                  <span className="text-muted-foreground text-xs truncate">
                    {sender.sender_email}
                  </span>
                )}
              </div>

              <span className="text-muted-foreground/60 text-xs tabular-nums flex-shrink-0">
                {sender.email_count} email
                {sender.email_count !== 1 ? "s" : ""}
              </span>

              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 flex-shrink-0 ${
                  sender.confidence === "high"
                    ? "bg-[oklch(0.18_0.04_155)] text-[oklch(0.72_0.16_155)] ring-[oklch(0.65_0.15_155/0.25)]"
                    : "bg-[oklch(0.18_0.04_88)] text-[oklch(0.82_0.14_88)] ring-[oklch(0.78_0.14_88/0.25)]"
                }`}
                data-testid="confidence-badge"
              >
                {sender.confidence}
              </span>

              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 flex-shrink-0 bg-white/[0.04] text-muted-foreground/60 ring-border/20">
                <TierIcon size={10} />
                {tier.label}
              </span>
            </div>

            {sender.sample_subjects.length > 0 && (
              <div className="mt-2 ml-12 flex flex-col gap-0.5">
                {sender.sample_subjects.map((subject, j) => (
                  <span
                    key={j}
                    className="text-muted-foreground/50 text-xs truncate"
                  >
                    {subject}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 ml-12 flex items-center gap-2">
              {actioned ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                    sender.action === "added"
                      ? "bg-[oklch(0.18_0.04_155)] text-[oklch(0.72_0.16_155)]"
                      : "bg-white/[0.04] text-muted-foreground/60"
                  }`}
                  data-testid="action-badge"
                >
                  <Check size={11} strokeWidth={2.5} />
                  {sender.action === "added" ? "Added" : "Ignored"}
                </span>
              ) : (
                <>
                  <Button
                    size="sm"
                    onClick={() => onAction(sender.id, "add")}
                    data-testid="add-button"
                  >
                    <Plus size={13} className="mr-1" />
                    Add
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onAction(sender.id, "ignore")}
                    data-testid="ignore-button"
                  >
                    <EyeOff size={13} className="mr-1" />
                    Ignore
                  </Button>
                </>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-muted-foreground/30 text-[10px] mt-2">* Results discovered using AI and may not be accurate.</p>
    </div>
  );
}
