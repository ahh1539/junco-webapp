import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

// Mock auth module
vi.mock("@/lib/auth", () => ({
  setToken: vi.fn(),
  getToken: vi.fn(),
  clearToken: vi.fn(),
}));

// Mock apiFetch
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

// Mock AuthContext
const mockHandleCallback = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    handleCallback: mockHandleCallback,
    refreshUser: vi.fn(),
  }),
}));

// Mock react-router navigate
const mockNavigate = vi.fn();
vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { AuthCallbackPage } from "./AuthCallbackPage";
import { apiFetch } from "@/lib/api";

const mockApiFetch = vi.mocked(apiFetch);

describe("AuthCallbackPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockNavigate.mockClear();
    mockHandleCallback.mockResolvedValue(undefined);
    window.history.replaceState = vi.fn();
  });

  it("exchanges code for token, stores it, and navigates to /dashboard", async () => {
    Object.defineProperty(window, "location", {
      value: { search: "?code=test-auth-code-123" },
      writable: true,
    });

    mockApiFetch.mockResolvedValueOnce({ access_token: "jwt-from-exchange" });

    render(
      <MemoryRouter initialEntries={["/auth/callback?code=test-auth-code-123"]}>
        <AuthCallbackPage />
      </MemoryRouter>
    );

    expect(window.history.replaceState).toHaveBeenCalledWith({}, "", "/auth/callback");

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith("/auth/exchange", {
        method: "POST",
        body: JSON.stringify({ code: "test-auth-code-123" }),
      });
      expect(mockHandleCallback).toHaveBeenCalledWith("jwt-from-exchange");
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard", { replace: true });
    });
  });

  it("navigates to /login when no code in URL", () => {
    Object.defineProperty(window, "location", {
      value: { search: "" },
      writable: true,
    });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <AuthCallbackPage />
      </MemoryRouter>
    );

    expect(mockApiFetch).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true });
  });

  it("navigates to /login when code exchange fails", async () => {
    Object.defineProperty(window, "location", {
      value: { search: "?code=bad-code" },
      writable: true,
    });

    mockApiFetch.mockRejectedValueOnce(new Error("Invalid auth code"));

    render(
      <MemoryRouter initialEntries={["/auth/callback?code=bad-code"]}>
        <AuthCallbackPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/login", { replace: true });
    });

    expect(mockHandleCallback).not.toHaveBeenCalled();
  });

  it("processes code exactly once even when effect runs twice (StrictMode guard)", async () => {
    Object.defineProperty(window, "location", {
      value: { search: "?code=once-only-code" },
      writable: true,
    });

    mockApiFetch.mockResolvedValueOnce({ access_token: "jwt-once" });

    const { rerender } = render(
      <MemoryRouter initialEntries={["/auth/callback?code=once-only-code"]}>
        <AuthCallbackPage />
      </MemoryRouter>
    );

    rerender(
      <MemoryRouter initialEntries={["/auth/callback?code=once-only-code"]}>
        <AuthCallbackPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledTimes(1);
    });
  });
});
