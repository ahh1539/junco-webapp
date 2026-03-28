import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Mail,
  Trash2,
  Plus,
  Search,
  Loader2,
  Pencil,
  Check,
  X,
  Sparkles,
  Headphones,
  Settings,
  Plug,
} from "lucide-react";
import {
  apiFetch,
  apiErrorDetail,
  startScan,
  getScan,
  getLatestScan,
  createEpisode,
  scanSenderCandidateAction,
} from "@/lib/api";
import type { ScanResultItem, FindSenderCandidateItem, ScanJobResponse } from "@/lib/api";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogBackdrop,
  DialogPopup,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { FindSendersResults } from "@/components/FindSendersResults";
import { SenderScanPreview } from "@/components/SenderScanPreview";
import { formatInstantDate } from "@/lib/formatDate";
import { hydrateLatestScanJob } from "@/lib/hydrateLatestJob";
import { senderHue } from "@/lib/senderHue";
import { SenderAvatar } from "@/components/SenderAvatar";
import { usePollJob } from "@/hooks/usePollJob";
import { groupScanBySenderEmail } from "@/lib/groupScanBySender";
import { useAuth } from "@/contexts/AuthContext";
import { PodcastVoiceSection } from "@/components/PodcastVoiceSection";

interface NewsletterSenderResponse {
  id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  created_at: string;
  observed_sources?: string[];
  gmail_filter_active?: boolean;
}

function senderInitial(sender: NewsletterSenderResponse): string {
  return (sender.display_name ?? sender.email).charAt(0).toUpperCase();
}

function mailboxLine(
  sender: NewsletterSenderResponse,
  user: { email: string; inbox_email: string | null } | null
): string {
  const gmailMailbox = user?.email ?? "Gmail";
  const newsletterMailbox = user?.inbox_email;
  const sources = sender.observed_sources ?? [];
  const gmailFilter = sender.gmail_filter_active ?? false;

  if (sources.length === 0) {
    const hints: string[] = [];
    if (gmailFilter) hints.push(`Gmail (${gmailMailbox})`);
    if (newsletterMailbox) hints.push(newsletterMailbox);
    if (hints.length === 0) return "No mail captured for this sender yet";
    return `No mail yet — expecting ${hints.join(" or ")}`;
  }

  const parts: string[] = [];
  if (sources.includes("gmail")) {
    parts.push(`Gmail (${gmailMailbox})`);
  }
  if (sources.includes("resend")) {
    parts.push(newsletterMailbox ?? "Newsletter inbox");
  }
  for (const s of sources) {
    if (s !== "gmail" && s !== "resend") {
      parts.push(s);
    }
  }
  return `Mail to: ${parts.join(" · ")}`;
}

const SCAN_OPTIONS = [
  { label: "Today", value: 1 },
  { label: "Last 7 days", value: 7 },
  { label: "Last 14 days", value: 14 },
  { label: "Last 30 days", value: 30 },
  { label: "Last 60 days", value: 60 },
] as const;

const triggerButtonClass = buttonVariants({ variant: "default" });
const triggerOutlineClass = buttonVariants({ variant: "outline" });

