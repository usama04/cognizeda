import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // EDA-specific colors matching frontend
        'eda-canvas': '#0A0A0A',
        'eda-grid': '#333333',
        'eda-grid-major': '#444444',
        'eda-wire': '#00FF00',
        'eda-component': '#FFFF00',
        'eda-selected': '#00BFFF',
        'eda-pin': '#FF6B6B',
      },
    },
  },
  plugins: [],
} satisfies Config;
