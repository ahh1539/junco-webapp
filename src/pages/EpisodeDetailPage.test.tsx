import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";

// Mock PixelRecord (created in Plan 03)
vi.mock("@/components/PixelRecord", () => ({
  PixelRecord: () => <canvas data-testid="pixel-record" />,
}));

// Mock apiFetch
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

// Mock playerStore
const mockPlayEpisode = vi.fn();
vi.mock("@/stores/playerStore", () => ({
  usePlayerStore: vi.fn(),
}));

import { EpisodeDetailPage } from "./EpisodeDetailPage";
import { apiFetch } from "@/lib/api";
import { usePlayerStore } from "@/stores/playerStore";

const mockEpisode = {
  id: "test-id",
  title: "My Podcast Episode",
  episode_date: "2026-03-15",
  episode_number: 1,
  script: "This is the full podcast script text.",
  status: "published",
  error_message: null as string | null,
  audio_url: "/api/episodes/test-id/audio",
  duration_seconds: 300,
  published_at: "2026-03-15T10:00:00Z",
};

function renderDetailPage() {
  return render(
    <MemoryRouter initialEntries={["/episodes/test-id"]}>
      <Routes>
        <Route path="/episodes/:id" element={<EpisodeDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("EpisodeDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePlayerStore).mockImplementation((selector: (state: { playEpisode: typeof mockPlayEpisode; currentEpisode: null; isPlaying: boolean; currentTime: number; duration: number; volume: number; analyserNode: null; pause: () => void; resume: () => Promise<void>; seek: (t: number) => void; setVolume: (v: number) => void; setCurrentTime: (t: number) => void; setDuration: (d: number) => void }) => unknown) =>
      selector({
        playEpisode: mockPlayEpisode,
        currentEpisode: null,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        volume: 1,
        analyserNode: null,
        pause: vi.fn(),
        resume: vi.fn().mockResolvedValue(undefined),
        seek: vi.fn(),
        setVolume: vi.fn(),
        setCurrentTime: vi.fn(),
        setDuration: vi.fn(),
      }) as unknown
    );
  });

  it("renders episode title and episode date", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisode);

    renderDetailPage();

    await waitFor(() => {
      expect(screen.getByText("My Podcast Episode")).toBeInTheDocument();
      expect(screen.getByText("Mar 15, 2026")).toBeInTheDocument();
    });
  });

  it("renders full podcast script text", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisode);

    renderDetailPage();

    await waitFor(() => {
      expect(
        screen.getByText("This is the full podcast script text.")
      ).toBeInTheDocument();
    });
  });

  it("renders Play button", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisode);

    renderDetailPage();

    await waitFor(() => {
      const playButton = screen.getByRole("button", {
        name: /play episode/i,
      });
      expect(playButton).toBeInTheDocument();
    });
  });

  it("clicking Play button calls playEpisode from player store", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisode);

    renderDetailPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /play episode/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /play episode/i }));

    expect(mockPlayEpisode).toHaveBeenCalledWith({
      id: "test-id",
      title: "My Podcast Episode",
      episode_date: "2026-03-15",
      duration_seconds: 300,
      status: "published",
      audio_url: "/api/episodes/test-id/audio",
    });
  });

  it("renders PixelRecord canvas element", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(mockEpisode);

    renderDetailPage();

    await waitFor(() => {
      expect(screen.getByTestId("pixel-record")).toBeInTheDocument();
    });
  });

  it("renders 404 message when episode is not found", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(
      Object.assign(new Error("Not found"), { status: 404 })
    );

    renderDetailPage();

    await waitFor(() => {
      expect(screen.getByText(/not found/i)).toBeInTheDocument();
    });
  });
});
