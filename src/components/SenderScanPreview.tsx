import { useState } from "react";
import { Link } from "react-router";
import { Check, Headphones, Loader2, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SenderScanModal } from "@/components/SenderScanModal";
import type { ScanResultItem } from "@/lib/api";
import { formatInstantDate } from "@/lib/formatDate";

interface NewsletterSenderResponse {
  id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  created_at: string;
}

interface SenderScanPreviewProps {
  sender: NewsletterSenderResponse;
  results: ScanResultItem[];
  isScanning: boolean;
  selected: Set<string>;
  onToggleSelect: (gmailMessageId: string) => void;
  onCreatePodcast: (gmailMessageIds: string[]) => Promise<void>;
  creatingIds: Set<string>;
}

export function SenderScanPreview({
  sender,
  results,
  isScanning,
  selected,
  onToggleSelect,
  onCreatePodcast,
  creatingIds,
}: SenderScanPreviewProps) {
  const [modalOpen, setModalOpen] = useState(false);

  // Nothing to show
  if (!isScanning && results.length === 0) return null;

  // Scanning skeleton
  if (isScanning && results.length === 0) {
    return (
      <div className="border-t border-border/10 px-5 pb-3 pt-2.5 flex flex-col gap-2">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3 py-1">
            <Skeleton className="h-3.5 w-3.5 rounded flex-shrink-0" />
            <Skeleton className="h-3 flex-1 max-w-[60%]" />
            <Skeleton className="h-2.5 w-10 ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  const preview = results.slice(0, 3);
  const hasMore = results.length > 3;

  return (
    <>
      <div className="border-t border-border/10 px-5 pb-3">
        {preview.map((result) => {
          const isSelected = selected.has(result.gmail_message_id);
          const isCreatingThis = creatingIds.has(result.gmail_message_id);
          const processed = result.already_processed;

          return (
            <div
              key={result.id}
              onClick={!processed ? () => onToggleSelect(result.gmail_message_id) : undefined}
              className={`group/row flex items-center gap-3 py-2 border-t border-border/[0.07] first:border-t-0 transition-colors ${
                processed
                  ? "opacity-35 cursor-default"
                  : isSelected
                    ? "bg-primary/[0.05] -mx-2 px-2 rounded-lg cursor-pointer"
                    : "hover:bg-white/[0.02] -mx-2 px-2 rounded-lg cursor-pointer"
              }`}
            >
              {/* Checkbox / done indicator */}
              <div className="w-4 flex justify-center flex-shrink-0">
                {processed ? (
                  <Check size={10} strokeWidth={2.5} className="text-[oklch(0.55_0.12_155)]" />
                ) : (
                  <div
                    className={`flex h-[13px] w-[13px] items-center justify-center rounded-[3px] border transition-all duration-150 ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground scale-105"
                        : "border-border/40 group-hover/row:border-border/60"
                    }`}
                  >
                    {isSelected && <Check size={9} strokeWidth={3} />}
                  </div>
                )}
              </div>

              {/* Subject */}
              <span
                className={`text-[12px] flex-1 min-w-0 truncate leading-tight ${
                  processed
                    ? "text-muted-foreground"
                    : isSelected
                      ? "text-foreground"
                      : "text-foreground/70"
                }`}
              >
                {result.subject ?? "(no subject)"}
              </span>

              {/* Date */}
              <span className="text-muted-foreground/40 text-[11px] flex-shrink-0 hidden sm:block tabular-nums">
                {formatInstantDate(result.received_at, { includeYear: false })}
              </span>

              {/* Action */}
              {processed ? (
                <Link
                  to="/episodes"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 text-[11px] text-primary/50 hover:text-primary transition-colors flex-shrink-0"
                >
                  View <ExternalLink size={10} />
                </Link>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreatePodcast([result.gmail_message_id]);
                  }}
                  className="flex items-center text-primary/40 hover:text-primary opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-all duration-150 flex-shrink-0 p-0.5 -mr-0.5"
                  aria-label={`Create podcast from "${result.subject}"`}
                >
                  {isCreatingThis ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Headphones size={12} />
                  )}
                </button>
              )}
            </div>
          );
        })}

        {hasMore && (
          <button
            onClick={() => setModalOpen(true)}
            className="mt-1.5 text-[11px] text-muted-foreground/50 hover:text-primary transition-colors"
          >
            View all {results.length} emails →
          </button>
        )}
      </div>

      <SenderScanModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        sender={sender}
        results={results}
        selected={selected}
        onToggleSelect={onToggleSelect}
        onCreatePodcast={onCreatePodcast}
        creatingIds={creatingIds}
      />
    </>
  );
}
