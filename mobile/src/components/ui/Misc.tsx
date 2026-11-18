import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { CheckCircle, AlertTriangle, AlertCircle, Info } from 'lucide-react-native';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Shadows } from '@/theme/shadows';

export interface DividerProps {
  label?: string;
  style?: ViewStyle;
}

export const Divider: React.FC<DividerProps> = ({ label, style }) => {
  if (label) {
    return (
      <View style={[styles.dividerWithLabel, style]}>
        <View style={styles.line} />
        <Text style={styles.dividerLabel}>{label}</Text>
        <View style={styles.line} />
      </View>
    );
  }

  return <View style={[styles.lineOnly, style]} />;
};

export interface BadgeProps {
  label: string;
  variant?: 'gold' | 'primary' | 'success' | 'error' | 'subtle';
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'subtle',
  icon,
  style,
}) => {
  const variantStyles =
    variant === 'gold'
      ? styles.badgeGold
      : variant === 'primary'
      ? styles.badgePrimary
      : variant === 'success'
      ? styles.badgeSuccess
      : variant === 'error'
      ? styles.badgeError
      : styles.badgeSubtle;

  const textVariantStyles =
    variant === 'gold'
      ? styles.badgeGoldText
      : variant === 'primary'
      ? styles.badgePrimaryText
      : variant === 'success'
      ? styles.badgeSuccessText
      : variant === 'error'
      ? styles.badgeErrorText
      : styles.badgeSubtleText;

  return (
    <View style={[styles.badgeBase, variantStyles, style]}>
      {icon ? <View style={styles.badgeIcon}>{icon}</View> : null}
      <Text style={[styles.badgeText, textVariantStyles]}>{label}</Text>
    </View>
  );
};

export interface ToastProps {
  visible: boolean;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  onDismiss?: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({
  visible,
  message,
  type = 'info',
  onDismiss,
  duration = 3000,
}) => {
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.value = withTiming(0, { duration: 250 });
      opacity.value = withTiming(1, { duration: 250 });

      const timer = setTimeout(() => {
        translateY.value = withTiming(-100, { duration: 250 });
        opacity.value = withTiming(0, { duration: 250 });
        onDismiss?.();
      }, duration);

      return () => clearTimeout(timer);
    } else {
      translateY.value = withTiming(-100, { duration: 200 });
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [visible, duration, onDismiss, translateY, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  if (!visible) return null;

  const IconComponent =
    type === 'success'
      ? CheckCircle
      : type === 'error'
      ? AlertCircle
      : type === 'warning'
      ? AlertTriangle
      : Info;

  const iconColor =
    type === 'success'
      ? Palette.success
      : type === 'error'
      ? Palette.error
      : type === 'warning'
      ? Palette.warning
      : Palette.info;

  return (
    <Animated.View style={[styles.toastContainer, Shadows.modal, animatedStyle]}>
      <IconComponent size={20} color={iconColor} style={styles.toastIcon} />
      <Text style={styles.toastMessage}>{message}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  lineOnly: {
    height: 1,
    backgroundColor: Palette.borderSubtle,
    width: '100%',
    marginVertical: Spacing.md,
  },
  dividerWithLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Palette.borderSubtle,
  },
  dividerLabel: {
    marginHorizontal: Spacing.md,
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    textTransform: 'uppercase',
  },
  badgeBase: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  badgeIcon: {
    marginRight: 4,
  },
  badgeText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.xs,
  },
  badgeGold: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  badgeGoldText: {
    color: Palette.accentGold,
  },
  badgePrimary: {
    backgroundColor: 'rgba(102, 126, 234, 0.15)',
    borderColor: 'rgba(102, 126, 234, 0.4)',
  },
  badgePrimaryText: {
    color: Palette.primaryStart,
  },
  badgeSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  badgeSuccessText: {
    color: Palette.success,
  },
  badgeError: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  badgeErrorText: {
    color: Palette.error,
  },
  badgeSubtle: {
    backgroundColor: Palette.surfaceElevated,
    borderColor: Palette.borderDefault,
  },
  badgeSubtleText: {
    color: Palette.textSecondary,
  },
  toastContainer: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    backgroundColor: Palette.surfaceCard,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 9999,
  },
  toastIcon: {
    marginRight: Spacing.md,
  },
  toastMessage: {
    flex: 1,
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
});

