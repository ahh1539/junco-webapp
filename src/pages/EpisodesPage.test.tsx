import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

// Mock apiFetch / retryEpisode
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  retryEpisode: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Mock playerStore to avoid audio engine side-effects in tests
vi.mock("@/stores/playerStore", () => ({
  usePlayerStore: Object.assign(
    vi.fn((selector: (state: { currentEpisode: null; isPlaying: boolean }) => unknown) =>
      selector({ currentEpisode: null, isPlaying: false })
    ),
    { getState: vi.fn(() => ({ pause: vi.fn(), resume: vi.fn(), playEpisode: vi.fn() })) }
  ),
}));

import { EpisodesPage } from "./EpisodesPage";
import { apiFetch, retryEpisode } from "@/lib/api";

const mockEpisodes = [
  {
    id: "e1",
    title: "Episode One",
    episode_date: "2026-03-15",
    status: "published",
    error_message: null as string | null,
    duration_seconds: 300,
    audio_url: "/audio/e1.mp3",
    source_senders: [{ email: "rundown@therundown.ai", display_name: "The Rundown AI" }],
  },
  {
    id: "e2",
    title: "Episode Two",
    episode_date: "2026-03-14",
    status: "pending",
    error_message: null as string | null,
    duration_seconds: null,
    audio_url: null,
    source_senders: [] as { email: string; display_name: string | null }[],
  },
  {
    id: "e3",
    title: "Episode Three",
    episode_date: "2026-03-13",
    status: "failed",
    error_message: "TTS API unavailable",
    duration_seconds: null,
    audio_url: null,
    source_senders: [{ email: "newsletter@morningbrew.com", display_name: "Morning Brew" }],
  },
];

function renderEpisodesPage() {
  return render(
    <MemoryRouter>
      <EpisodesPage />
    </MemoryRouter>
  );
}

describe("EpisodesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders episode grid when episodes exist", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([
      mockEpisodes[0],
      mockEpisodes[1],
    ]);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
      expect(screen.getByText("Episode Two")).toBeInTheDocument();
    });
  });

  it("renders empty state when no episodes", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([]);

    renderEpisodesPage();

    await waitFor(() => {
      expect(
        screen.getByText(/no episodes yet/i)
      ).toBeInTheDocument();
    });
  });

  it("All tab shows all episodes", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisodes);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
      expect(screen.getByText("Episode Two")).toBeInTheDocument();
      expect(screen.getByText("Episode Three")).toBeInTheDocument();
    });
  });

  it("Published tab filters to only published episodes", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisodes);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("tab-Published"));

    expect(screen.getByText("Episode One")).toBeInTheDocument();
    expect(screen.queryByText("Episode Two")).not.toBeInTheDocument();
    expect(screen.queryByText("Episode Three")).not.toBeInTheDocument();
  });

  it("Pending tab filters to only pending episodes", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisodes);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("tab-Pending"));

    expect(screen.queryByText("Episode One")).not.toBeInTheDocument();
    expect(screen.getByText("Episode Two")).toBeInTheDocument();
    expect(screen.queryByText("Episode Three")).not.toBeInTheDocument();
  });

  it("Failed tab filters to only failed episodes", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisodes);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("tab-Failed"));

    expect(screen.queryByText("Episode One")).not.toBeInTheDocument();
    expect(screen.queryByText("Episode Two")).not.toBeInTheDocument();
    expect(screen.getByText("Episode Three")).toBeInTheDocument();
  });

  it("episode card shows title and formatted date", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([mockEpisodes[0]]);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode One")).toBeInTheDocument();
      expect(screen.getByText("Mar 15, 2026")).toBeInTheDocument();
    });
  });

  it("episode card shows status badge with correct color class", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([mockEpisodes[0]]);

    renderEpisodesPage();

    await waitFor(() => {
      // Find the badge inside the card, not the filter tab
      const badges = screen.getAllByText("Published");
      const badge = badges.find((el) => el.tagName === "SPAN" && el.className.includes("ring-1"));
      expect(badge).toBeTruthy();
    });
  });

  it("failed episode shows error message and Retry generation calls the API", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisodes);
    vi.mocked(retryEpisode).mockResolvedValue({ episode_id: "e3", status: "failed" });
    vi.mocked(apiFetch).mockResolvedValue(mockEpisodes);

    renderEpisodesPage();

    await waitFor(() => {
      expect(screen.getByText("Episode Three")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("tab-Failed"));

    expect(screen.getByText("TTS API unavailable")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /retry generation/i }));

    await waitFor(() => {
      expect(retryEpisode).toHaveBeenCalledWith("e3");
    });
  });
});
