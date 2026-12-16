import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, TouchableOpacity } from 'react-native';
import { Palette } from '@/theme/colors';
import { Spacing, Radii } from '@/theme/spacing';
import { Shadows } from '@/theme/shadows';

export interface AppCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'glass' | 'elevated' | 'subtle' | 'accent';
  onPress?: () => void;
  noPadding?: boolean;
}

export const AppCard: React.FC<AppCardProps> = ({
  children,
  style,
  variant = 'glass',
  onPress,
  noPadding = false,
}) => {
  const variantStyle =
    variant === 'elevated'
      ? styles.elevated
      : variant === 'subtle'
      ? styles.subtle
      : variant === 'accent'
      ? styles.accent
      : styles.glass;

  const content = (
    <View
      style={[
        styles.base,
        variantStyle,
        Shadows.card,
        noPadding && styles.noPadding,
        style,
      ]}
    >
      {children}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.xl, // 16px (matches website rounded-2xl)
    padding: Spacing.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  glass: {
    backgroundColor: Palette.surfaceCardGlass,
    borderColor: Palette.borderDefault,
  },
  elevated: {
    backgroundColor: Palette.surfaceCard,
    borderColor: Palette.borderSubtle,
  },
  subtle: {
    backgroundColor: Palette.surfaceDark,
    borderColor: Palette.borderSubtle,
  },
  accent: {
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  noPadding: {
    padding: 0,
  },
});
