import { useState } from "react";
import { useLocation } from "react-router";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LogOut, ChevronDown, Sun, Moon, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/episodes": "Episodes",
  "/discover": "Discover",
  "/newsletters": "Newsletters",
  "/inbox": "Inbox",
};

function getPageTitle(pathname: string): string {
  for (const [path, title] of Object.entries(PAGE_TITLES)) {
    if (pathname === path || pathname.startsWith(path + "/")) {
      return title;
    }
  }
  return "Junco";
}

export function TopBar() {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const location = useLocation();
  const pageTitle = getPageTitle(location.pathname);
  const connected = user?.gmail_connected ?? false;
  const isDark = resolvedTheme === "dark";
  const [copied, setCopied] = useState(false);

  function copyInboxEmail() {
    if (!user?.inbox_email) return;
    navigator.clipboard.writeText(user.inbox_email).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <header className="flex h-14 w-full flex-shrink-0 items-center justify-between border-b border-border px-3 sm:px-4 md:px-6">
      {/* Page title */}
      <h1 className="text-foreground text-heading">
        {pageTitle}
      </h1>

      {/* Right controls */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="text-muted-foreground hover:text-foreground px-2"
        >
          {isDark ? <Sun size={15} strokeWidth={1.5} /> : <Moon size={15} strokeWidth={1.5} />}
        </Button>

        {user && (
          <>
            <div className="h-4 w-px bg-border" />
            <Popover>
              <PopoverTrigger
                aria-haspopup="dialog"
                className="flex items-center gap-2 rounded-md px-2 py-1.5 sm:gap-2.5 sm:px-2.5 transition-colors hover:bg-muted/60"
              >
                <span className={`led ${connected ? "led-on" : "led-off"}`} />
                <span
                  onClick={(e) => { e.stopPropagation(); copyInboxEmail(); }}
                  className="hidden sm:block text-muted-foreground text-sm max-w-[160px] md:max-w-[260px] truncate"
                >
                  {copied ? (
                    <span className="inline-flex items-center gap-1">
                      <Check size={13} className="text-[oklch(0.55_0.12_155)] shrink-0" />
                      Copied
                    </span>
                  ) : (
                    user.inbox_email || user.email
                  )}
                </span>
                <ChevronDown size={14} strokeWidth={1.5} className="text-muted-foreground" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-0">
                <div className="p-1">
                  {user.inbox_email && (
                    <>
                      <button
                        onClick={copyInboxEmail}
                        className="w-full flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-muted/60 transition-colors text-left"
                      >
                        <span className="led led-on flex-shrink-0" />
                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <span className="text-foreground text-sm truncate">{user.inbox_email}</span>
                          <span className="text-muted-foreground text-xs">Inbox address</span>
                        </div>
                        {copied && <Check size={13} className="text-[oklch(0.55_0.12_155)] flex-shrink-0" />}
                      </button>
                      <div className="mx-3 border-t border-border/20" />
                    </>
                  )}
                  <div className="flex items-center gap-3 rounded-md px-3 py-2.5">
                    <span className={`led ${connected ? "led-on" : "led-off"}`} />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-foreground text-sm">{user.email}</span>
                      <span className="text-muted-foreground text-xs">
                        {connected ? "Gmail linked" : "Gmail not linked"}
                      </span>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <div className="h-4 w-px bg-border" />

            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              aria-label="Log out"
              className="text-muted-foreground hover:text-foreground gap-1.5 px-2"
            >
              <LogOut size={14} strokeWidth={1.5} />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
