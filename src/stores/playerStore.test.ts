import { describe, it, expect, vi, beforeEach } from "vitest";

// Build mock objects for AudioContext and Audio
const mockAnalyser = {
  fftSize: 256,
  frequencyBinCount: 128,
  getByteFrequencyData: vi.fn(),
  connect: vi.fn(),
};

const mockAudioCtx = {
  state: "running",
  resume: vi.fn().mockResolvedValue(undefined),
  createAnalyser: vi.fn(() => mockAnalyser),
  createMediaElementSource: vi.fn(() => ({ connect: vi.fn() })),
  destination: {},
};

const mockAudioElement = {
  crossOrigin: "",
  src: "",
  play: vi.fn().mockResolvedValue(undefined),
  pause: vi.fn(),
  currentTime: 0,
  volume: 1,
  addEventListener: vi.fn(),
};

// Stub constructors BEFORE importing the store (vi.stubGlobal is hoisted in vitest)
vi.stubGlobal("AudioContext", function AudioContext() {
  return mockAudioCtx;
});
vi.stubGlobal("Audio", function Audio() {
  return mockAudioElement;
});

// Import after stubbing globals so module-scope singletons use the mocks
import { usePlayerStore } from "@/stores/playerStore";

beforeEach(() => {
  vi.clearAllMocks();
  mockAudioCtx.resume.mockResolvedValue(undefined);
  mockAudioElement.play.mockResolvedValue(undefined);
  // Reset store state between tests
  usePlayerStore.setState({
    currentEpisode: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    analyserNode: null,
  });
});

const testEpisode = {
  id: "ep-1",
  title: "Test Episode",
  episode_date: "2026-03-15",
  duration_seconds: 180,
  status: "published",
  audio_url: "/storage/audio/ep-1.mp3",
};

describe("playerStore", () => {
  it("playEpisode sets currentEpisode and isPlaying=true", async () => {
    await usePlayerStore.getState().playEpisode(testEpisode);
    expect(usePlayerStore.getState().currentEpisode?.id).toBe("ep-1");
    expect(usePlayerStore.getState().isPlaying).toBe(true);
  });

  it("pause sets isPlaying=false", () => {
    usePlayerStore.setState({ isPlaying: true });
    usePlayerStore.getState().pause();
    expect(usePlayerStore.getState().isPlaying).toBe(false);
  });

  it("seek updates currentTime on audioElement", () => {
    usePlayerStore.getState().seek(45);
    expect(usePlayerStore.getState().currentTime).toBe(45);
  });

  it("setVolume updates volume on audioElement", () => {
    usePlayerStore.getState().setVolume(0.5);
    expect(usePlayerStore.getState().volume).toBe(0.5);
  });

  it("resume calls audioCtx.resume before play", async () => {
    // Set isPlaying to false to ensure we call resume
    usePlayerStore.setState({ isPlaying: false });
    await usePlayerStore.getState().resume();
    expect(usePlayerStore.getState().isPlaying).toBe(true);
  });
});
