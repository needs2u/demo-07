/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Montserrat_400Regular', 'Helvetica', 'Arial', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#063970', // Brand Navy Blue
          50: '#f0f5fa',
          100: '#e1ebf4',
          200: '#c3d8e9',
          300: '#a5c4df',
          400: '#699ccb',
          500: '#2d74b7',
          600: '#063970', // Brand Navy Blue
          700: '#052e5a',
          800: '#042243',
          900: '#02172d',
          brand: '#063970', // Vibrant Brand Blue
        },
        purple: {
          DEFAULT: '#612e9b',
          50: '#faf5ff',
          100: '#f3e8ff',
          500: '#a855f7',
          600: '#9333ea',
          700: '#7e22ce',
          800: '#6b21a8',
          900: '#581c87',
        },
        slate: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
        },
        success: '#2ea01b', // Brand Green
        warning: '#f59e0b',
        danger: '#ef4444',
        // Rentals app semantic tokens (from rentals/global.css @theme)
        bg: '#FFFFFF',
        'primary-light': '#f3e8ff',
        'primary-dark': '#4c227a',
        'text-primary': '#111827',
        'text-secondary': '#6B7280',
        border: '#E5E7EB',
      },
    },
  },
  plugins: [],
}
