/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./store/**/*.{ts,tsx}",
    "./types/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      colors: {
        // Custom semantic tokens that match the CSS design tokens
        market: {
          up: "#34d399",
          down: "#f87171",
          neutral: "#94a3b8",
        },
      },
      animation: {
        "flash-up": "flash-up 0.4s ease-out forwards",
        "flash-down": "flash-down 0.4s ease-out forwards",
        "pulse-dot": "pulse-dot 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
