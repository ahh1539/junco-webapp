import { useCallback, useEffect, useRef } from "react";

import type { BackgroundJobStatus } from "@/lib/hydrateLatestJob";

type PollableJob = { status: BackgroundJobStatus };

export function usePollJob<T extends PollableJob>(options: {
  jobId: string | null;
  isActive: boolean;
  fetchJob: (id: string) => Promise<T>;
  onComplete: (job: T) => void;
  onFailed: (job: T) => void;
  pollIntervalMs?: number;
}): void {
  const {
    jobId,
    isActive,
    fetchJob,
    pollIntervalMs = 2000,
  } = options;

  const onCompleteRef = useRef(options.onComplete);
  const onFailedRef = useRef(options.onFailed);
  onCompleteRef.current = options.onComplete;
  onFailedRef.current = options.onFailed;

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const poll = useCallback(
    (id: string) => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(async () => {
        try {
          const job = await fetchJob(id);
          if (job.status === "complete") {
            if (intervalRef.current) clearInterval(intervalRef.current);
            onCompleteRef.current(job);
          } else if (job.status === "failed") {
            if (intervalRef.current) clearInterval(intervalRef.current);
            onFailedRef.current(job);
          }
        } catch {
          /* network error — keep polling */
        }
      }, pollIntervalMs);
    },
    [fetchJob, pollIntervalMs]
  );

  useEffect(() => {
    if (isActive && jobId) poll(jobId);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isActive, jobId, poll]);
}
