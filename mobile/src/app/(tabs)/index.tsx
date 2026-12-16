// mobile/src/app/(tabs)/index.tsx
// Socio3 Mobile Real Home Feed Screen (Ranked, Following, Trending & Recent)

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useFeed } from '@/hooks/useFeed';
import { useAuth } from '@/context/AuthContext';
import { sparksRepository } from '@/repositories/sparksRepository';
import { FeedMode } from '@/types/feed';
import {
  PostCard,
  PostCardSkeleton,
  StorySkeleton,
  Avatar,
  Modal,
  PrimaryButton,
  Toast,
  EmptyState,
  ErrorState,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Plus, Zap, Flame, Clock, Users, Sparkles } from 'lucide-react-native';
import { formatAddress } from '@/utils/formatting';

interface FeedTabItem {
  key: FeedMode;
  label: string;
  icon: any;
}

const FEED_TABS: FeedTabItem[] = [
  { key: 'for-you', label: 'For You', icon: Sparkles },
  { key: 'following', label: 'Following', icon: Users },
  { key: 'trending', label: 'Trending', icon: Flame },
  { key: 'recent', label: 'Recent', icon: Clock },
];

export default function HomeScreen() {
  const {
    posts,
    creators,
    feedMode,
    setFeedMode,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    error,
    onRefresh,
    loadMore,
    handleLike,
    retry,
  } = useFeed();

  const { user, account, getAccessToken, isAuthenticated, login } = useAuth();
  const [tipModalPost, setTipModalPost] = useState<any | null>(null);
  const [selectedTipAmount, setSelectedTipAmount] = useState<number>(10);
  const [tippingPost, setTippingPost] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const confirmTip = async () => {
    if (!tipModalPost) return;
    const currentAddress = account;
    if (!currentAddress) {
      setToastMessage('Please sign in to send Sparks');
      return;
    }

    if (
      tipModalPost.author &&
      tipModalPost.author.toLowerCase() === currentAddress.toLowerCase()
    ) {
      setToastMessage('Cannot tip your own post');
      return;
    }

    try {
      setTippingPost(true);
      const token = await getAccessToken();
      const res = await sparksRepository.tipCreator(
        {
          fromAddress: currentAddress,
          toAddress: tipModalPost.author,
          amount: selectedTipAmount,
          postId: tipModalPost.id,
          fromName: user?.username || undefined,
          toName: tipModalPost.authorName || undefined,
        },
        token
      );

      if (res.success) {
        setToastMessage(
          `Tipped ${selectedTipAmount} Sparks to ${tipModalPost.authorName || 'creator'}! ⚡️`
        );
        setTipModalPost(null);
      } else {
        setToastMessage(res.error || 'Failed to send Sparks tip');
      }
    } catch (err: any) {
      setToastMessage(err?.message || 'Failed to dispatch tip');
    } finally {
      setTippingPost(false);
    }
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Palette.tabActive}
            colors={[Palette.tabActive]}
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            {/* Guest Banner if not signed in */}
            {!isAuthenticated && (
              <TouchableOpacity
                style={styles.guestBanner}
                onPress={login}
                activeOpacity={0.85}
                accessibilityLabel="Sign in to Socio3"
              >
                <View style={styles.guestBannerLeft}>
                  <Sparkles size={18} color={Palette.accentGold} />
                  <View style={styles.guestBannerTexts}>
                    <Text style={styles.guestBannerTitle}>Join Socio3</Text>
                    <Text style={styles.guestBannerSub}>Sign in to post gaslessly & claim 10 Sparks</Text>
                  </View>
                </View>
                <View style={styles.guestBannerBtn}>
                  <Text style={styles.guestBannerBtnText}>Sign In</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Feed Mode Selector Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeTabsScroll}
            >
              {FEED_TABS.map((tab) => {
                const IconComponent = tab.icon;
                const isActive = feedMode === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.modeTabPill, isActive && styles.modeTabPillActive]}
                    onPress={() => setFeedMode(tab.key)}
                    activeOpacity={0.75}
                    accessibilityLabel={`Switch to ${tab.label} feed`}
                  >
                    <IconComponent
                      size={14}
                      color={isActive ? '#000000' : Palette.textMuted}
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                    <Text
                      style={[styles.modeTabLabel, isActive && styles.modeTabLabelActive]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Top Stories / Trending Creators Row */}
            <Text style={styles.sectionTitle}>Trending Creators</Text>
            {loading && creators.length === 0 ? (
              <StorySkeleton count={5} />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storiesScroll}
              >
                {/* Add Story / Create Post shortcut */}
                <TouchableOpacity
                  style={styles.storyItem}
                  onPress={() => router.push('/upload')}
                  activeOpacity={0.8}
                  accessibilityLabel="Create new post"
                >
                  <View style={styles.addStoryCircle}>
                    <Plus size={24} color="#000000" strokeWidth={2.5} />
                  </View>
                  <Text style={styles.storyUsername} numberOfLines={1}>
                    Your Story
                  </Text>
                </TouchableOpacity>

                {/* Creator circles */}
                {creators.map((creator) => (
                  <TouchableOpacity
                    key={creator.address}
                    style={styles.storyItem}
                    onPress={() =>
                      router.push({
                        pathname: '/profile',
                        params: { address: creator.address },
                      })
                    }
                    activeOpacity={0.8}
                    accessibilityLabel={`View ${creator.username}'s profile`}
                  >
                    <View style={styles.storyAvatarRing}>
                      <Avatar
                        name={creator.displayName || creator.username}
                        imageUrl={creator.avatarUrl}
                        size="lg"
                      />
                    </View>
                    <Text style={styles.storyUsername} numberOfLines={1}>
                      {creator.username.startsWith('@')
                        ? creator.username
                        : `@${creator.username}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            post={{
              id: item.id,
              author: item.author,
              displayName: item.authorUsername
                ? item.authorUsername.startsWith('@')
                  ? item.authorUsername
                  : `@${item.authorUsername}`
                : formatAddress(item.author),
              avatarUrl: item.authorAvatarUrl,
              caption: item.caption,
              imageUrl: item.imageUrl,
              timestamp: item.timestamp,
              likesCount: item.likesCount,
              commentsCount: item.commentsCount,
              tipsAmount: item.tipsTotal,
              hasLiked: item.hasLiked,
            }}
            onPress={() => router.push(`/post/${item.id}`)}
            onLike={() => handleLike(item.id)}
            onComment={() => router.push(`/post/${item.id}`)}
            onTip={() => setTipModalPost(item)}
            onShare={() => setToastMessage('Post link copied to clipboard')}
          />
        )}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={Palette.tabActive} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <View>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </View>
          ) : error ? (
            <ErrorState
              title="Unable to Load Feed"
              message={error}
              onRetry={retry}
              retryTitle="Retry Connection"
            />
          ) : feedMode === 'following' ? (
            <EmptyState
              title="No Followed Creators Yet"
              description="You aren't following anyone with active posts on Polygon Amoy. Check out Trending or explore recent posts!"
              actionTitle="View Trending"
              onAction={() => setFeedMode('trending')}
            />
          ) : (
            <EmptyState
              title="Your Feed is Quiet"
              description="No active posts found on Polygon Amoy testnet feed. Share your first Web3 post to get started!"
              actionTitle="Create Post"
              onAction={() => router.push('/upload')}
            />
          )
        }
      />

      {/* Tip Sparks Modal */}
      <Modal
        visible={Boolean(tipModalPost)}
        onClose={() => setTipModalPost(null)}
        title="Tip Creator with Sparks"
      >
        <Text style={styles.tipDesc}>
          Send Sparks to support this content creator. Gasless transaction powered by Pimlico on
          Polygon Amoy.
        </Text>
        <View style={styles.packsRow}>
          {[10, 25, 50, 100].map((amount) => (
            <TouchableOpacity
              key={amount}
              onPress={() => setSelectedTipAmount(amount)}
              style={[
                styles.packChip,
                selectedTipAmount === amount && styles.packChipActive,
              ]}
              accessibilityLabel={`Select ${amount} Sparks`}
            >
              <Zap
                size={14}
                color={selectedTipAmount === amount ? '#000000' : Palette.accentGold}
                fill={selectedTipAmount === amount ? '#000000' : Palette.accentGold}
              />
              <Text
                style={[
                  styles.packText,
                  selectedTipAmount === amount && styles.packTextActive,
                ]}
              >
                {amount}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <PrimaryButton
          title={
            tippingPost
              ? 'Sending Tip...'
              : `Confirm Tip (${selectedTipAmount} Sparks)`
          }
          onPress={confirmTip}
          loading={tippingPost}
          disabled={tippingPost}
          style={{ marginTop: Spacing.xl }}
        />
      </Modal>

      {/* Action Toast */}
      <Toast
        visible={Boolean(toastMessage)}
        message={toastMessage || ''}
        type="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  headerContainer: {
    marginBottom: Spacing.lg,
  },
  modeTabsScroll: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  modeTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  modeTabPillActive: {
    backgroundColor: Palette.tabActive,
    borderColor: Palette.tabActive,
  },
  modeTabLabel: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  modeTabLabelActive: {
    color: '#000000',
    fontFamily: FontFamily.bodyBold,
  },
  sectionTitle: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  storiesScroll: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  storyItem: {
    alignItems: 'center',
    width: 68,
  },
  addStoryCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  storyAvatarRing: {
    padding: 2,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: Palette.tabActive,
    marginBottom: Spacing.xs,
  },
  storyUsername: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipDesc: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.base,
    marginBottom: Spacing.lg,
  },
  packsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  packChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.md,
    paddingVertical: Spacing.md,
  },
  packChipActive: {
    backgroundColor: Palette.accentGold,
    borderColor: Palette.accentGold,
  },
  packText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.base,
  },
  packTextActive: {
    color: '#000000',
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  guestBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  guestBannerTexts: {
    flex: 1,
  },
  guestBannerTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.sm,
    color: Palette.accentGold,
  },
  guestBannerSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textSecondary,
  },
  guestBannerBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  guestBannerBtnText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.xs,
    color: '#000000',
  },
});
