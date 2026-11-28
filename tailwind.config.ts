import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // tenant brand colour is injected as an "r g b" triplet in --brand (see layout.tsx)
        brand: "rgb(var(--brand) / <alpha-value>)",
        "on-brand": "rgb(var(--on-brand) / <alpha-value>)",
        paper: "#F3F5E6",
        sheet: "#FFFFFF",
        ink: "#10281C",
        moss: "#5B6B5F",
        butter: "#FFE27A",
        leaf: "#2E8B57",
        line: "rgb(16 40 28 / 0.14)",
      },
      fontFamily: {
        sans: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        pop: "0 1px 0 rgb(16 40 28 / 0.9), 0 8px 0 -4px rgb(16 40 28 / 0.9)",
        lift: "0 18px 40px -18px rgb(16 40 28 / 0.35)",
      },
      keyframes: {
        marquee: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        ping2: { "0%": { transform: "scale(1)", opacity: "0.7" }, "100%": { transform: "scale(2.6)", opacity: "0" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: {
        marquee: "marquee 38s linear infinite",
        ping2: "ping2 1.8s cubic-bezier(0,0,0.2,1) infinite",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
