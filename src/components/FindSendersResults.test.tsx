import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FindSendersResults } from "./FindSendersResults";
import type { FindSenderCandidateItem } from "@/lib/api";

function makeSender(overrides: Partial<FindSenderCandidateItem> = {}): FindSenderCandidateItem {
  return {
    id: "r1",
    sender_email: "digest@example.com",
    sender_name: "Daily Digest",
    confidence: "high",
    tier: 1,
    score: 90,
    sample_subjects: ["Issue #42 — AI roundup", "Issue #41 — Cloud trends"],
    email_count: 5,
    action: null,
    ...overrides,
  };
}

describe("FindSendersResults", () => {
  it("renders sender cards with correct data", () => {
    const sender = makeSender();
    render(
      <FindSendersResults senders={[sender]} isFinding={false} onAction={vi.fn()} />
    );

    expect(screen.getByText("Daily Digest")).toBeInTheDocument();
    expect(screen.getByText("digest@example.com")).toBeInTheDocument();
    expect(screen.getByText("5 emails")).toBeInTheDocument();
    expect(screen.getByText("high")).toBeInTheDocument();
    expect(screen.getByText("Headers")).toBeInTheDocument();
    expect(screen.getByText("Issue #42 — AI roundup")).toBeInTheDocument();
    expect(screen.getByText("Issue #41 — Cloud trends")).toBeInTheDocument();
  });

  it("shows tier labels correctly for each tier", () => {
    const senders = [
      makeSender({ id: "r1", tier: 1, sender_email: "a@example.com" }),
      makeSender({ id: "r2", tier: 2, sender_email: "b@example.com" }),
      makeSender({ id: "r3", tier: 3, sender_email: "c@example.com" }),
    ];
    render(
      <FindSendersResults senders={senders} isFinding={false} onAction={vi.fn()} />
    );

    expect(screen.getByText("Headers")).toBeInTheDocument();
    expect(screen.getByText("Heuristic")).toBeInTheDocument();
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("Add button calls onAction with 'add'", async () => {
    const onAction = vi.fn();
    render(
      <FindSendersResults senders={[makeSender()]} isFinding={false} onAction={onAction} />
    );

    await userEvent.click(screen.getByTestId("add-button"));
    expect(onAction).toHaveBeenCalledWith("r1", "add");
  });

  it("Ignore button calls onAction with 'ignore'", async () => {
    const onAction = vi.fn();
    render(
      <FindSendersResults senders={[makeSender()]} isFinding={false} onAction={onAction} />
    );

    await userEvent.click(screen.getByTestId("ignore-button"));
    expect(onAction).toHaveBeenCalledWith("r1", "ignore");
  });

  it("shows 'Added' badge when action is 'added'", () => {
    render(
      <FindSendersResults
        senders={[makeSender({ action: "added" })]}
        isFinding={false}
        onAction={vi.fn()}
      />
    );

    expect(screen.getByText("Added")).toBeInTheDocument();
    expect(screen.queryByTestId("add-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ignore-button")).not.toBeInTheDocument();
  });

  it("shows 'Ignored' badge when action is 'ignored'", () => {
    render(
      <FindSendersResults
        senders={[makeSender({ action: "ignored" })]}
        isFinding={false}
        onAction={vi.fn()}
      />
    );

    expect(screen.getByText("Ignored")).toBeInTheDocument();
    expect(screen.queryByTestId("add-button")).not.toBeInTheDocument();
  });

  it("shows skeleton when isFinding is true", () => {
    render(
      <FindSendersResults senders={[]} isFinding={true} onAction={vi.fn()} />
    );

    expect(screen.getByTestId("find-senders-skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("find-senders-empty")).not.toBeInTheDocument();
  });

  it("shows empty state when no senders and not finding", () => {
    render(
      <FindSendersResults senders={[]} isFinding={false} onAction={vi.fn()} />
    );

    expect(screen.getByTestId("find-senders-empty")).toBeInTheDocument();
    expect(screen.getByText(/no new senders discovered/i)).toBeInTheDocument();
  });

  it("uses sender_email as display name when sender_name is null", () => {
    render(
      <FindSendersResults
        senders={[makeSender({ sender_name: null, sender_email: "anon@test.com" })]}
        isFinding={false}
        onAction={vi.fn()}
      />
    );

    const emailElements = screen.getAllByText("anon@test.com");
    expect(emailElements).toHaveLength(1);
  });
});
