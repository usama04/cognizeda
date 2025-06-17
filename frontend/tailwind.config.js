/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'eda-primary': '#1e40af',
        'eda-secondary': '#3730a3',
        'eda-accent': '#f59e0b',
        'eda-grid': '#e5e7eb',
        'eda-canvas': '#f9fafb',
      }
    }
  },
  plugins: [
    require('@tailwindcss/forms')({
      strategy: 'class', // Use class strategy to avoid global form styles
    }),
  ],
} 