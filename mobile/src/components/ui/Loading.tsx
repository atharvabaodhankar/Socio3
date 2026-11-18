import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, ViewStyle, ScrollView } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { AppCard } from './AppCard';

export interface LoadingIndicatorProps {
  message?: string;
  size?: 'small' | 'large';
  fullscreen?: boolean;
}

export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  message,
  size = 'large',
  fullscreen = false,
}) => {
  return (
    <View style={[styles.loadingCenter, fullscreen && styles.fullscreen]}>
      <ActivityIndicator size={size} color={Palette.primaryStart} />
      {message ? <Text style={styles.loadingMessage}>{message}</Text> : null}
    </View>
  );
};

export interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export const SkeletonBlock: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  borderRadius = Radii.sm,
  style,
}) => {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1000 }), -1, true);
  }, [pulse]);

  const animatedStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      pulse.value,
      [0, 1],
      ['rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.12)']
    );
    return { backgroundColor };
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

export const SkeletonCircle: React.FC<{ size: number; style?: ViewStyle }> = ({
  size,
  style,
}) => {
  return (
    <SkeletonBlock
      width={size}
      height={size}
      borderRadius={size / 2}
      style={style}
    />
  );
};

/**
 * StorySkeleton: Matches website's frontend/src/components/skeletons/StorySkeleton.jsx
 */
export const StorySkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
  return (
    <View style={styles.storySkeletonRow}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={styles.storySkeletonItem}>
          <SkeletonCircle size={56} style={{ marginBottom: 6 }} />
          <SkeletonBlock width={48} height={8} borderRadius={Radii.full} />
        </View>
      ))}
    </View>
  );
};

/**
 * CommentSkeleton: Matches comment card placeholders
 */
export const CommentSkeleton: React.FC = () => {
  return (
    <AppCard style={styles.commentSkeletonCard} variant="subtle">
      <View style={styles.commentSkeletonHeader}>
        <SkeletonCircle size={32} />
        <View style={{ marginLeft: Spacing.sm }}>
          <SkeletonBlock width={90} height={12} borderRadius={Radii.full} />
          <SkeletonBlock width={60} height={8} borderRadius={Radii.full} style={{ marginTop: 4 }} />
        </View>
      </View>
      <SkeletonBlock width="100%" height={12} borderRadius={Radii.full} style={{ marginTop: Spacing.sm }} />
      <SkeletonBlock width="70%" height={12} borderRadius={Radii.full} style={{ marginTop: 6 }} />
    </AppCard>
  );
};

/**
 * PostCardSkeleton: Directly mirrors website's frontend/src/components/skeletons/PostCardSkeleton.jsx
 */
export const PostCardSkeleton: React.FC = () => {
  return (
    <AppCard style={styles.skeletonCard} noPadding>
      {/* Header: avatar + name + timestamp */}
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonAuthorRow}>
          <SkeletonCircle size={40} />
          <View style={styles.skeletonAuthorText}>
            <SkeletonBlock width={112} height={14} borderRadius={Radii.full} />
            <SkeletonBlock
              width={80}
              height={10}
              borderRadius={Radii.full}
              style={{ marginTop: 6 }}
            />
          </View>
        </View>
        <SkeletonCircle size={24} />
      </View>

      {/* Post Image Placeholder */}
      <SkeletonBlock width="100%" height={240} borderRadius={0} />

      {/* Action Row */}
      <View style={styles.skeletonActions}>
        <View style={styles.skeletonActionGroup}>
          <SkeletonBlock width={56} height={24} borderRadius={Radii.full} />
          <SkeletonBlock width={56} height={24} borderRadius={Radii.full} />
          <SkeletonBlock width={64} height={24} borderRadius={Radii.full} />
        </View>
        <SkeletonCircle size={24} />
      </View>

      {/* Caption lines */}
      <View style={styles.skeletonCaptions}>
        <SkeletonBlock width="100%" height={12} borderRadius={Radii.full} />
        <SkeletonBlock
          width="75%"
          height={12}
          borderRadius={Radii.full}
          style={{ marginTop: 8 }}
        />
      </View>
    </AppCard>
  );
};

const styles = StyleSheet.create({
  loadingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  fullscreen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  loadingMessage: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
    marginTop: Spacing.md,
  },
  storySkeletonRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  storySkeletonItem: {
    alignItems: 'center',
    width: 60,
  },
  commentSkeletonCard: {
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  commentSkeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonCard: {
    marginBottom: Spacing.lg,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
  },
  skeletonAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonAuthorText: {
    marginLeft: Spacing.md,
  },
  skeletonActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.borderSubtle,
  },
  skeletonActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  skeletonCaptions: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
});
