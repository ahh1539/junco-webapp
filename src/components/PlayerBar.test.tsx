import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { PlayerBar } from "./PlayerBar";
import { usePlayerStore } from "@/stores/playerStore";

// Mock usePlayerStore
vi.mock("@/stores/playerStore", () => ({
  usePlayerStore: Object.assign(vi.fn(), {
    getState: vi.fn(() => ({
      pause: vi.fn(),
      resume: vi.fn(),
      seek: vi.fn(),
      setVolume: vi.fn(),
    })),
  }),
}));

// Mock FrequencyVisualizer — jsdom can't render canvas rAF loops
vi.mock("./FrequencyVisualizer", () => ({
  FrequencyVisualizer: () => <canvas data-testid="freq-viz" />,
}));

// Mock Base UI Slider — jsdom doesn't render it fully
vi.mock("@base-ui/react/slider", () => ({
  Slider: {
    Root: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Control: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Track: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Indicator: () => null,
    Thumb: ({ "aria-label": al }: { "aria-label"?: string }) => <div aria-label={al} />,
  },
}));

const mockEpisode = {
  id: "ep-1",
  title: "Test Episode",
  episode_date: "2026-03-15",
  duration_seconds: 180,
  status: "published",
};

function makeStoreState(overrides: Record<string, unknown> = {}) {
  return {
    currentEpisode: mockEpisode,
    isPlaying: false,
    currentTime: 90,
    duration: 180,
    volume: 1,
    analyserNode: null,
    pause: vi.fn(),
    resume: vi.fn(),
    seek: vi.fn(),
    setVolume: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PlayerBar", () => {
  it("renders null when currentEpisode is null", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ currentEpisode: null }) as Parameters<typeof selector>[0])
    );
    const { container } = render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    expect(container.textContent).toBe("");
  });

  it("renders episode title when currentEpisode is set", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState() as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    // Mobile + desktop layouts both render the title
    const titles = screen.getAllByText("Test Episode");
    expect(titles.length).toBeGreaterThanOrEqual(1);
  });

  it("play/pause button has aria-label 'Pause' when isPlaying=true", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ isPlaying: true }) as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    // Mobile + desktop both render the play/pause button
    const buttons = screen.getAllByRole("button", { name: "Pause" });
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it("play/pause button has aria-label 'Play' when isPlaying=false", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ isPlaying: false }) as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    const buttons = screen.getAllByRole("button", { name: "Play" });
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  it("seek slider has aria-label 'Seek position'", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState() as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    // Mobile + desktop both have a seek slider
    const sliders = screen.getAllByLabelText("Seek position");
    expect(sliders.length).toBeGreaterThanOrEqual(1);
  });

  it("volume slider has aria-label 'Volume'", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState() as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    expect(screen.getByLabelText("Volume")).toBeInTheDocument();
  });

  it("time display shows formatted currentTime / duration", () => {
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ currentTime: 90, duration: 180 }) as Parameters<typeof selector>[0])
    );
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    // Both layouts show times
    const times130 = screen.getAllByText("1:30");
    const times300 = screen.getAllByText("3:00");
    expect(times130.length).toBeGreaterThanOrEqual(1);
    expect(times300.length).toBeGreaterThanOrEqual(1);
  });

  it("clicking play button calls resume from store", () => {
    const mockResume = vi.fn();
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ isPlaying: false }) as Parameters<typeof selector>[0])
    );
    vi.mocked(usePlayerStore).getState.mockReturnValue({
      pause: vi.fn(),
      resume: mockResume,
      seek: vi.fn(),
      setVolume: vi.fn(),
    } as unknown as ReturnType<typeof usePlayerStore.getState>);
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    // Click the first Play button (both mobile + desktop render one)
    const buttons = screen.getAllByRole("button", { name: "Play" });
    fireEvent.click(buttons[0]);
    expect(mockResume).toHaveBeenCalledOnce();
  });

  it("clicking pause button calls pause from store", () => {
    const mockPause = vi.fn();
    vi.mocked(usePlayerStore).mockImplementation((selector) =>
      selector(makeStoreState({ isPlaying: true }) as Parameters<typeof selector>[0])
    );
    vi.mocked(usePlayerStore).getState.mockReturnValue({
      pause: mockPause,
      resume: vi.fn(),
      seek: vi.fn(),
      setVolume: vi.fn(),
    } as unknown as ReturnType<typeof usePlayerStore.getState>);
    render(<MemoryRouter><PlayerBar /></MemoryRouter>);
    const buttons = screen.getAllByRole("button", { name: "Pause" });
    fireEvent.click(buttons[0]);
    expect(mockPause).toHaveBeenCalledOnce();
  });
});
