import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Heart, MessageCircle, Zap, Share2, MoreVertical } from 'lucide-react-native';
import { AppCard } from './AppCard';
import { Avatar } from './Avatar';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatRelativeTime } from '@/utils/formatting';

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
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  onPress,
  onLike,
  onComment,
  onTip,
  onShare,
  onOptions,
}) => {
  const authorName = post.displayName || formatAddress(post.author);
  const timeString = formatRelativeTime(post.timestamp);

  return (
    <AppCard style={styles.card} onPress={onPress} noPadding>
      {/* ── Header: Avatar, Author, Options ── */}
      <View style={styles.header}>
        <View style={styles.authorRow}>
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
        </View>

        {onOptions ? (
          <TouchableOpacity
            onPress={onOptions}
            style={styles.optionsButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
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

      {/* ── Post Media ── */}
      {post.imageUrl ? (
        <View style={styles.mediaContainer}>
          <Image
            source={{ uri: post.imageUrl }}
            style={styles.mediaImage}
            resizeMode="cover"
          />
        </View>
      ) : null}

      {/* ── Actions Bar: Like, Comment, Tip, Share ── */}
      <View style={styles.actionsBar}>
        <View style={styles.leftActions}>
          {/* Like */}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={onLike}
            activeOpacity={0.7}
          >
            <Heart
              size={18}
              color={post.hasLiked ? Palette.error : Palette.textSecondary}
              fill={post.hasLiked ? Palette.error : 'transparent'}
            />
            <Text
              style={[
                styles.actionCount,
                post.hasLiked && { color: Palette.error },
              ]}
            >
              {post.likesCount || 0}
            </Text>
          </TouchableOpacity>

          {/* Comment */}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={onComment}
            activeOpacity={0.7}
          >
            <MessageCircle size={18} color={Palette.textSecondary} />
            <Text style={styles.actionCount}>{post.commentsCount || 0}</Text>
          </TouchableOpacity>

          {/* Tip Sparks */}
          <TouchableOpacity
            style={[styles.actionBtn, styles.tipBtn]}
            onPress={onTip}
            activeOpacity={0.7}
          >
            <Zap size={18} color={Palette.accentGold} fill={Palette.accentGold} />
            <Text style={[styles.actionCount, styles.tipText]}>
              {post.tipsAmount ? `${post.tipsAmount} Sparks` : 'Tip'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Share */}
        {onShare ? (
          <TouchableOpacity
            style={styles.shareBtn}
            onPress={onShare}
            activeOpacity={0.7}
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
    gap: Spacing.lg,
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
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  tipText: {
    color: Palette.accentGold,
    fontWeight: '600',
  },
  shareBtn: {
    padding: 4,
  },
});

