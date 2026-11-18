/**
 * Socio3 Design System - Shadows & Elevation
 */

import { Platform, ViewStyle } from 'react-native';
import { Palette } from './colors';

export const Shadows = {
  card: Platform.select<ViewStyle>({
    android: {
      elevation: 4,
    },
    default: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 12,
    },
  }) as ViewStyle,

  modal: Platform.select<ViewStyle>({
    android: {
      elevation: 16,
    },
    default: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.7,
      shadowRadius: 32,
    },
  }) as ViewStyle,

  primaryButtonGlow: Platform.select<ViewStyle>({
    android: {
      elevation: 6,
    },
    default: {
      shadowColor: Palette.primaryStart,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.4,
      shadowRadius: 14,
    },
  }) as ViewStyle,

  sparksGlow: Platform.select<ViewStyle>({
    android: {
      elevation: 4,
    },
    default: {
      shadowColor: Palette.accentGold,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
  }) as ViewStyle,
};

