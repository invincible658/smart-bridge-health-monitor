/**
 * Swiss Minimalist Theme Tokens & Recharts Helpers
 * Single source of truth for programmatic SVG styles in Recharts
 */

export const THEME_COLORS = {
  light: {
    canvas: '#f6f7f9',
    surface: '#ffffff',
    subtle: '#f1f3f6',
    elevated: '#e5e8ed',
    borderSubtle: '#e2e6eb',
    borderStrong: '#cbd2d9',
    textPrimary: '#0a0c10',
    textSecondary: '#475467',
    textMuted: '#808c9c',

    signalCritical: '#dc2626',
    signalWarning: '#d97706',
    signalNominal: '#059669',
    signalInfo: '#0284c7',

    chartGrid: '#edf0f5',
    chartAxis: '#808c9c',
    tooltipBg: '#ffffff',
    tooltipBorder: '#cbd2d9',
    tooltipText: '#0a0c10',
  },
  dark: {
    canvas: '#09090b',
    surface: '#121215',
    subtle: '#18181c',
    elevated: '#222227',
    borderSubtle: '#27272e',
    borderStrong: '#3f3f4a',
    textPrimary: '#f4f4f7',
    textSecondary: '#a1a1aa',
    textMuted: '#71717a',

    signalCritical: '#ef4444',
    signalWarning: '#f59e0b',
    signalNominal: '#10b981',
    signalInfo: '#38bdf8',

    chartGrid: '#1c1c22',
    chartAxis: '#52525e',
    tooltipBg: '#121215',
    tooltipBorder: '#27272e',
    tooltipText: '#f4f4f7',
  }
};

export const getThemeColors = (isDark) => (isDark ? THEME_COLORS.dark : THEME_COLORS.light);
