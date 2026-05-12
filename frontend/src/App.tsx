import { useEffect, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import DateFilter, { DateValue } from "./components/DateFilter";
import ThemeToggle from "./components/ThemeToggle";
import Home from "./pages/Home";
import Agents from "./pages/Agents";
import Users from "./pages/Users";
import { resolveRange } from "./lib/resolveRange";

const SIDEBAR_KEY = "agent-dashboard-sidebar";

const TITLES: Record<string, string> = {
  "/":       "Overview",
  "/agents": "Agents",
  "/users":  "Users",
};

export default function App() {
  const now = new Date();
  const [filter, setFilter] = useState<DateValue>({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) === "true"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed)); } catch {}
  }, [sidebarCollapsed]);

  const location = useLocation();
  const pageTitle = TITLES[location.pathname] ?? "Overview";
  const { label, days } = resolveRange(filter);

  return (
    <div className="min-h-screen flex">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((c) => !c)} />
      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-10 backdrop-blur bg-bg/70 border-b border-bg-border">
          <div className="px-6 py-3 flex items-center justify-between">
            <div>
              <div className="pill">Agent Analytics</div>
              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-lg font-semibold leading-tight">{pageTitle}</h1>
                <span
                  className="text-[11px] px-2 py-0.5 rounded-full bg-bg-hover border border-bg-border text-ink-dim"
                  title="Resolved query range"
                >
                  {label} · {days} {days === 1 ? "day" : "days"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <DateFilter value={filter} onChange={setFilter} />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div className="p-6">
          <Routes>
            <Route path="/" element={<Home filter={filter} />} />
            <Route path="/agents" element={<Agents filter={filter} />} />
            <Route path="/users" element={<Users filter={filter} />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
