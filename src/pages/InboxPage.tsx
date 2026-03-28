import { useState, useEffect } from "react";
import { Inbox, Copy, Check, Mail, ShieldCheck, ShieldX } from "lucide-react";
import { apiFetch, getInboxEmails } from "@/lib/api";

import type { InboxEmail } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router";
import { SenderAvatar } from "@/components/SenderAvatar";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}


function InboxSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-xl border border-border/50 px-5 py-4"
          style={{ backgroundColor: "var(--card-translucent)" }}
        >
          <Skeleton className="h-9 w-9 rounded-lg flex-shrink-0" />
          <div className="flex flex-col gap-1.5 flex-1">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function InboxPage() {
  const { user } = useAuth();
  const [emails, setEmails] = useState<InboxEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<Error | null>(null);
  const [copied, setCopied] = useState(false);

  if (fetchError) throw fetchError;

  useEffect(() => {
    getInboxEmails(100)
      .then(setEmails)
      .catch((e) => setFetchError(e instanceof Error ? e : new Error(String(e))))
      .finally(() => setLoading(false));
  }, []);

  async function handleCopy() {
    if (!user?.inbox_email) return;
    try {
      await navigator.clipboard.writeText(user.inbox_email);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }

  async function handleAddSender(email: string) {
    try {
      await apiFetch("/newsletters", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setEmails((prev) =>
        prev.map((e) =>
          e.sender_email === email ? { ...e, is_whitelisted: true } : e
        )
      );
      toast.success(`Added ${email} to newsletters`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("409")) toast.success("Already in your newsletters");
      else toast.error("Failed to add sender");
    }
  }

  if (loading) return <InboxSkeleton />;

  return (
    <div className="flex flex-col">
      {/* Email count */}
      {emails.length > 0 && (
        <div className="animate-fade-up flex justify-end">
          <span className="text-muted-foreground text-sm">
            {emails.length} email{emails.length !== 1 ? "s" : ""}
          </span>
        </div>
      )}

      {/* Inbox email card */}
      {user?.inbox_email && (
        <div
          className="animate-fade-up mt-6 rounded-xl border border-border/50 p-5"
          style={{ backgroundColor: "var(--card-translucent)", animationDelay: "60ms" }}
        >
          <div className="flex items-start gap-4">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: "oklch(0.70 0.14 265 / 0.12)" }}
            >
              <Inbox size={20} style={{ color: "oklch(0.70 0.14 265)" }} />
            </div>
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">
                Your newsletter email
              </span>
              <div className="flex items-center gap-2">
                <span className="text-foreground text-sm font-mono truncate">
                  {user.inbox_email}
                </span>
                <button
                  onClick={handleCopy}
                  className="flex-shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground hover:bg-muted/60"
                  aria-label="Copy email address"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
              <span className="text-muted-foreground text-xs mt-0.5">
                Subscribe to newsletters with this address. Emails from your{" "}
                <Link to="/newsletters" viewTransition className="text-primary hover:underline">
                  whitelisted senders
                </Link>
                {" "}will be turned into podcast episodes.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {emails.length === 0 && (
        <div className="mt-8 flex flex-col items-center justify-center text-center" style={{ minHeight: "40vh" }}>
          <Mail size={36} strokeWidth={1} className="text-primary/30 mb-4" />
          <p className="text-foreground font-medium mb-1">No emails yet</p>
          <p className="text-muted-foreground text-sm mb-1 max-w-sm">
            Subscribe to newsletters using your inbox email above. Emails will appear here as they arrive.
          </p>
        </div>
      )}

      {/* Email list */}
      {emails.length > 0 && (
        <div className="mt-6 flex flex-col gap-1.5">
          {emails.map((email, i) => {
            return (
              <div
                key={email.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min((i + 1) * 60, 400)}ms` }}
              >
                <div
                  className="group flex items-center gap-4 rounded-xl border border-border/50 px-5 py-4 transition-colors hover:border-border"
                  style={{ backgroundColor: "var(--card-translucent)" }}
                >
                  {/* Sender avatar */}
                  <SenderAvatar email={email.sender_email} />

                  {/* Content */}
                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <span className="text-foreground text-sm font-medium truncate">
                      {email.subject ?? "(no subject)"}
                    </span>
                    <span className="text-muted-foreground text-xs truncate">
                      {email.sender_email}
                    </span>
                  </div>

                  {/* Whitelisted badge */}
                  {email.is_whitelisted ? (
                    <span
                      className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium flex-shrink-0"
                      style={{
                        backgroundColor: "oklch(0.45 0.12 145 / 0.15)",
                        color: "oklch(0.65 0.15 145)",
                      }}
                    >
                      <ShieldCheck size={12} /> Subscribed
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAddSender(email.sender_email)}
                      className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium flex-shrink-0 transition-colors hover:opacity-80"
                      style={{
                        backgroundColor: "oklch(0.50 0.08 260 / 0.15)",
                        color: "oklch(0.65 0.10 260)",
                      }}
                    >
                      <ShieldX size={12} /> Add sender
                    </button>
                  )}

                  {/* Date */}
                  <span className="text-muted-foreground text-xs flex-shrink-0 hidden sm:block">
                    {formatDate(email.received_at)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
