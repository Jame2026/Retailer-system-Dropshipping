import daisyui from 'daisyui';
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Design tokens from src/assets/styles/globals.css. The channel-based
        // vars are what make opacity modifiers (bg-primary/20) work.
        primary: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          dark: 'rgb(var(--color-primary-dark) / <alpha-value>)',
          tint: 'rgb(var(--color-primary-tint) / <alpha-value>)',
        },
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        body: 'rgb(var(--color-body) / <alpha-value>)',
        'body-strong': 'rgb(var(--color-body-strong) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        deep: 'rgb(var(--color-deep) / <alpha-value>)',
        warm: 'rgb(var(--color-warm) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        sale: 'rgb(var(--color-sale) / <alpha-value>)',

        brand: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          900: '#134e4a',
        },
        dark: {
          bg: '#0B0F17',
          card: '#111827',
          border: '#1F2937',
          muted: '#9CA3AF',
        }
      },
      // Deliberately new keys, not overrides of rounded-sm/md/lg: redefining
      // those would resize every component already using them.
      borderRadius: {
        input: 'var(--radius-input)',
        card: 'var(--radius-card)',
        panel: 'var(--radius-panel)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
      },
      fontFamily: {
        sans: ['Figtree', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Figtree', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'ds-caption': ['0.75rem', { lineHeight: '1rem' }],
        'ds-body': ['0.875rem', { lineHeight: '1.25rem' }],
        'ds-subhead': ['1rem', { lineHeight: '1.5rem' }],
        'ds-title': ['1.25rem', { lineHeight: '1.75rem' }],
        'ds-display': ['1.75rem', { lineHeight: '2.125rem' }],
      },
    },
  },
  plugins: [daisyui],
  // base:false keeps daisyUI from restyling the admin app; only components used via btn/badge/etc. classes change.
  daisyui: {
    base: false,
    logs: false,
    themes: [{
      dropship: {
        primary: '#0E7C70', 'primary-content': '#ffffff',
        secondary: '#F5A54A', 'secondary-content': '#1f1300',
        accent: '#2EE6E0', 'accent-content': '#06302e',
        neutral: '#0F3D3E', 'neutral-content': '#ffffff',
        'base-100': '#ffffff', 'base-200': '#F1F5F7', 'base-300': '#E3E9EC', 'base-content': '#0F172A',
        info: '#3b82f6', success: '#22c55e', warning: '#F5A54A', error: '#D93A36',
        '--rounded-box': '14px', '--rounded-btn': '10px', '--rounded-badge': '999px',
        '--btn-text-case': 'none', '--animation-btn': '0.18s',
      },
    }],
  },
}