function NewslettersSkeleton() {
  return (
    <div data-testid="newsletters-skeleton" className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-32 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      </div>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-xl border border-border/50 px-5 py-4"
          style={{ backgroundColor: "var(--card-translucent)" }}
        >
          <Skeleton className="h-9 w-9 rounded-lg flex-shrink-0" />
          <div className="flex flex-col gap-1.5 flex-1">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export function NewslettersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser, connectGmail, linkPassword } = useAuth();
  const gmailRequired = Boolean(user && !user.gmail_connected);
  const showLinkPasswordBanner = Boolean(user && user.has_password === false);
  const [linkPw, setLinkPw] = useState("");
  const [linkPw2, setLinkPw2] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkErr, setLinkErr] = useState<string | null>(null);
  const [senders, setSenders] = useState<NewsletterSenderResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState<Error | null>(null);

  const [scanOpen, setScanOpen] = useState(false);
  const [mailboxMode, setMailboxMode] = useState<"scan" | "discover">("scan");
  const [scanDays, setScanDays] = useState(7);

  const [jobId, setJobId] = useState<string | null>(null);
  const [jobRunning, setJobRunning] = useState(false);
  const [runningPipelineMode, setRunningPipelineMode] = useState<
    "known_senders" | "find_senders" | null
  >(null);

  const [scanResults, setScanResults] = useState<ScanResultItem[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);

  const [findSenderResults, setFindSenderResults] = useState<FindSenderCandidateItem[]>([]);
  const [findSenderError, setFindSenderError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creatingIds, setCreatingIds] = useState<Set<string>>(new Set());

  const [mixtapeDialogOpen, setMixtapeDialogOpen] = useState(false);
  const [pendingMessageIds, setPendingMessageIds] = useState<string[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);

  if (fetchError) throw fetchError;

  const resultsBySender = useMemo(
    () => groupScanBySenderEmail(scanResults),
    [scanResults]
  );

  const orphanResults = useMemo(
    () =>
      scanResults.filter(
        (r) => !senders.some((s) => s.email.toLowerCase() === r.sender_email.toLowerCase())
      ),
    [scanResults, senders]
  );

  useEffect(() => {
    if (searchParams.get("gmail_connected") !== "1") return;
    void (async () => {
      await refreshUser();
      toast.success("Gmail connected");
      const next = new URLSearchParams(searchParams);
      next.delete("gmail_connected");
      setSearchParams(next, { replace: true });
    })();
  }, [searchParams, setSearchParams, refreshUser]);

  useEffect(() => {
    Promise.all([apiFetch<NewsletterSenderResponse[]>("/newsletters"), getLatestScan()])
      .then(([sendersData, latestJob]) => {
        setSenders(sendersData);
        hydrateLatestScanJob(latestJob, {
          setJobId,
          setDays: setScanDays,
          setRunningPipelineMode,
          markRunning: () => setJobRunning(true),
          onCompleteKnown: (j) => {
            setScanResults(j.results);
            setFindSenderResults([]);
            setFindSenderError(null);
          },
          onCompleteFind: (j) => {
            setFindSenderResults(j.senders);
            setScanResults([]);
            setScanError(null);
          },
          onFailed: (msg, mode) => {
            if (mode === "find_senders") setFindSenderError(msg);
            else setScanError(msg);
          },
          failedLabel: "Job failed",
        });
      })
      .catch((e) => {
        setFetchError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => setLoading(false));
  }, []);

  usePollJob({
    jobId,
    isActive: jobRunning,
    fetchJob: getScan,
    onComplete: (job: ScanJobResponse) => {
      setJobRunning(false);
      setRunningPipelineMode(null);
      if (job.mode === "known_senders") {
        setScanResults(job.results);
        setFindSenderResults([]);
        setFindSenderError(null);
        setScanError(null);
        toast.success(
          `Found ${job.results.length} email${job.results.length !== 1 ? "s" : ""}`
        );
      } else {
        setFindSenderResults(job.senders);
        setScanResults([]);
        setScanError(null);
        setFindSenderError(null);
        toast.success(
          `Found ${job.total_senders_found} potential sender${job.total_senders_found !== 1 ? "s" : ""}`
        );
      }
    },
    onFailed: (job: ScanJobResponse) => {
      setJobRunning(false);
      setRunningPipelineMode(null);
      const msg = job.error_message ?? "Job failed";
      if (job.mode === "known_senders") {
        setScanError(msg);
        toast.error(msg);
      } else {
        setFindSenderError(msg);
        toast.error(msg);
      }
    },
  });

  async function handleScan() {
    setScanOpen(false);
    setScanError(null);
    setScanResults([]);
    setSelected(new Set());
    setJobRunning(true);
    setRunningPipelineMode("known_senders");
    try {
      const { job_id } = await startScan({ days: scanDays, mode: "known_senders" });
      setJobId(job_id);
    } catch (err) {
      setJobRunning(false);
      setRunningPipelineMode(null);
      const msg = err instanceof Error ? err.message : "Failed to start scan";
      if (msg.includes("409")) toast.error("A scan is already running");
      else if (msg.includes("400")) toast.error("Add newsletter senders first");
      else toast.error(msg);
    }
  }

  function toggleSelect(gmailMessageId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(gmailMessageId)) {
        next.delete(gmailMessageId);
      } else {
        if (next.size >= 3) {
          toast.error("Mixtapes are limited to 3 emails");
          return prev;
        }
        next.add(gmailMessageId);
      }
      return next;
    });
  }

  async function handleCreate(gmailMessageIds: string[]): Promise<boolean> {
    setCreatingIds(new Set(gmailMessageIds));
    try {
      const result = await createEpisode(gmailMessageIds);
      toast.success("Podcast created! Check the Episodes page.", {
        action: {
          label: "View",
          onClick: () => navigate(`/episodes/${result.episode_id}`),
        },
      });
      setScanResults((prev) =>
        prev.map((r) =>
          gmailMessageIds.includes(r.gmail_message_id)
            ? { ...r, already_processed: true }
            : r
        )
      );
      setSelected((prev) => {
        const next = new Set(prev);
        gmailMessageIds.forEach((id) => next.delete(id));
        return next;
      });
      return true;
    } catch {
      toast.error("Failed to create podcast — try again");
      return false;
    } finally {
      setCreatingIds(new Set());
    }
  }

  async function requestCreatePodcast(ids: string[]): Promise<void> {
    if (ids.length >= 2) {
      setPendingMessageIds(ids);
      setMixtapeDialogOpen(true);
    } else if (ids.length === 1) {
      await handleCreate(ids);
    }
  }

  async function confirmMixtape() {
    const ok = await handleCreate(pendingMessageIds);
    if (ok) {
      setMixtapeDialogOpen(false);
      setPendingMessageIds([]);
    }
  }

  function handleMixtapeDialogOpenChange(open: boolean) {
    setMixtapeDialogOpen(open);
    if (!open) setPendingMessageIds([]);
  }

  function handleMailboxOpenChange(next: boolean) {
    setScanOpen(next);
    if (next) {
      setMailboxMode(senders.length === 0 ? "discover" : "scan");
    }
  }

  async function handleFindSenders() {
    setScanOpen(false);
    setFindSenderError(null);
    setFindSenderResults([]);
    setJobRunning(true);
    setRunningPipelineMode("find_senders");
    try {
      const { job_id } = await startScan({ days: scanDays, mode: "find_senders" });
      setJobId(job_id);
    } catch (err) {
      setJobRunning(false);
      setRunningPipelineMode(null);
      const msg = err instanceof Error ? err.message : "Failed to start find senders";
      if (msg.includes("409")) toast.error("A scan is already running");
      else toast.error(msg);
    }
  }

  async function handleFindSenderAction(resultId: string, action: "add" | "ignore") {
    setFindSenderResults((prev) =>
      prev.map((r) =>
        r.id === resultId
          ? { ...r, action: action === "add" ? "added" : "ignored" }
          : r
      )
    );
    try {
      const updated = await scanSenderCandidateAction(resultId, action);
      if (action === "add") {
        const freshSenders = await apiFetch<NewsletterSenderResponse[]>("/newsletters");
        setSenders(freshSenders);
        toast.success(`Added ${updated.sender_name ?? updated.sender_email}`);
      } else if (action === "ignore") {
        toast.success(`Ignored ${updated.sender_name ?? updated.sender_email}`);
      }
    } catch {
      setFindSenderResults((prev) =>
        prev.map((r) => (r.id === resultId ? { ...r, action: null } : r))
      );
      toast.error("Action failed — try again");
    }
  }

  async function handleDelete(sender: NewsletterSenderResponse) {
    setSenders((prev) => prev.filter((s) => s.id !== sender.id));
    try {
      await apiFetch<void>(`/newsletters/${sender.id}`, { method: "DELETE" });
      toast.success("Newsletter removed");
    } catch {
      setSenders((prev) => [...prev, sender]);
      toast.error("Couldn't remove — try again");
    }
  }

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  function startEditing(sender: NewsletterSenderResponse) {
    setEditingId(sender.id);
    setEditName(sender.display_name ?? "");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditName("");
  }

  async function handleRename(sender: NewsletterSenderResponse) {
    const trimmed = editName.trim();
    const newName = trimmed || null;
    if (newName === (sender.display_name ?? null)) {
      cancelEditing();
      return;
    }
    setSenders((prev) =>
      prev.map((s) => (s.id === sender.id ? { ...s, display_name: newName } : s))
    );
    cancelEditing();
    try {
      await apiFetch<NewsletterSenderResponse>(`/newsletters/${sender.id}`, {
        method: "PATCH",
        body: JSON.stringify({ display_name: trimmed || "" }),
      });
      toast.success("Name updated");
    } catch {
      setSenders((prev) =>
        prev.map((s) =>
          s.id === sender.id ? { ...s, display_name: sender.display_name } : s
        )
      );
      toast.error("Couldn't update name — try again");
    }
  }

  function handleAddOpenChange(next: boolean) {
    setAddOpen(next);
    if (!next) {
      setEmail("");
      setDisplayName("");
    }
  }

  async function handleLinkPassword(e: React.FormEvent) {
    e.preventDefault();
    setLinkErr(null);
    if (linkPw.length < 8) {
      setLinkErr("Password must be at least 8 characters");
      return;
    }
    if (linkPw !== linkPw2) {
      setLinkErr("Passwords do not match");
      return;
    }
    setLinkBusy(true);
    try {
      await linkPassword(linkPw, linkPw2);
      setLinkPw("");
      setLinkPw2("");
      toast.success("Password saved — you can sign in with email and password too");
    } catch (err) {
      setLinkErr(apiErrorDetail(err, "Could not save password"));
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const newSender = await apiFetch<NewsletterSenderResponse>("/newsletters", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), display_name: displayName.trim() || null }),
      });
      setSenders((prev) => [...prev, newSender]);
      handleAddOpenChange(false);
      toast.success("Newsletter added");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("409")) toast.error("This newsletter has already been added");
      else toast.error("Couldn't add newsletter — check your connection and try again");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <NewslettersSkeleton />;

  return (
    <div className="flex flex-col min-w-0">
      {gmailRequired ? (
        <div
          className="animate-fade-up mb-4 flex flex-col gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          role="status"
        >
          <div className="flex gap-3 min-w-0">
            <Plug className="text-amber-600 dark:text-amber-400 mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <p className="text-foreground text-sm font-medium">Gmail is not connected</p>
              <p className="text-muted-foreground text-xs leading-snug">
                Mailbox scan and podcast creation from Gmail need a separate Google consent. Your
                platform inbox still works for forwarded mail.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="shrink-0 border-amber-500/40 bg-background/80 hover:bg-amber-500/10"
            onClick={() => void connectGmail()}
          >
            <Mail size={14} className="mr-1.5" />
            Connect Gmail
          </Button>
        </div>
      ) : null}

      {showLinkPasswordBanner ? (
        <div
          className="animate-fade-up mb-4 flex flex-col gap-3 rounded-xl border border-sky-500/25 bg-sky-500/5 px-4 py-3"
          role="region"
          aria-label="Set account password"
        >
          <div className="min-w-0">
            <p className="text-foreground text-sm font-medium">Add a password (optional)</p>
            <p className="text-muted-foreground text-xs leading-snug">
              You signed in with Google. Set a password if you want to sign in with email too.
            </p>
          </div>
          <form
            onSubmit={(e) => void handleLinkPassword(e)}
            className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <input
              type="password"
              name="new-password"
              autoComplete="new-password"
              placeholder="New password"
              value={linkPw}
              onChange={(e) => setLinkPw(e.target.value)}
              className="min-w-[160px] flex-1 rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            />
            <input
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="Confirm password"
              value={linkPw2}
              onChange={(e) => setLinkPw2(e.target.value)}
              className="min-w-[160px] flex-1 rounded-md border border-border/50 bg-background px-2.5 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            />
            <Button type="submit" disabled={linkBusy} size="sm" className="shrink-0">
              {linkBusy ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Saving…
                </>
              ) : (
                "Save password"
              )}
            </Button>
          </form>
          {linkErr ? (
            <p className="text-destructive text-xs" role="alert">
              {linkErr}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="animate-fade-up flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          <Dialog open={scanOpen} onOpenChange={handleMailboxOpenChange}>
            <DialogTrigger
              className={triggerOutlineClass}
              disabled={jobRunning || gmailRequired}
              title={
                gmailRequired ? "Connect Gmail in the banner above to scan your mailbox" : undefined
              }
            >
              {jobRunning ? (
                <>
                  <Loader2 size={14} className="animate-spin" />{" "}
                  <span className="hidden sm:inline">Working...</span>
                </>
              ) : (
                <>
                  <Search size={14} /> <span className="hidden sm:inline">Scan Mailbox</span>
                </>
              )}
            </DialogTrigger>
            <DialogPortal>
              <DialogBackdrop />
              <DialogPopup>
                <DialogTitle className="mb-1">Scan Mailbox</DialogTitle>
                {senders.length > 0 && (
                  <fieldset className="mb-4 flex flex-col gap-2 border-0 p-0">
                    <legend className="text-foreground mb-1.5 text-sm font-medium">What to run</legend>
                    <div className="flex flex-col gap-2">
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/50 bg-background/50 px-3 py-2.5 has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5">
                        <input
                          type="radio"
                          name="mailbox-mode"
                          className="mt-0.5"
                          checked={mailboxMode === "scan"}
                          onChange={() => setMailboxMode("scan")}
                        />
                        <span className="flex flex-col gap-0.5">
                          <span className="text-foreground text-sm font-medium">Scan whitelisted senders</span>
                          <span className="text-muted-foreground text-xs">
                            Find mail from senders already in your list
                          </span>
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/50 bg-background/50 px-3 py-2.5 has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5">
                        <input
                          type="radio"
                          name="mailbox-mode"
                          className="mt-0.5"
                          checked={mailboxMode === "discover"}
                          onChange={() => setMailboxMode("discover")}
                        />
                        <span className="flex flex-col gap-0.5">
                          <span className="text-foreground text-sm font-medium">Find new senders</span>
                          <span className="text-muted-foreground text-xs">
                            Find newsletter senders you have not added yet
                          </span>
                        </span>
                      </label>
                    </div>
                  </fieldset>
                )}
                {mailboxMode === "scan" && senders.length > 0 ? (
                  <>
                    <DialogDescription className="text-muted-foreground text-sm mb-4">
                      Scanning mail for{" "}
                      <span className="text-foreground font-medium">
                        {senders.length} sender{senders.length !== 1 ? "s" : ""}
                      </span>
                    </DialogDescription>
                    <div className="flex flex-col gap-1.5 mb-4">
                      <span className="text-muted-foreground text-xs">Searching for mail from:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {senders.slice(0, 6).map((s) => (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs"
                            style={{
                              backgroundColor: `oklch(0.55 0.08 ${senderHue(s.email)} / 0.15)`,
                              color: `oklch(0.72 0.10 ${senderHue(s.email)})`,
                            }}
                          >
                            {senderInitial(s)} {s.display_name ?? s.email}
                          </span>
                        ))}
                        {senders.length > 6 && (
                          <span className="text-muted-foreground text-xs py-0.5">
                            +{senders.length - 6} more
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <DialogDescription className="text-muted-foreground text-sm mb-4">
                    Scan your inbox for newsletter senders you have not added yet. We will check email headers,
                    patterns, and use AI to classify potential matches.
                  </DialogDescription>
                )}
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="mailbox-days" className="text-foreground text-sm font-medium">
                      Time window
                    </label>
                    <select
                      id="mailbox-days"
                      value={scanDays}
                      onChange={(e) => setScanDays(Number(e.target.value))}
                      className="h-9 rounded-lg border border-border/50 bg-background px-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring appearance-none cursor-pointer"
                    >
                      {SCAN_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <DialogClose className="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px h-8 gap-1.5 px-2.5 hover:bg-muted hover:text-foreground">
                      Cancel
                    </DialogClose>
                    {mailboxMode === "scan" && senders.length > 0 ? (
                      <Button onClick={handleScan}>
                        <Search size={14} className="mr-1.5" /> Start Scan
                      </Button>
                    ) : (
                      <Button onClick={handleFindSenders}>
                        <Sparkles size={14} className="mr-1.5" /> Find senders
                      </Button>
                    )}
                  </div>
                </div>
              </DialogPopup>
            </DialogPortal>
          </Dialog>

          <Dialog open={addOpen} onOpenChange={handleAddOpenChange}>
            <DialogTrigger className={triggerButtonClass}>
              <Plus size={14} /> <span className="hidden sm:inline">Add sender</span>
            </DialogTrigger>
            <DialogPortal>
              <DialogBackdrop />
              <DialogPopup>
                <DialogTitle className="mb-4">Add a newsletter</DialogTitle>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sender-email" className="text-foreground text-sm font-medium">
                      Email
                    </label>
                    <input
                      id="sender-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="newsletter@example.com"
                      className="rounded-lg border border-border/50 bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sender-display-name" className="text-foreground text-sm font-medium">
                      Display name <span className="text-muted-foreground font-normal">(optional)</span>
                    </label>
                    <input
                      id="sender-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. The Rundown AI"
                      className="rounded-lg border border-border/50 bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <DialogClose className="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px h-8 gap-1.5 px-2.5 hover:bg-muted hover:text-foreground">
                      Cancel
                    </DialogClose>
                    <Button type="submit" disabled={submitting}>
                      {submitting ? "Adding..." : "Add sender"}
                    </Button>
                  </div>
                </form>
              </DialogPopup>
            </DialogPortal>
          </Dialog>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={triggerOutlineClass}
            aria-label="Newsletter settings"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      {scanError && !jobRunning && (
        <p className="mt-4 text-destructive text-sm">{scanError}</p>
      )}

      {senders.length === 0 && (
        <div className="mt-8 flex flex-col items-center justify-center text-center" style={{ minHeight: "40vh" }}>
          <Mail size={36} strokeWidth={1} className="text-primary/30 mb-4" />
          <p className="text-foreground font-medium mb-1">No newsletters yet</p>
          <p className="text-muted-foreground text-sm mb-6">
            Add a sender's email and we'll turn their newsletters into daily podcast episodes.
          </p>
          <Button onClick={() => setAddOpen(true)}>
            <Plus size={14} className="mr-2" /> Add sender
          </Button>
        </div>
      )}

      {senders.length > 0 && (
        <div className="mt-6 flex flex-col gap-1.5">
          {senders.map((sender, i) => {
            const senderResults = resultsBySender.get(sender.email.toLowerCase()) ?? [];
            const hasResults = senderResults.length > 0;
            const showPreview = (jobRunning && runningPipelineMode === "known_senders") || hasResults;

            return (
              <div
                key={sender.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min((i + 1) * 80, 400)}ms` }}
              >
                <div
                  className="group rounded-xl border border-border/50 transition-colors hover:border-border"
                  style={{ backgroundColor: "var(--card-translucent)" }}
                >
                  <div className="flex items-center gap-4 px-5 py-4">
                    <SenderAvatar email={sender.email} displayName={sender.display_name} />
                    {editingId === sender.id ? (
                      <form
                        className="flex items-center gap-2 flex-1 min-w-0"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRename(sender);
                        }}
                      >
                        <input
                          autoFocus
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") cancelEditing();
                          }}
                          placeholder="Display name"
                          className="flex-1 min-w-0 rounded-md border border-border/50 bg-background px-2.5 py-1 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
                        />
                        <button
                          type="submit"
                          className="text-primary hover:text-primary/80 transition-colors p-1"
                          aria-label="Save name"
                        >
                          <Check size={15} strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="text-muted-foreground hover:text-foreground transition-colors p-1"
                          aria-label="Cancel editing"
                        >
                          <X size={15} strokeWidth={2} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                          <span className="text-foreground text-sm font-medium truncate">
                            {sender.display_name ?? sender.email}
                          </span>
                          {sender.display_name ? (
                            <span className="text-muted-foreground text-xs truncate">{sender.email}</span>
                          ) : null}
                          {(() => {
                            const line = mailboxLine(sender, user);
                            const isNoMailYet = line.startsWith("No mail yet") || line.startsWith("No mail captured");
                            if (isNoMailYet && hasResults) return null;
                            return (
                              <span
                                className="text-muted-foreground/90 text-[11px] leading-snug truncate"
                                title={line}
                              >
                                {line}
                              </span>
                            );
                          })()}
                        </div>
                        <span className="text-muted-foreground text-xs flex-shrink-0 hidden sm:block">
                          {formatInstantDate(sender.created_at)}
                        </span>
                        <button
                          aria-label={`Rename ${sender.display_name ?? sender.email}`}
                          onClick={() => startEditing(sender)}
                          className="text-muted-foreground hover:text-foreground transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 p-1 rounded"
                        >
                          <Pencil size={14} strokeWidth={1.5} />
                        </button>
                        <button
                          aria-label={`Remove ${sender.email}`}
                          onClick={() => handleDelete(sender)}
                          className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 p-1 rounded"
                        >
                          <Trash2 size={15} strokeWidth={1.5} />
                        </button>
                      </>
                    )}
                  </div>

                  {showPreview && (
                    <SenderScanPreview
                      sender={sender}
                      results={senderResults}
                      isScanning={jobRunning && runningPipelineMode === "known_senders"}
                      selected={selected}
                      onToggleSelect={toggleSelect}
                      onCreatePodcast={requestCreatePodcast}
                      creatingIds={creatingIds}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {orphanResults.length > 0 && (
        <div className="mt-8 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground/50 text-[11px] uppercase tracking-widest font-medium flex-shrink-0">
              Other results
            </span>
            <div className="flex-1 h-px bg-border/20" />
          </div>
          <p className="text-muted-foreground text-xs">
            {orphanResults.length} email{orphanResults.length !== 1 ? "s" : ""} from senders not in your list
          </p>
        </div>
      )}

      {(jobRunning && runningPipelineMode === "find_senders") ||
      findSenderResults.length > 0 ||
      findSenderError ? (
        <div className="mt-12 flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground/50 text-[11px] uppercase tracking-widest font-medium flex-shrink-0">
              Found senders
            </span>
            <div className="flex-1 h-px bg-border/20" />
          </div>
          {findSenderError && !jobRunning ? (
            <p className="text-destructive text-sm">{findSenderError}</p>
          ) : (
            <FindSendersResults
              senders={findSenderResults}
              isFinding={jobRunning && runningPipelineMode === "find_senders"}
              onAction={handleFindSenderAction}
            />
          )}
        </div>
      ) : null}

      {selected.size > 0 && (
        <div className="sticky bottom-4 z-10 mx-auto animate-fade-up">
          <div className="flex items-center gap-3 rounded-full border border-primary/20 bg-card/90 backdrop-blur-xl px-5 py-2.5 shadow-xl shadow-black/40">
            <span className="text-foreground text-sm font-medium">
              {selected.size}/3 email{selected.size !== 1 ? "s" : ""}
            </span>
            <Button
              size="sm"
              className="rounded-full"
              onClick={() => requestCreatePodcast(Array.from(selected))}
              disabled={creatingIds.size > 0}
            >
              {creatingIds.size > 0 ? (
                <Loader2 size={13} className="mr-1.5 animate-spin" />
              ) : (
                <Headphones size={13} className="mr-1.5" />
              )}
              Create Podcast
            </Button>
          </div>
        </div>
      )}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogPortal>
          <DialogBackdrop />
          <DialogPopup className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <DialogTitle className="mb-4">Settings</DialogTitle>
            {settingsOpen ? <PodcastVoiceSection variant="modal" /> : null}
            <div className="flex justify-end pt-4 mt-4 border-t border-border/50">
              <DialogClose className="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px h-8 gap-1.5 px-2.5 hover:bg-muted hover:text-foreground">
                Close
              </DialogClose>
            </div>
          </DialogPopup>
        </DialogPortal>
      </Dialog>

      <Dialog open={mixtapeDialogOpen} onOpenChange={handleMixtapeDialogOpenChange}>
        <DialogPortal>
          <DialogBackdrop />
          <DialogPopup>
            <DialogTitle className="mb-1">Create a mixtape?</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm mb-4">
              Your {pendingMessageIds.length} selected email{pendingMessageIds.length !== 1 ? "s" : ""} will become{" "}
              <span className="text-foreground font-medium">one episode</span> with a single combined podcast summary.
            </DialogDescription>
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose className="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px h-8 gap-1.5 px-2.5 hover:bg-muted hover:text-foreground">
                Cancel
              </DialogClose>
              <Button
                type="button"
                onClick={() => void confirmMixtape()}
                disabled={creatingIds.size > 0 || pendingMessageIds.length < 2}
              >
                {creatingIds.size > 0 ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <Headphones size={14} className="mr-1.5" />
                )}
                Create mixtape
              </Button>
            </div>
          </DialogPopup>
        </DialogPortal>
      </Dialog>
    </div>
  );
}
