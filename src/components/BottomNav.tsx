import { NavLink } from "react-router";
import { LayoutDashboard, Headphones, Compass, Mail, Inbox } from "lucide-react";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/episodes", label: "Episodes", icon: Headphones },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/newsletters", label: "Newsletters", icon: Mail },
  { to: "/inbox", label: "Inbox", icon: Inbox },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-border bg-card/95 backdrop-blur-sm"
      style={{ height: "60px" }}
    >
      <div className="flex h-full items-stretch">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-1 transition-colors active:opacity-70 focus-visible:text-primary focus-visible:outline-none ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={21} strokeWidth={isActive ? 2 : 1.5} aria-hidden="true" />
                <span className="text-[10px] font-medium leading-none">{label}</span>
                {isActive && <span className="sr-only">(current page)</span>}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
