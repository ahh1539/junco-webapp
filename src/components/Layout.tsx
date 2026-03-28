import { Outlet, useLocation } from "react-router";
import { ErrorBoundary } from "react-error-boundary"
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";
import { usePlayerStore } from "@/stores/playerStore";
import { PlayerBar } from "./PlayerBar";
import { ErrorFallback } from "./ErrorFallback"

function BoundedOutlet() {
  const { pathname } = useLocation()
  return (
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      resetKeys={[pathname]}
    >
      <Outlet />
    </ErrorBoundary>
  )
}

export function Layout() {
  const hasEpisode = usePlayerStore((s) => s.currentEpisode !== null);

  // Bottom padding accounts for fixed elements:
  // Mobile: 60px bottom nav + ~88px mobile player when active
  // Desktop: 80px player bar when active
  const mainPb = hasEpisode
    ? "pb-[152px] md:pb-24"
    : "pb-[60px] md:pb-8";

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <TopBar />
        <main
          className={`flex-1 overflow-auto bg-content-bg px-4 py-6 md:px-8 md:py-8 ${mainPb}`}
          style={{ viewTransitionName: "page-content" }}
        >
          <BoundedOutlet />
        </main>
      </div>
      <BottomNav />
      {hasEpisode && <PlayerBar />}
    </div>
  );
}
