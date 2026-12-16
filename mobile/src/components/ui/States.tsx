import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react-native';
import { AppCard } from './AppCard';
import { GradientButton, SecondaryButton } from './Buttons';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionTitle?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionTitle,
  onAction,
  style,
}) => {
  return (
    <AppCard style={[styles.container, style]} variant="subtle">
      <View style={styles.iconCircle}>
        {icon || <Inbox size={32} color={Palette.textMuted} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionTitle && onAction ? (
        <GradientButton
          title={actionTitle}
          onPress={onAction}
          size="sm"
          style={styles.actionBtn}
        />
      ) : null}
    </AppCard>
  );
};

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryTitle?: string;
  style?: ViewStyle;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  onRetry,
  retryTitle = 'Try Again',
  style,
}) => {
  return (
    <AppCard style={[styles.container, styles.errorCard, style]}>
      <View style={[styles.iconCircle, styles.errorIconCircle]}>
        <AlertCircle size={32} color={Palette.error} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.errorMessage}>{message}</Text>
      {onRetry ? (
        <SecondaryButton
          title={retryTitle}
          onPress={onRetry}
          size="sm"
          icon={<RefreshCw size={14} color={Palette.textPrimary} />}
          style={styles.actionBtn}
        />
      ) : null}
    </AppCard>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
  },
  errorCard: {
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  errorIconCircle: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  title: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.lg,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  description: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.base,
    maxWidth: 280,
  },
  errorMessage: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.base,
    maxWidth: 280,
  },
  actionBtn: {
    marginTop: Spacing.xl,
  },
});

