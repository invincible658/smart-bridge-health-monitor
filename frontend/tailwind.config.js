/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        subtle: 'var(--bg-subtle)',
        elevated: 'var(--bg-elevated)',
        inset: 'var(--bg-inset)',
        
        border: {
          subtle: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        },

        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },

        signal: {
          critical: 'var(--signal-critical)',
          'critical-subtle': 'var(--signal-critical-subtle)',
          'critical-border': 'var(--signal-critical-border)',
          'critical-text': 'var(--signal-critical-text)',

          warning: 'var(--signal-warning)',
          'warning-subtle': 'var(--signal-warning-subtle)',
          'warning-border': 'var(--signal-warning-border)',
          'warning-text': 'var(--signal-warning-text)',

          nominal: 'var(--signal-nominal)',
          'nominal-subtle': 'var(--signal-nominal-subtle)',
          'nominal-border': 'var(--signal-nominal-border)',
          'nominal-text': 'var(--signal-nominal-text)',

          info: 'var(--signal-info)',
          'info-subtle': 'var(--signal-info-subtle)',
          'info-border': 'var(--signal-info-border)',
          'info-text': 'var(--signal-info-text)',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'SF Mono', 'Menlo', 'Consolas', 'Courier New', 'monospace'],
      },
      borderRadius: {
        swiss: '2px',
        micro: '1px',
      },
      boxShadow: {
        swiss: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'swiss-hover': '0 2px 4px 0 rgba(0, 0, 0, 0.08)',
      }
    },
  },
  plugins: [],
}
