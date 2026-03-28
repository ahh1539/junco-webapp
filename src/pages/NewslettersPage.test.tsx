import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  const completeKnownJob = {
    id: "scan-j1",
    mode: "known_senders" as const,
    status: "complete" as const,
    days: 30,
    started_at: "2026-01-15T10:00:00Z",
    completed_at: "2026-01-15T10:00:01Z",
    results: [] as [],
    error_message: null as string | null,
  };
  return {
    ...actual,
    apiFetch: vi.fn(),
    startScan: vi.fn().mockResolvedValue({ job_id: "scan-j1" }),
    getScan: vi.fn().mockResolvedValue(completeKnownJob),
    getLatestScan: vi.fn().mockResolvedValue(null),
    createEpisode: vi.fn().mockResolvedValue({ episode_id: "ep-mix-1", status: "pending" }),
    getTtsVoices: vi.fn().mockResolvedValue({ voice_selection_available: false, voices: [] }),
    patchUserMe: vi.fn(),
  };
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockUseAuth = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

const defaultAuthUser = {
  id: "u1",
  email: "reader@gmail.com",
  display_name: "Reader",
  gmail_connected: true,
  inbox_email: "listen@inbound.test",
  has_password: true,
  has_google: true,
  mistral_tts_voice_id: null,
  mistral_default_voice_id: "c69964a6-ab8b-4f8a-9465-ec0925096ec8",
};

import { NewslettersPage } from "./NewslettersPage";
import { apiFetch, startScan, getLatestScan, createEpisode } from "@/lib/api";

const mockedApiFetch = vi.mocked(apiFetch);
const mockedStartScan = vi.mocked(startScan);
const mockedGetLatestScan = vi.mocked(getLatestScan);
const mockedCreateEpisode = vi.mocked(createEpisode);

const mockSenders = [
  {
    id: "s1",
    email: "news@example.com",
    display_name: "The Daily News",
    is_active: true,
    created_at: "2026-01-15T10:00:00Z",
    observed_sources: [] as string[],
    gmail_filter_active: true,
  },
  {
    id: "s2",
    email: "tech@example.com",
    display_name: null,
    is_active: true,
    created_at: "2026-02-01T08:00:00Z",
    observed_sources: ["resend"],
    gmail_filter_active: false,
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <NewslettersPage />
    </MemoryRouter>
  );
}

