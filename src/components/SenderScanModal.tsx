import { useState } from "react";
import { Link } from "react-router";
import { Check, Headphones, Loader2, X, ExternalLink, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPortal,
  DialogBackdrop,
  DialogPopup,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { SenderAvatar } from "@/components/SenderAvatar";
import type { ScanResultItem } from "@/lib/api";
import { formatInstantDate } from "@/lib/formatDate";

interface NewsletterSenderResponse {
  id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  created_at: string;
}

interface SenderScanModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sender: NewsletterSenderResponse;
  results: ScanResultItem[];
  selected: Set<string>;
  onToggleSelect: (gmailMessageId: string) => void;
  onCreatePodcast: (gmailMessageIds: string[]) => Promise<void>;
  creatingIds: Set<string>;
}

export function SenderScanModal({
  open,
  onOpenChange,
  sender,
  results,
  selected,
  onToggleSelect,
  onCreatePodcast,
  creatingIds,
}: SenderScanModalProps) {
  const [query, setQuery] = useState("");

  const filteredResults = query.trim()
    ? results.filter((r) =>
        (r.subject ?? "").toLowerCase().includes(query.toLowerCase())
      )
    : results;

  const selectableIds = filteredResults
    .filter((r) => !r.already_processed)
    .map((r) => r.gmail_message_id);
  const selectedInModal = selectableIds.filter((id) => selected.has(id));
  const allSelected = selectableIds.length > 0 && selectedInModal.length === selectableIds.length;

  function toggleAll() {
    if (allSelected) {
      selectedInModal.forEach((id) => onToggleSelect(id));
    } else {
      selectableIds
        .filter((id) => !selected.has(id))
        .forEach((id) => onToggleSelect(id));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-w-lg w-full flex flex-col max-h-[70vh]">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4 flex-shrink-0">
            <SenderAvatar email={sender.email} displayName={sender.display_name} />
            <div className="flex flex-col min-w-0 flex-1">
              <DialogTitle className="text-sm font-medium truncate">
                {sender.display_name ?? sender.email}
              </DialogTitle>
              <span className="text-muted-foreground text-xs truncate">
                {results.length} email{results.length !== 1 ? "s" : ""}
              </span>
            </div>
            <DialogClose className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded flex-shrink-0">
              <X size={15} />
            </DialogClose>
          </div>

          {/* Search */}
          <div className="relative mb-3 flex-shrink-0">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/40 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search emails…"
              className="w-full bg-white/[0.04] border border-border/20 rounded-lg pl-8 pr-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 transition-colors"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Scrollable results list */}
          <div className="flex-1 overflow-y-auto min-h-0 -mx-1 px-1">
            {filteredResults.length === 0 && (
              <p className="text-center text-muted-foreground/40 text-xs py-6">No results match "{query}"</p>
            )}
            {filteredResults.map((result) => {
              const isSelected = selected.has(result.gmail_message_id);
              const isCreatingThis = creatingIds.has(result.gmail_message_id);
              const processed = result.already_processed;

              return (
                <div
                  key={result.id}
                  onClick={!processed ? () => onToggleSelect(result.gmail_message_id) : undefined}
                  className={`group/row flex items-center gap-3 py-2.5 border-t border-border/10 first:border-t-0 transition-colors ${
                    processed
                      ? "opacity-35 cursor-default"
                      : isSelected
                        ? "bg-primary/[0.05] -mx-2 px-2 rounded-lg cursor-pointer"
                        : "hover:bg-white/[0.02] -mx-2 px-2 rounded-lg cursor-pointer"
                  }`}
                >
                  {/* Checkbox / done indicator */}
                  <div className="w-5 flex justify-center flex-shrink-0">
                    {processed ? (
                      <Check size={11} strokeWidth={2.5} className="text-[oklch(0.55_0.12_155)]" />
                    ) : (
                      <div
                        className={`flex h-[15px] w-[15px] items-center justify-center rounded-[4px] border transition-all duration-150 ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground scale-105"
                            : "border-border/40 group-hover/row:border-border/60"
                        }`}
                      >
                        {isSelected && <Check size={10} strokeWidth={3} />}
                      </div>
                    )}
                  </div>

                  {/* Subject */}
                  <span
                    className={`text-[13px] flex-1 min-w-0 truncate leading-tight ${
                      processed
                        ? "text-muted-foreground"
                        : isSelected
                          ? "text-foreground"
                          : "text-foreground/80"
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
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Headphones size={13} />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          {selectableIds.length > 0 && (
            <div className="flex items-center justify-between pt-4 mt-2 border-t border-border/20 flex-shrink-0">
              <button
                onClick={toggleAll}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/60 hover:text-foreground transition-colors"
              >
                {allSelected ? (
                  <><X size={11} strokeWidth={2.5} /> Deselect all</>
                ) : (
                  "Select all"
                )}
              </button>
              {selectedInModal.length > 0 && (
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={() => onCreatePodcast(selectedInModal)}
                >
                  <Headphones size={13} className="mr-1.5" />
                  Create Podcast ({selectedInModal.length})
                </Button>
              )}
            </div>
          )}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
