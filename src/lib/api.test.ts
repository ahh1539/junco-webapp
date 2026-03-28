import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("./auth", () => ({
  getToken: vi.fn(),
  setToken: vi.fn(),
  clearToken: vi.fn(),
}));

import {
  ApiError,
  apiErrorDetail,
  apiFetch,
  registerWithPassword,
  loginWithPassword,
  startScan,
  getScan,
  getLatestScan,
  scanSenderCandidateAction,
} from "./api";
import { getToken, setToken, clearToken } from "./auth";

const mockGetToken = vi.mocked(getToken);
const mockSetToken = vi.mocked(setToken);
const mockClearToken = vi.mocked(clearToken);

describe("apiFetch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
    Object.defineProperty(window, "location", {
      value: { href: "" },
      writable: true,
    });
  });

  it("adds Authorization header when token exists", async () => {
    mockGetToken.mockReturnValue("test-jwt-token");
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "1" }), { status: 200 })
    );

    await apiFetch("/auth/me");

    const [, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const headers = new Headers(options.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-jwt-token");
    expect(options.credentials).toBe("include");
  });

  it("does not add Authorization header when no token", async () => {
    mockGetToken.mockReturnValue(null);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 })
    );

    await apiFetch("/auth/login");

    const [, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const headers = new Headers(options.headers);
    expect(headers.get("Authorization")).toBeNull();
  });

  it("returns parsed JSON on 200 response", async () => {
    mockGetToken.mockReturnValue(null);
    const data = { id: "abc", email: "user@example.com" };
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify(data), { status: 200 })
    );

    const result = await apiFetch<typeof data>("/auth/me");
    expect(result).toEqual(data);
  });

  it("returns undefined on 204 response", async () => {
    mockGetToken.mockReturnValue("token");
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(null, { status: 204 })
    );

    const result = await apiFetch("/newsletters/1");
    expect(result).toBeUndefined();
  });

  it("throws ApiError on non-401 errors (500)", async () => {
    mockGetToken.mockReturnValue(null);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response("Internal Server Error", { status: 500 })
    );

    await expect(apiFetch("/episodes")).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(500);
      expect((err as ApiError).message).toContain("API error 500");
      return true;
    });
  });

  it("calls clearToken and redirects to /login on 401 when refresh fails", async () => {
    mockGetToken.mockReturnValue("expired-token");
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));

    await expect(apiFetch("/episodes")).rejects.toThrow("Unauthorized");
    expect(mockClearToken).toHaveBeenCalledOnce();
    expect(window.location.href).toBe("/login");
    const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls[0][0]).toBe("/episodes");
    expect(calls[1][0]).toBe("/auth/refresh");
  });

  it("refreshes session on 401 then retries once", async () => {
    let token: string | null = "old";
    mockGetToken.mockImplementation(() => token);
    mockSetToken.mockImplementation((t: string) => {
      token = t;
    });
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "fresh-token" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "1" }), { status: 200 })
      );

    const result = await apiFetch<{ id: string }>("/episodes");
    expect(result).toEqual({ id: "1" });
    expect(mockSetToken).toHaveBeenCalledWith("fresh-token");
    expect((global.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(3);
  });

  it("sets Content-Type application/json when body is provided", async () => {
    mockGetToken.mockReturnValue(null);
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 })
    );

    await apiFetch("/auth/me", { body: JSON.stringify({ key: "value" }) });

    const [, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const headers = new Headers(options.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
  });
});

describe("apiErrorDetail", () => {
  it("returns FastAPI string detail from ApiError body", () => {
    const err = new ApiError(409, JSON.stringify({ detail: "Email already registered" }));
    expect(apiErrorDetail(err, "fallback")).toBe("Email already registered");
  });

  it("returns fallback for non-ApiError", () => {
    expect(apiErrorDetail(new Error("x"), "fallback")).toBe("x");
  });
});

describe("registerWithPassword / loginWithPassword", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
    mockGetToken.mockReturnValue(null);
  });

  it("registerWithPassword sets token from response", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ access_token: "jwt-1", token_type: "bearer", refresh_token: null }),
        { status: 200 }
      )
    );

    await registerWithPassword({
      email: "a@b.com",
      password: "password12",
      display_name: "Hi",
    });

    expect((global.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      "/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "a@b.com",
          password: "password12",
          display_name: "Hi",
        }),
      })
    );
    expect(mockSetToken).toHaveBeenCalledWith("jwt-1");
  });

  it("loginWithPassword posts to /auth/login", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ access_token: "jwt-2", token_type: "bearer", refresh_token: null }),
        { status: 200 }
      )
    );

    await loginWithPassword({ email: "a@b.com", password: "password12" });

    expect((global.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      "/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "a@b.com", password: "password12" }),
      })
    );
    expect(mockSetToken).toHaveBeenCalledWith("jwt-2");
  });
});

describe("Scan API functions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
    mockGetToken.mockReturnValue("test-token");
  });

  const mockFetch = (data: unknown, status = 200) => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      new Response(JSON.stringify(data), { status })
    );
  };

  it("startScan posts to /newsletters/scan with days and mode", async () => {
    mockFetch({ job_id: "abc-123" });
    const result = await startScan({ days: 14, mode: "find_senders" });
    const [url, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/newsletters/scan");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body as string)).toEqual({ days: 14, mode: "find_senders" });
    expect(result).toEqual({ job_id: "abc-123" });
  });

  it("startScan defaults to known_senders and 30 days", async () => {
    mockFetch({ job_id: "abc-123" });
    await startScan({ days: 30 });
    const [, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(JSON.parse(options.body as string)).toEqual({ days: 30, mode: "known_senders" });
  });

  it("getScan fetches /newsletters/scan/{jobId}", async () => {
    const job = {
      id: "job-1",
      mode: "known_senders",
      status: "complete",
      days: 30,
      started_at: "2026-01-01T00:00:00Z",
      completed_at: "2026-01-01T00:01:00Z",
      results: [],
      error_message: null,
    };
    mockFetch(job);
    const result = await getScan("job-1");
    const [url] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/newsletters/scan/job-1");
    expect(result).toEqual(job);
  });

  it("getLatestScan fetches /newsletters/scan/latest", async () => {
    mockFetch(null);
    await getLatestScan();
    const [url] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/newsletters/scan/latest");
  });

  it("scanSenderCandidateAction posts action to scan sender result endpoint", async () => {
    const sender = { id: "result-1", action: "added" };
    mockFetch(sender);
    const result = await scanSenderCandidateAction("result-1", "add");
    const [url, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/newsletters/scan/senders/result-1/action");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body as string)).toEqual({ action: "add" });
    expect(result).toEqual(sender);
  });
});
