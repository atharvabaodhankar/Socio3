/**
 * Socio3 Design System - Theme Colors
 * Extracted directly from frontend/src/index.css, App.css, and component sources.
 */

export const Palette = {
  // Brand Gradients
  primaryGradient: ['#667eea', '#764ba2'] as const,
  primaryStart: '#667eea',
  primaryEnd: '#764ba2',

  // Avatar Gradient (matches website PostCard.jsx w-10 h-10 from-purple-500 to-pink-500)
  avatarGradient: ['#a855f7', '#ec4899'] as const,

  // Top Accent Modal Lines (matches website Modal.jsx)
  modalSuccessGradient: ['#10b981', '#6ee7b7'] as const,
  modalErrorGradient: ['#ef4444', '#fca5a5'] as const,

  // Surfaces & Backgrounds
  background: '#000000',
  surfaceDark: '#0c0c0e',
  surfaceCard: '#131313',
  surfaceCardGlass: 'rgba(255, 255, 255, 0.05)',
  surfaceElevated: '#1a1a1a',
  surfaceInput: '#161618',

  // Modals & Sheets
  modalBackground: '#0a0a0a',
  modalBackdrop: 'rgba(0, 0, 0, 0.75)',

  // Borders & Dividers
  borderSubtle: 'rgba(255, 255, 255, 0.05)',
  borderDefault: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.20)',
  borderHighlight: 'rgba(102, 126, 234, 0.40)',

  // Text Hierarchy
  textPrimary: '#ffffff',
  textSecondary: '#c4c7c8',
  textMuted: '#8e9192',
  textDisabled: '#555555',

  // Accents & State
  accentGold: '#f59e0b',
  sparksYellow: '#fbbf24',
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',

  // Skeleton Shimmer (matches website index.css .skeleton-shimmer)
  skeletonBackground: '#1a1a1a',
  skeletonShimmer: 'rgba(255, 255, 255, 0.08)',

  // Tab & Navigation
  tabBarBackground: '#0c0c0e',
  tabBarBorder: '#1f1f23',
  tabActive: '#8b5cf6',
  tabInactive: '#6b7280',
} as const;

export type PaletteColor = keyof typeof Palette;
