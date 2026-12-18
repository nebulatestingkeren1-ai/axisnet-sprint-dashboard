/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './public/**/*.html',
    './public/**/*.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Figtree"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow"', '"Figtree"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      colors: {
        axis: {
          50: 'rgb(var(--axis-50) / <alpha-value>)',
          100: 'rgb(var(--axis-100) / <alpha-value>)',
          200: 'rgb(var(--axis-200) / <alpha-value>)',
          300: 'rgb(var(--axis-300) / <alpha-value>)',
          400: 'rgb(var(--axis-400) / <alpha-value>)',
          500: 'rgb(var(--axis-500) / <alpha-value>)',
          600: 'rgb(var(--axis-600) / <alpha-value>)',
          700: 'rgb(var(--axis-700) / <alpha-value>)',
          800: 'rgb(var(--axis-800) / <alpha-value>)',
          900: 'rgb(var(--axis-900) / <alpha-value>)',
          950: 'rgb(var(--axis-950) / <alpha-value>)'
        }
      }
    }
  },
  plugins: []
};
