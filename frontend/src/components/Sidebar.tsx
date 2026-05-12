import { NavLink } from "react-router-dom";
import {
  Activity, Bot, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Users as UsersIcon,
} from "lucide-react";
import clsx from "clsx";

const links = [
  { to: "/",       icon: LayoutDashboard, label: "Overview" },
  { to: "/agents", icon: Bot,             label: "Agents"   },
  { to: "/users",  icon: UsersIcon,       label: "Users"    },
];

type Props = { collapsed: boolean; onToggle: () => void };

export default function Sidebar({ collapsed, onToggle }: Props) {
  return (
    <aside
      className={clsx(
        "shrink-0 border-r border-bg-border bg-bg-card/40 flex flex-col transition-[width] duration-200",
        collapsed ? "w-16" : "w-60",
      )}
    >
      {/* Brand */}
      <div
        className={clsx(
          "py-5 border-b border-bg-border flex items-center",
          collapsed ? "px-3 justify-center" : "px-5 gap-2",
        )}
      >
        <div className="w-8 h-8 rounded-lg bg-accent/20 grid place-items-center shrink-0">
          <Activity className="w-4 h-4 text-accent-soft" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-tight truncate">Agent Insights</div>
            <div className="text-[11px] text-ink-dim truncate">analytics console</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className={clsx("py-4 flex flex-col gap-1", collapsed ? "px-2 items-center" : "px-3")}>
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              clsx(
                "flex items-center rounded-lg text-sm transition border",
                collapsed ? "justify-center w-10 h-10" : "gap-3 px-3 py-2 w-full",
                isActive
                  ? "bg-accent/15 text-ink border-accent/30"
                  : "text-ink-dim hover:text-ink hover:bg-bg-hover border-transparent",
              )
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer / collapse toggle */}
      <div
        className={clsx(
          "mt-auto border-t border-bg-border",
          collapsed ? "p-2" : "p-3",
        )}
      >
        <button
          onClick={onToggle}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={clsx(
            "btn w-full",
            collapsed ? "justify-center !px-0 h-10" : "justify-center",
          )}
        >
          {collapsed
            ? <PanelLeftOpen className="w-4 h-4" />
            : <><PanelLeftClose className="w-4 h-4" /><span>Collapse</span></>}
        </button>
        {!collapsed && (
          <div className="mt-2 text-[11px] text-ink-muted text-center">v1.0 · live</div>
        )}
      </div>
    </aside>
  );
}
