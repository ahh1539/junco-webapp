import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";

// Mock AuthContext
const mockLogout = vi.fn();
const mockUseAuth = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock playerStore — Layout reads currentEpisode to decide padding
vi.mock("@/stores/playerStore", () => ({
  usePlayerStore: Object.assign(
    vi.fn((selector: (state: { currentEpisode: null }) => unknown) =>
      selector({ currentEpisode: null })
    ),
    { getState: vi.fn(() => ({ currentEpisode: null })) }
  ),
}));

// Mock PlayerBar (depends on store internals)
vi.mock("./PlayerBar", () => ({
  PlayerBar: () => null,
}));

// Mock FrequencyVisualizer (canvas/rAF)
vi.mock("./FrequencyVisualizer", () => ({
  FrequencyVisualizer: () => null,
}));

import { Layout } from "./Layout";

const defaultUser = {
  id: "1",
  email: "test@example.com",
  display_name: "Test User",
  gmail_connected: true,
  inbox_email: null as string | null,
  has_password: true,
  has_google: true,
};

describe("Layout", () => {
  beforeEach(() => {
    mockLogout.mockClear();
    mockUseAuth.mockReturnValue({
      user: defaultUser,
      isLoading: false,
      logout: mockLogout,
      refreshUser: vi.fn(),
      login: vi.fn(),
      handleCallback: vi.fn(),
      register: vi.fn(),
      loginWithPassword: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });
  });

  it("renders main navigation with aria-label", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    // Sidebar has "Main navigation", BottomNav has "Mobile navigation"
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
  });

  it("renders Dashboard, Episodes, Discover, and Newsletters nav links", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    // Both Sidebar and BottomNav render these links, so use getAllByRole
    const dashboardLinks = screen.getAllByRole("link", { name: /Dashboard/i });
    const episodesLinks = screen.getAllByRole("link", { name: /Episodes/i });
    const discoverLinks = screen.getAllByRole("link", { name: /Discover/i });
    const newslettersLinks = screen.getAllByRole("link", { name: /Newsletters/i });
    expect(dashboardLinks.length).toBeGreaterThanOrEqual(1);
    expect(episodesLinks.length).toBeGreaterThanOrEqual(1);
    expect(discoverLinks.length).toBeGreaterThanOrEqual(1);
    expect(newslettersLinks.length).toBeGreaterThanOrEqual(1);
  });

  it("renders user email in top bar", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    // Email may appear multiple times (trigger + popover content)
    const emails = screen.getAllByText("test@example.com");
    expect(emails.length).toBeGreaterThanOrEqual(1);
  });

  it("renders Log out button", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });

  it("calls logout when Log out button is clicked", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<div />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /log out/i }));
    expect(mockLogout).toHaveBeenCalledOnce();
  });
});
