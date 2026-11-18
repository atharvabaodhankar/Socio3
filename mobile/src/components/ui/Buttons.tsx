import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
  View,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Shadows } from '@/theme/shadows';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
  accessibilityLabel?: string;
}

/**
 * GradientButton: Primary Socio3 CTA with purple brand gradient and spring feedback
 */
export const GradientButton: React.FC<ButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  iconPosition = 'left',
  size = 'md',
  accessibilityLabel,
}) => {
  const isInteractive = !disabled && !loading;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const sizeStyle = size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeMd;
  const textSizeStyle = size === 'sm' ? styles.textSm : size === 'lg' ? styles.textLg : styles.textMd;

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (isInteractive) scale.value = withSpring(0.97, { damping: 12 });
        }}
        onPressOut={() => {
          if (isInteractive) scale.value = withSpring(1, { damping: 12 });
        }}
        disabled={!isInteractive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        style={[styles.container, Shadows.primaryButtonGlow, disabled && styles.disabled]}
      >
        <LinearGradient
          colors={disabled ? ['#333333', '#222222'] : (Palette.primaryGradient as unknown as [string, string])}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gradient, sizeStyle]}
        >
          {loading ? (
            <ActivityIndicator color={Palette.textPrimary} size="small" />
          ) : (
            <View style={styles.content}>
              {icon && iconPosition === 'left' ? <View style={styles.iconLeft}>{icon}</View> : null}
              <Text style={[styles.gradientText, textSizeStyle, textStyle]}>{title}</Text>
              {icon && iconPosition === 'right' ? <View style={styles.iconRight}>{icon}</View> : null}
            </View>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
};

export const PrimaryButton = GradientButton;

/**
 * SecondaryButton: Dark glass / outline button with spring feedback
 */
export const SecondaryButton: React.FC<ButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  iconPosition = 'left',
  size = 'md',
  accessibilityLabel,
}) => {
  const isInteractive = !disabled && !loading;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const sizeStyle = size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeMd;
  const textSizeStyle = size === 'sm' ? styles.textSm : size === 'lg' ? styles.textLg : styles.textMd;

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (isInteractive) scale.value = withSpring(0.97, { damping: 12 });
        }}
        onPressOut={() => {
          if (isInteractive) scale.value = withSpring(1, { damping: 12 });
        }}
        disabled={!isInteractive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        style={[styles.container, styles.secondary, sizeStyle, disabled && styles.disabled]}
      >
        {loading ? (
          <ActivityIndicator color={Palette.textPrimary} size="small" />
        ) : (
          <View style={styles.content}>
            {icon && iconPosition === 'left' ? <View style={styles.iconLeft}>{icon}</View> : null}
            <Text style={[styles.secondaryText, textSizeStyle, textStyle]}>{title}</Text>
            {icon && iconPosition === 'right' ? <View style={styles.iconRight}>{icon}</View> : null}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

/**
 * IconButton: Circular or rounded touchable icon button with min 44x44 target
 */
export interface IconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  variant?: 'ghost' | 'glass' | 'solid';
  size?: number;
  accessibilityLabel?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onPress,
  disabled = false,
  style,
  variant = 'ghost',
  size = 44,
  accessibilityLabel,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const variantStyle =
    variant === 'glass' ? styles.iconGlass : variant === 'solid' ? styles.iconSolid : styles.iconGhost;

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) scale.value = withSpring(0.9, { damping: 10 });
        }}
        onPressOut={() => {
          if (!disabled) scale.value = withSpring(1, { damping: 10 });
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={[
          styles.iconButtonBase,
          { width: size, height: size, borderRadius: size / 2 },
          variantStyle,
          disabled && styles.disabled,
          style,
        ]}
      >
        {icon}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  gradient: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: {
    backgroundColor: Palette.surfaceCardGlass,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeSm: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    minHeight: 38,
  },
  sizeMd: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    minHeight: 48,
  },
  sizeLg: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing['2xl'],
    minHeight: 56,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLeft: {
    marginRight: Spacing.sm,
  },
  iconRight: {
    marginLeft: Spacing.sm,
  },
  gradientText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
  },
  secondaryText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyMedium,
  },
  textSm: {
    fontSize: Typography.sizes.sm,
  },
  textMd: {
    fontSize: Typography.sizes.base,
  },
  textLg: {
    fontSize: Typography.sizes.lg,
  },
  disabled: {
    opacity: 0.5,
  },
  iconButtonBase: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGhost: {
    backgroundColor: 'transparent',
  },
  iconGlass: {
    backgroundColor: Palette.surfaceCardGlass,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  iconSolid: {
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
});
