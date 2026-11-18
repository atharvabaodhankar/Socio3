/**
 * Socio3 Design System - Theme Colors
 * Lifted directly from the website palette (frontend/src/index.css)
 */

export const Palette = {
  // Brand Gradients
  primaryGradient: ['#667eea', '#764ba2'] as const,
  primaryStart: '#667eea',
  primaryEnd: '#764ba2',

  // Surfaces & Backgrounds
  background: '#000000',
  surfaceDark: '#0c0c0e',
  surfaceCard: '#131313',
  surfaceElevated: '#1a1a1a',
  surfaceGlass: 'rgba(255, 255, 255, 0.05)',

  // Borders & Dividers
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderDefault: 'rgba(255, 255, 255, 0.12)',
  borderHighlight: 'rgba(102, 126, 234, 0.4)',

  // Text Hierarchy
  textPrimary: '#ffffff',
  textSecondary: '#c4c7c8',
  textMuted: '#8e9192',
  textDisabled: '#555555',

  // Accent & Actions
  accentGold: '#f59e0b',
  sparksYellow: '#fbbf24',
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',

  // Tab & Navigation
  tabBarBackground: '#0c0c0e',
  tabBarBorder: '#1f1f23',
  tabActive: '#8b5cf6',
  tabInactive: '#6b7280',
} as const;

export type PaletteColor = keyof typeof Palette;
