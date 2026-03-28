import type { ScanJobResponse } from "./api";

export type BackgroundJobStatus = "running" | "complete" | "failed";

/** Minimal fields shared by scan job GET responses (for resume / polling UI). */
export interface LatestBackgroundJob {
  id: string;
  days: number;
  status: BackgroundJobStatus;
  mode: "known_senders" | "find_senders";
  error_message: string | null;
}

/** Map `GET …/scan/latest` payload into React state (resume polling, show results, or error). */
export function hydrateLatestScanJob(
  job: ScanJobResponse | null | undefined,
  actions: {
    setJobId: (id: string) => void;
    setDays: (days: number) => void;
    setRunningPipelineMode: (mode: "known_senders" | "find_senders" | null) => void;
    markRunning: () => void;
    onCompleteKnown: (job: ScanJobResponse & { mode: "known_senders" }) => void;
    onCompleteFind: (job: ScanJobResponse & { mode: "find_senders" }) => void;
    onFailed: (message: string, mode: "known_senders" | "find_senders") => void;
    failedLabel: string;
  }
): void {
  if (!job) return;
  actions.setJobId(job.id);
  if (job.status === "running") {
    actions.setDays(job.days);
    actions.setRunningPipelineMode(job.mode);
    actions.markRunning();
  } else if (job.status === "complete") {
    actions.setRunningPipelineMode(null);
    if (job.mode === "known_senders") actions.onCompleteKnown(job);
    else actions.onCompleteFind(job);
  } else if (job.status === "failed") {
    actions.setRunningPipelineMode(null);
    actions.onFailed(job.error_message ?? actions.failedLabel, job.mode);
  }
}
