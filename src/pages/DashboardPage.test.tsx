import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

// Mock AuthContext
const mockUseAuth = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock apiFetch
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

import { DashboardPage } from "./DashboardPage";
import { apiFetch } from "@/lib/api";

const mockedApiFetch = vi.mocked(apiFetch);

const mockUser = {
  id: "1",
  email: "user@example.com",
  display_name: "Test User",
  gmail_connected: true,
  inbox_email: null as string | null,
  has_password: true,
  has_google: true,
};

const mockSenders = [
  { id: "s1", email: "news@example.com", display_name: "News", is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "s2", email: "tech@example.com", display_name: "Tech", is_active: true, created_at: "2026-01-02T00:00:00Z" },
  { id: "s3", email: "biz@example.com", display_name: "Biz", is_active: true, created_at: "2026-01-03T00:00:00Z" },
];

const mockEpisodes = [
  { id: "e1", title: "Episode 1", episode_date: "2026-03-15", status: "published", duration_seconds: 300 },
  { id: "e2", title: "Episode 2", episode_date: "2026-03-14", status: "published", duration_seconds: 250 },
];

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: mockUser,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      handleCallback: vi.fn(),
      refreshUser: vi.fn(),
    });
  });

  it("displays sender count from /newsletters API", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedApiFetch.mockResolvedValueOnce(mockEpisodes);

    renderDashboard();

    // The count appears as "2 episodes · 3 sources" in a single span
    await waitFor(() => {
      expect(screen.getByText(/3 source/)).toBeInTheDocument();
    });
  });

  it("displays episode count from /episodes API", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedApiFetch.mockResolvedValueOnce(mockEpisodes);

    renderDashboard();

    // The episode count appears as "2 episodes · 3 sources"
    await waitFor(() => {
      expect(screen.getByText(/2 episode/)).toBeInTheDocument();
    });
  });

  it("displays the latest episode title in the featured episode link", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedApiFetch.mockResolvedValueOnce(mockEpisodes);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("Episode 1")).toBeInTheDocument();
    });
  });

  it("shows empty state prompt when no episodes exist", async () => {
    mockedApiFetch.mockResolvedValueOnce([]);
    mockedApiFetch.mockResolvedValueOnce([]);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("Add your first newsletter")).toBeInTheDocument();
    });
  });

  it("shows loading skeleton while data is fetching", () => {
    // Do not resolve the promises -- keep loading state
    mockedApiFetch.mockReturnValue(new Promise(() => {}));

    renderDashboard();

    expect(screen.getByTestId("dashboard-skeleton")).toBeInTheDocument();
  });
});
