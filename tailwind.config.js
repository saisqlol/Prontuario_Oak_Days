/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF7F2',
        surface: '#FFFFFF',
        subtle: '#F3EEE7',
        ink: { 900: '#201B16', 700: '#4B443C', 500: '#8A8075' },
        line: '#E6DED4',
        salvia: { 100: '#E4ECE7', 600: '#5E7D6A', 700: '#4C6656' },
        clinic: { 100: '#DFEBEA', 600: '#2F6D6A' },
        terracotta: { 100: '#F5E5DE', 500: '#C27A5B' },
        lavanda: { 100: '#ECE8F2', 500: '#8D7DA8' },
        danger: { 100: '#F8E1DF', 600: '#B3261E' },
        success: { 600: '#3E7A4F' },
        warning: { 600: '#9A6B1F' },
        info: { 600: '#3E6477' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: { card: '12px', modal: '16px' },
      boxShadow: {
        soft: '0 1px 2px rgba(32,27,22,.06), 0 4px 16px rgba(32,27,22,.05)',
      },
    },
  },
  plugins: [],
}
