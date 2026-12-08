import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--bg)",
        surface: {
          DEFAULT: "var(--surface)",
          2: "var(--surface-2)",
          muted: "var(--surface-2)",
          hover: "var(--surface-hover)",
        },
        border: {
          DEFAULT: "var(--border)",
          subtle: "var(--border-subtle)",
        },
        foreground: "var(--text)",
        "on-surface": "var(--text)",
        muted: {
          DEFAULT: "var(--text-muted)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          hover: "var(--primary-hover)",
          subtle: "var(--primary-subtle)",
        },
        "on-primary": "var(--on-primary)",
        accent: {
          DEFAULT: "var(--accent)",
          subtle: "var(--accent-subtle)",
        },
        good: "var(--good)",
        warn: "var(--warn)",
        bad: "var(--bad)",
        pitch: {
          a: "var(--pitch-a)",
          b: "var(--pitch-b)",
          line: "var(--pitch-line)",
        },
        lane: {
          safe: "var(--lane-safe)",
          through: "var(--lane-through)",
          switch: "var(--lane-switch)",
        },
      },
    },
  },
  plugins: [],
};
export default config;
