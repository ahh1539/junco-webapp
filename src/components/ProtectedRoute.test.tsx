import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";

// Mock AuthContext
const mockUseAuth = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

import { ProtectedRoute } from "./ProtectedRoute";

describe("ProtectedRoute", () => {
  it("shows loading indicator when isLoading is true", () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: true,
      login: vi.fn(),
      logout: vi.fn(),
      handleCallback: vi.fn(),
      refreshUser: vi.fn(),
      register: vi.fn(),
      loginWithPassword: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("redirects to /login when user is null and not loading", () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      handleCallback: vi.fn(),
      refreshUser: vi.fn(),
      register: vi.fn(),
      loginWithPassword: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login Page")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("renders child route (Outlet) when user is authenticated", () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "1",
        email: "test@example.com",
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
      register: vi.fn(),
      loginWithPassword: vi.fn(),
      connectGmail: vi.fn(),
      linkPassword: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Dashboard Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Dashboard Content")).toBeInTheDocument();
  });
});
