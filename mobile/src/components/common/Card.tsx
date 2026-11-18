import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Palette } from '@/theme/colors';
import { Spacing, Radii } from '@/theme/spacing';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'elevated' | 'glass' | 'subtle';
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  variant = 'elevated',
}) => {
  return (
    <View style={[styles.base, styles[variant], style]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    borderWidth: 1,
  },
  elevated: {
    backgroundColor: Palette.surfaceCard,
    borderColor: Palette.borderSubtle,
  },
  glass: {
    backgroundColor: Palette.surfaceGlass,
    borderColor: Palette.borderDefault,
  },
  subtle: {
    backgroundColor: Palette.surfaceDark,
    borderColor: 'transparent',
  },
});
