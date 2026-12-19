import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Heart, MessageCircle, Zap, Share2, MoreVertical } from 'lucide-react-native';
import { AppCard } from './AppCard';
import { Avatar } from './Avatar';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatRelativeTime, formatPol } from '@/utils/formatting';

export interface PostCardData {
  id: string;
  author: string;
  displayName?: string;
  avatarUrl?: string | null;
  caption?: string;
  imageUrl?: string | null;
  timestamp: number;
  likesCount?: number;
  commentsCount?: number;
  tipsAmount?: number;
  hasLiked?: boolean;
}

export interface PostCardProps {
  post: PostCardData;
  onPress?: () => void;
  onLike?: () => void;
  onComment?: () => void;
  onTip?: () => void;
  onShare?: () => void;
  onOptions?: () => void;
  /** Tap on the avatar or name; opens the creator's profile. */
  onAuthorPress?: () => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onPress,
  onLike,
  onComment,
  onTip,
  onShare,
  onOptions,
  onAuthorPress,
}) => {
  const authorAddress = typeof post.author === 'string' ? post.author : '';
  const authorName = post.displayName || (authorAddress ? formatAddress(authorAddress) : 'Anonymous');
  const timeString = formatRelativeTime(post.timestamp);

  const heartScale = useSharedValue(1);

  const triggerLike = () => {
    heartScale.value = withSequence(
      withTiming(1.35, { duration: 100 }),
      withSpring(1, { damping: 6, stiffness: 200 })
    );
    onLike?.();
  };

  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  return (
    <AppCard style={styles.card} onPress={onPress} noPadding>
      {/* ── Header: Avatar, Author, Options ── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={onAuthorPress}
          disabled={!onAuthorPress}
          activeOpacity={0.7}
          hitSlop={{ top: 6, bottom: 6 }}
          accessibilityRole="button"
          accessibilityLabel={`Open ${authorName}'s profile`}
        >
          <Avatar
            name={authorName}
            imageUrl={post.avatarUrl}
            size="md"
          />
          <View style={styles.authorInfo}>
            <Text style={styles.displayName} numberOfLines={1}>
              {authorName}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.addressText}>{formatAddress(post.author)}</Text>
              <Text style={styles.dotSeparator}>•</Text>
              <Text style={styles.timeText}>{timeString}</Text>
            </View>
          </View>
        </TouchableOpacity>

        {onOptions ? (
          <TouchableOpacity
            onPress={onOptions}
            style={styles.optionsButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Post options"
          >
            <MoreVertical size={18} color={Palette.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* ── Caption ── */}
      {post.caption ? (
        <View style={styles.captionContainer}>
          <Text style={styles.captionText}>{post.caption}</Text>
        </View>
      ) : null}

      {/* ── Post Media via expo-image ── */}
      {post.imageUrl ? (
        <View style={styles.mediaContainer}>
          <Image
            source={{ uri: post.imageUrl }}
            style={styles.mediaImage}
            contentFit="cover"
            transition={300}
            cachePolicy="memory-disk"
          />
        </View>
      ) : null}

      {/* ── Actions Bar: Like, Comment, Tip, Share ── */}
      <View style={styles.actionsBar}>
        <View style={styles.leftActions}>
          {/* Animated Like Button */}
          <Pressable
            style={styles.actionBtn}
            onPress={triggerLike}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={`Like post, ${post.likesCount || 0} likes`}
          >
            <Animated.View style={heartAnimatedStyle}>
              <Heart
                size={19}
                color={post.hasLiked ? Palette.error : Palette.textSecondary}
                fill={post.hasLiked ? Palette.error : 'transparent'}
              />
            </Animated.View>
            <Text
              style={[
                styles.actionCount,
                post.hasLiked && { color: Palette.error, fontFamily: FontFamily.bodyBold },
              ]}
            >
              {post.likesCount || 0}
            </Text>
          </Pressable>

          {/* Comment */}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={onComment}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={`Comments, ${post.commentsCount || 0} comments`}
          >
            <MessageCircle size={19} color={Palette.textSecondary} />
            <Text style={styles.actionCount}>{post.commentsCount || 0}</Text>
          </TouchableOpacity>

          {/* Tip Sparks */}
          <TouchableOpacity
            style={[styles.actionBtn, styles.tipBtn]}
            onPress={onTip}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Tip author with Sparks"
          >
            <Zap size={16} color={Palette.accentGold} fill={Palette.accentGold} />
            <Text style={[styles.actionCount, styles.tipText]}>Tip</Text>
          </TouchableOpacity>

          {/* On-chain POL tips (web shows the same "POL in tips"); hidden when it rounds to 0 */}
          {formatPol(post.tipsAmount) ? (
            <Text style={styles.polTips}>{formatPol(post.tipsAmount)} POL</Text>
          ) : null}
        </View>

        {/* Share */}
        {onShare ? (
          <TouchableOpacity
            style={styles.shareBtn}
            onPress={onShare}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Share post"
          >
            <Share2 size={18} color={Palette.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
    </AppCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorInfo: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  displayName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  addressText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
  },
  dotSeparator: {
    color: Palette.textMuted,
    marginHorizontal: 4,
    fontSize: 10,
  },
  timeText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  optionsButton: {
    padding: Spacing.xs,
  },
  captionContainer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  captionText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.base,
    lineHeight: Typography.lineHeights.base,
  },
  mediaContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: Palette.surfaceElevated,
    overflow: 'hidden',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.borderSubtle,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xl,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  actionCount: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  tipBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  tipText: {
    color: Palette.accentGold,
    fontWeight: '600',
  },
  polTips: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
    marginLeft: -Spacing.sm,
  },
  shareBtn: {
    padding: 4,
  },
});
