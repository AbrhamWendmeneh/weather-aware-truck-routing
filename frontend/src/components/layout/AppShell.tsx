import { History, Route, Truck } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { DemoNotice } from "./DemoNotice";

const NAV = [
  { to: "/", label: "Route Planner", icon: Route },
  { to: "/history", label: "Route History", icon: History },
];

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-header text-white">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-x-8 px-4 lg:px-6">
          <Link to="/" className="flex h-14 items-center gap-2.5 font-semibold">
            <Truck size={22} aria-hidden />
            Weather-Aware Truck Routing
          </Link>
          <nav aria-label="Main" className="flex gap-1 self-stretch">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                className="flex min-h-11 items-center gap-2 border-b-2 border-transparent px-3 font-medium text-white/75 hover:text-white aria-[current=page]:border-white aria-[current=page]:text-white"
              >
                <Icon size={16} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <DemoNotice />
      <div className="flex-1">
        <Outlet />
      </div>
      <footer className="border-t border-line px-4 py-4 text-[0.8125rem] text-ink-muted lg:px-6">
        Planning aid only. Confirm road closures, restrictions and carrier policy before departure.
      </footer>
    </div>
  );
}
