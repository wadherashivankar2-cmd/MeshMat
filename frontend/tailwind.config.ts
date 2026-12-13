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
      borderRadius: {
        control: "var(--radius-control)",
        inner: "var(--radius-inner)",
        card: "var(--radius-card)",
        modal: "var(--radius-modal)",
        badge: "var(--radius-badge)",
      },
      fontSize: {
        xs: ["13px", { lineHeight: "1.4" }],
        sm: ["15px", { lineHeight: "1.45" }],
        base: ["17px", { lineHeight: "1.5" }],
        lg: ["19px", { lineHeight: "1.4" }],
        xl: ["22px", { lineHeight: "1.35" }],
        "2xl": ["26px", { lineHeight: "1.3" }],
        "3xl": ["32px", { lineHeight: "1.2" }],
        "4xl": ["38px", { lineHeight: "1.15" }],
      },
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
