import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

const { mockCatalog, toastSuccess, toastError } = vi.hoisted(() => ({
  mockCatalog: [
    {
      name: "Alpha Daily",
      description: "Alpha digest for tech readers.",
      url: "https://alpha.example/signup",
      email_domain: "alpha.example",
      category: "Tech",
    },
    {
      name: "Beta News",
      description: "Beta world summary each morning.",
      url: "https://beta.example/join",
      email_domain: "beta.example",
      category: "News",
    },
  ],
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/lib/discoveryCatalog", () => ({
  discoveryNewsletters: mockCatalog,
  uniqueCategories: (entries: (typeof mockCatalog)[number][]) =>
    [...new Set(entries.map((e) => e.category))].sort((a, b) => a.localeCompare(b)),
}));

const mockUseAuth = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: toastError } }));

import { DiscoverPage } from "./DiscoverPage";

function renderPage() {
  return render(
    <MemoryRouter>
      <DiscoverPage />
    </MemoryRouter>
  );
}

describe("DiscoverPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: {
        id: "1",
        email: "user@example.com",
        display_name: "User",
        gmail_connected: true,
        inbox_email: "listen@inbound.test",
        has_password: true,
        has_google: true,
      },
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      handleCallback: vi.fn(),
      refreshUser: vi.fn(),
    });
  });

  it("renders catalog entries", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Alpha Daily" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta News" })).toBeInTheDocument();
    expect(screen.getByText("2 newsletters")).toBeInTheDocument();
  });

  it("filters by search query", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByRole("searchbox", { name: /search newsletters/i }), "alpha");
    expect(screen.getByRole("heading", { name: "Alpha Daily" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Beta News" })).not.toBeInTheDocument();
    expect(screen.getByText("1 newsletter")).toBeInTheDocument();
  });

  it("filters by category chip", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "News" }));
    expect(screen.queryByRole("heading", { name: "Alpha Daily" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta News" })).toBeInTheDocument();
  });

  it("signup links open in new tab", () => {
    renderPage();
    const alphaLink = screen.getByRole("link", { name: /sign up for alpha daily/i });
    expect(alphaLink).toHaveAttribute("href", "https://alpha.example/signup");
    expect(alphaLink).toHaveAttribute("target", "_blank");
    expect(alphaLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("copies inbox email and shows copy on each card", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue({
      writeText,
    } as Clipboard);
    renderPage();
    expect(screen.getAllByRole("button", { name: "Copy email" })).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /copy newsletter email address/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("listen@inbound.test");
      expect(toastSuccess).toHaveBeenCalledWith("Copied to clipboard");
    });
  });

  it("omits copy email on cards when inbox is unavailable", () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "1",
        email: "user@example.com",
        display_name: null,
        gmail_connected: true,
        inbox_email: null,
        has_password: true,
        has_google: true,
      },
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      handleCallback: vi.fn(),
      refreshUser: vi.fn(),
    });
    renderPage();
    expect(screen.queryByRole("button", { name: "Copy email" })).not.toBeInTheDocument();
  });
});
