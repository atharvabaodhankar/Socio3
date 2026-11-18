import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePostDetails } from '@/hooks/usePostDetails';
import { Avatar, AppCard, Modal, PrimaryButton, Toast, Badge, EmptyState, CommentSkeleton } from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatRelativeTime } from '@/utils/formatting';
import { Heart, MessageCircle, Zap, Send, Sparkles } from 'lucide-react-native';

export default function PostDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const {
    post,
    comments,
    loading,
    error,
    commentText,
    setCommentText,
    superTipAmount,
    setSuperTipAmount,
    isSubmitting,
    handleLike,
    handleAddComment,
    handleTipPost,
  } = usePostDetails(id || '1');

  const [isTipModalOpen, setIsTipModalOpen] = useState(false);
  const [selectedTip, setSelectedTip] = useState(10);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const heartScale = useSharedValue(1);

  const triggerLike = () => {
    heartScale.value = withSequence(
      withTiming(1.35, { duration: 100 }),
      withSpring(1, { damping: 6, stiffness: 200 })
    );
    handleLike();
  };

  const heartAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const onSendComment = async () => {
    const success = await handleAddComment();
    if (success && superTipAmount > 0) {
      setToastMessage(`Posted Super Comment with ${superTipAmount} Sparks tip! ⚡️`);
    }
  };

  const onConfirmTip = async () => {
    const ok = await handleTipPost(selectedTip);
    if (ok) {
      setToastMessage(`Tipped ${selectedTip} Sparks to creator! ⚡️`);
      setIsTipModalOpen(false);
    }
  };

  if (loading || !post) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={Palette.primaryStart} />
        <Text style={styles.loadingText}>Loading post details...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      style={styles.screen}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Author Header */}
        <View style={styles.authorHeader}>
          <Avatar name={post.author} size="md" />
          <View style={styles.authorMeta}>
            <Text style={styles.authorName}>
              {post.author === '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b' ? 'atharva' : 'creator'}
            </Text>
            <Text style={styles.authorAddress}>{formatAddress(post.author)}</Text>
          </View>
          <Text style={styles.timestamp}>{formatRelativeTime(post.timestamp)}</Text>
        </View>

        {/* Media / Image */}
        {post.imageUrl ? (
          <View style={styles.mediaContainer}>
            <Image
              source={{ uri: post.imageUrl }}
              style={styles.mediaImage}
              contentFit="cover"
              transition={200}
              cachePolicy="memory-disk"
            />
          </View>
        ) : null}

        {/* Caption */}
        {post.caption ? (
          <View style={styles.captionContainer}>
            <Text style={styles.captionText}>{post.caption}</Text>
          </View>
        ) : null}

        {/* Interaction Metrics Bar */}
        <View style={styles.actionsBar}>
          <Pressable
            style={styles.actionBtn}
            onPress={triggerLike}
            accessibilityLabel="Like post"
          >
            <Animated.View style={heartAnimatedStyle}>
              <Heart
                size={20}
                color={post.hasLiked ? Palette.error : Palette.textSecondary}
                fill={post.hasLiked ? Palette.error : 'transparent'}
              />
            </Animated.View>
            <Text style={[styles.actionCount, post.hasLiked && { color: Palette.error, fontFamily: FontFamily.bodyBold }]}>
              {post.likesCount || 0}
            </Text>
          </Pressable>

          <View style={styles.actionBtn}>
            <MessageCircle size={20} color={Palette.textSecondary} />
            <Text style={styles.actionCount}>{comments.length}</Text>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, styles.tipPill]}
            onPress={() => setIsTipModalOpen(true)}
            activeOpacity={0.7}
            accessibilityLabel="Tip author with Sparks"
          >
            <Zap size={16} color={Palette.accentGold} fill={Palette.accentGold} />
            <Text style={styles.tipPillText}>Tip Sparks</Text>
          </TouchableOpacity>
        </View>

        {/* Comments Section */}
        <View style={styles.commentsContainer}>
          <Text style={styles.commentsHeaderTitle}>Comments ({comments.length})</Text>

          {comments.length > 0 ? (
            comments.map((comment) => {
              const isSuperComment = Boolean(comment.sparksTip && comment.sparksTip > 0);
              return (
                <AppCard
                  key={comment.id}
                  style={[styles.commentCard, isSuperComment && styles.superCommentCard]}
                  variant={isSuperComment ? 'accent' : 'subtle'}
                >
                  <View style={styles.commentHeader}>
                    <Avatar name={comment.username} imageUrl={comment.avatarUrl} size="sm" />
                    <View style={styles.commentAuthorInfo}>
                      <Text style={styles.commentUsername}>@{comment.username}</Text>
                      <Text style={styles.commentTime}>{formatRelativeTime(comment.timestamp)}</Text>
                    </View>
                    {isSuperComment ? (
                      <Badge
                        label={`${comment.sparksTip} Sparks`}
                        variant="gold"
                        icon={<Sparkles size={10} color={Palette.accentGold} />}
                      />
                    ) : null}
                  </View>
                  <Text style={styles.commentBody}>{comment.text}</Text>
                </AppCard>
              );
            })
          ) : (
            <EmptyState
              title="No Comments Yet"
              description="Be the first to share your thoughts or send a highlighted Super Comment!"
            />
          )}
        </View>
      </ScrollView>

      {/* Fixed Bottom Comment Input Bar */}
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {/* Super comment tip selectors */}
        <View style={styles.superCommentRow}>
          <Text style={styles.superCommentLabel}>Super Comment:</Text>
          {[0, 10, 25, 50].map((amt) => (
            <TouchableOpacity
              key={amt}
              onPress={() => setSuperTipAmount(amt)}
              style={[
                styles.tipSelectChip,
                superTipAmount === amt && styles.tipSelectChipActive,
              ]}
              accessibilityLabel={`Super comment ${amt} Sparks`}
            >
              <Text
                style={[
                  styles.tipSelectText,
                  superTipAmount === amt && styles.tipSelectTextActive,
                ]}
              >
                {amt === 0 ? 'None' : `⚡️ ${amt}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.inputRow}>
          <TextInput
            placeholder="Write a comment..."
            placeholderTextColor={Palette.textMuted}
            value={commentText}
            onChangeText={setCommentText}
            style={styles.textInput}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!commentText.trim() || isSubmitting) && styles.sendButtonDisabled,
            ]}
            onPress={onSendComment}
            disabled={!commentText.trim() || isSubmitting}
            accessibilityLabel="Send comment"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Send size={18} color="#ffffff" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Tip Modal */}
      <Modal
        visible={isTipModalOpen}
        onClose={() => setIsTipModalOpen(false)}
        title="Tip Creator with Sparks"
      >
        <Text style={styles.modalSub}>
          Send Sparks to support this content creator with 0 gas fees on Polygon Amoy.
        </Text>
        <View style={styles.tipOptionsRow}>
          {[10, 25, 50, 100].map((amt) => (
            <TouchableOpacity
              key={amt}
              onPress={() => setSelectedTip(amt)}
              style={[
                styles.tipOptionBtn,
                selectedTip === amt && styles.tipOptionBtnActive,
              ]}
            >
              <Zap
                size={14}
                color={selectedTip === amt ? '#000000' : Palette.accentGold}
                fill={selectedTip === amt ? '#000000' : Palette.accentGold}
              />
              <Text
                style={[
                  styles.tipOptionText,
                  selectedTip === amt && styles.tipOptionTextActive,
                ]}
              >
                {amt}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <PrimaryButton
          title={`Confirm Tip (${selectedTip} Sparks)`}
          onPress={onConfirmTip}
          style={{ marginTop: Spacing.xl }}
        />
      </Modal>

      <Toast
        visible={Boolean(toastMessage)}
        message={toastMessage || ''}
        type="success"
        onDismiss={() => setToastMessage(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
  scrollContent: {
    paddingBottom: 130,
  },
  authorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  authorMeta: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  authorName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  authorAddress: {
    color: Palette.textMuted,
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
  },
  timestamp: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  mediaContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: Palette.surfaceElevated,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  captionContainer: {
    padding: Spacing.lg,
  },
  captionText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.base,
    lineHeight: Typography.lineHeights.base,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.borderSubtle,
    gap: Spacing.xl,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionCount: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  tipPill: {
    marginLeft: 'auto',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  tipPillText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.xs,
  },
  commentsContainer: {
    padding: Spacing.lg,
  },
  commentsHeaderTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
    marginBottom: Spacing.md,
  },
  commentCard: {
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  superCommentCard: {
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs + 2,
  },
  commentAuthorInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  commentUsername: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  commentTime: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 10,
  },
  commentBody: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    lineHeight: 20,
  },
  inputBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.surfaceCard,
    borderTopWidth: 1,
    borderTopColor: Palette.borderSubtle,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  superCommentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  superCommentLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
  },
  tipSelectChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  tipSelectChipActive: {
    backgroundColor: Palette.accentGold,
    borderColor: Palette.accentGold,
  },
  tipSelectText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
  },
  tipSelectTextActive: {
    color: '#000000',
    fontFamily: FontFamily.bodyBold,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  textInput: {
    flex: 1,
    backgroundColor: Palette.surfaceInput,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.primaryStart,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  modalSub: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.base,
    marginBottom: Spacing.lg,
  },
  tipOptionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tipOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  tipOptionBtnActive: {
    backgroundColor: Palette.accentGold,
    borderColor: Palette.accentGold,
  },
  tipOptionText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.base,
  },
  tipOptionTextActive: {
    color: '#000000',
  },
});
