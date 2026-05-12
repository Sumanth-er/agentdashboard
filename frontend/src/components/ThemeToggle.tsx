import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";
const KEY = "agent-dashboard-theme";

// Reads the theme from <html>; the inline script in index.html already set it
// based on localStorage / prefers-color-scheme before React mounted, so this is
// guaranteed to match what's painted.
function readCurrent(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
  try { localStorage.setItem(KEY, t); } catch {}
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(readCurrent);

  useEffect(() => {
    apply(theme);
  }, [theme]);

  return (
    <button
      type="button"
      className="btn"
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
