/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "rgb(var(--bg) / <alpha-value>)",
          card:    "rgb(var(--bg-card) / <alpha-value>)",
          hover:   "rgb(var(--bg-hover) / <alpha-value>)",
          border:  "rgb(var(--bg-border) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--ink) / <alpha-value>)",
          dim:     "rgb(var(--ink-dim) / <alpha-value>)",
          muted:   "rgb(var(--ink-muted) / <alpha-value>)",
        },
        // Accent colors are constant across themes.
        accent: {
          DEFAULT: "#6366f1",
          soft:    "#818cf8",
          warm:    "#f59e0b",
          green:   "#10b981",
          pink:    "#ec4899",
          cyan:    "#06b6d4",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px -8px rgba(0,0,0,0.5)",
      },
    },
  },
  plugins: [],
};
