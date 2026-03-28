import { NavLink, useLocation } from "react-router";
import { LayoutDashboard, Headphones, Compass, Mail, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/episodes", label: "Episodes", icon: Headphones },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/newsletters", label: "Newsletters", icon: Mail },
  { to: "/inbox", label: "Inbox", icon: Inbox },
];

const ITEM_HEIGHT = 40; // h-10
const ITEM_GAP = 2;     // gap-0.5

export function Sidebar() {
  const location = useLocation();
  const activeIndex = navItems.findIndex(
    (item) =>
      location.pathname === item.to ||
      location.pathname.startsWith(item.to + "/")
  );

  return (
    <aside className="hidden md:flex h-screen w-64 flex-shrink-0 flex-col bg-card">
      {/* App name — matches TopBar h-14 so baselines align */}
      <div className="flex h-14 items-center px-5 border-b border-border">
        <span className="text-foreground text-heading tracking-tight">
          Junco
        </span>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="relative mt-4 flex flex-col gap-0.5 px-3">
        {/* Sliding pill — positions itself behind the active nav item */}
        {activeIndex >= 0 && (
          <div
            aria-hidden="true"
            className="nav-pill absolute left-3 right-3 h-10 rounded-lg"
            style={{
              backgroundColor: "var(--primary-subtle)",
              transform: `translateY(${activeIndex * (ITEM_HEIGHT + ITEM_GAP)}px)`,
            }}
          />
        )}

        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            viewTransition
            className={({ isActive }) =>
              cn(
                "group relative z-10 flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={18}
                  strokeWidth={isActive ? 2 : 1.5}
                  aria-hidden="true"
                />
                <span style={{ fontWeight: isActive ? 500 : 400 }}>{label}</span>
                {isActive && <span className="sr-only">(current page)</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