describe("NewslettersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: defaultAuthUser,
      refreshUser: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });
  });

  it("shows Connect Gmail banner when Gmail is not connected", async () => {
    mockUseAuth.mockReturnValue({
      user: { ...defaultAuthUser, gmail_connected: false },
      refreshUser: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Gmail is not connected/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /connect gmail/i })).toBeInTheDocument();
    const scanBtn = screen.getByRole("button", { name: /scan mailbox/i });
    expect(scanBtn).toBeDisabled();
  });

  it("renders sender list with email, display name, and created date", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });
    expect(screen.getByText("The Daily News")).toBeInTheDocument();
    expect(screen.getByText("tech@example.com")).toBeInTheDocument();
    expect(
      screen.getByText(
        /No mail yet — expecting Gmail \(reader@gmail\.com\) or listen@inbound\.test/
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/Mail to: listen@inbound\.test/)).toBeInTheDocument();
  });

  it("shows empty state when no senders exist", async () => {
    mockedApiFetch.mockResolvedValueOnce([]);
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/no newsletter|add your first|no senders/i)
      ).toBeInTheDocument();
    });
  });

  it("delete button calls DELETE /newsletters/{id} for correct sender", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedApiFetch.mockResolvedValueOnce(undefined);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole("button", { name: /delete|remove/i });
    await userEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(mockedApiFetch).toHaveBeenCalledWith(
        "/newsletters/s1",
        expect.objectContaining({ method: "DELETE" })
      );
    });
  });

  it("Add sender button opens the dialog", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    const addButton = screen.getByRole("button", { name: /add sender/i });
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  it("Newsletter settings opens a dialog with podcast voice options", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /newsletter settings/i }));

    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveTextContent("Settings");
      expect(dialog).toHaveTextContent("Podcast voice");
    });
  });

  it("form submission calls POST /newsletters with email and display_name", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedApiFetch.mockResolvedValueOnce({
      id: "s3",
      email: "new@example.com",
      display_name: "New Source",
      is_active: true,
      created_at: "2026-03-18T00:00:00Z",
      observed_sources: [],
      gmail_filter_active: true,
    });
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /add sender/i }));
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    await userEvent.type(screen.getByLabelText(/email/i), "new@example.com");
    await userEvent.type(screen.getByLabelText(/display name/i), "New Source");
    await userEvent.click(screen.getByRole("button", { name: /add|save|submit/i }));

    await waitFor(() => {
      expect(mockedApiFetch).toHaveBeenCalledWith(
        "/newsletters",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: "new@example.com", display_name: "New Source" }),
        })
      );
    });
  });

  it("does not call POST when email field is empty", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /add sender/i }));
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /add|save|submit/i }));

    expect(mockedApiFetch).toHaveBeenCalledTimes(1);
  });

  it("Start Scan calls startScan with known_senders and selected days", async () => {
    const user = userEvent.setup();
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /scan mailbox/i }));
    const timeWindow = screen.getByLabelText(/time window/i);
    await user.selectOptions(timeWindow, "14");

    await user.click(screen.getByRole("button", { name: /start scan/i }));

    await waitFor(() => {
      expect(mockedStartScan).toHaveBeenCalledWith({ days: 14, mode: "known_senders" });
    });
  });

  it("Find senders mode calls startScan with find_senders and selected days", async () => {
    const user = userEvent.setup();
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /scan mailbox/i }));
    await user.click(screen.getByRole("radio", { name: /find new senders/i }));

    const timeWindow = screen.getByLabelText(/time window/i);
    await user.selectOptions(timeWindow, "7");

    await user.click(screen.getByRole("button", { name: /find senders/i }));

    await waitFor(() => {
      expect(mockedStartScan).toHaveBeenCalledWith({ days: 7, mode: "find_senders" });
    });
  });

  it("with no senders, Scan Mailbox offers find senders and calls startScan", async () => {
    const user = userEvent.setup();
    mockedApiFetch.mockResolvedValueOnce([]);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/no newsletter/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /scan mailbox/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /find senders/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /find senders/i }));

    await waitFor(() => {
      expect(mockedStartScan).toHaveBeenCalledWith({ days: 7, mode: "find_senders" });
    });
  });

  it("does not show a separate Discover toolbar button", async () => {
    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("news@example.com")).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: /^discover$/i })).not.toBeInTheDocument();
  });

  it("opens mixtape dialog for 2+ selected emails and createEpisode runs after confirm", async () => {
    const user = userEvent.setup();
    const jobWithResults = {
      id: "scan-j1",
      mode: "known_senders" as const,
      status: "complete" as const,
      days: 7,
      started_at: "2026-01-15T10:00:00Z",
      completed_at: "2026-01-15T10:00:01Z",
      results: [
        {
          id: "r1",
          gmail_message_id: "msg-a",
          sender_email: "news@example.com",
          sender_name: "The Daily News",
          subject: "Issue A",
          received_at: "2026-01-20T10:00:00Z",
          already_processed: false,
        },
        {
          id: "r2",
          gmail_message_id: "msg-b",
          sender_email: "news@example.com",
          sender_name: "The Daily News",
          subject: "Issue B",
          received_at: "2026-01-21T10:00:00Z",
          already_processed: false,
        },
      ],
      error_message: null as string | null,
    };

    mockedApiFetch.mockResolvedValueOnce(mockSenders);
    mockedGetLatestScan.mockResolvedValueOnce(jobWithResults);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Issue A")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Issue A"));
    await user.click(screen.getByText("Issue B"));

    await user.click(screen.getByRole("button", { name: /^Create Podcast$/ }));

    expect(await screen.findByRole("heading", { name: /create a mixtape/i })).toBeInTheDocument();
    const mixtapeDialog = screen.getByRole("dialog");
    expect(mixtapeDialog).toHaveTextContent(/2 selected emails/);
    expect(mixtapeDialog).toHaveTextContent(/one episode/);
    expect(mixtapeDialog).toHaveTextContent(/single combined podcast summary/);

    await user.click(screen.getByRole("button", { name: /^create mixtape$/i }));

    await waitFor(() => {
      expect(mockedCreateEpisode).toHaveBeenCalledWith(["msg-a", "msg-b"]);
    });
  });
});
