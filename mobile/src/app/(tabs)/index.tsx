import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { useFeed } from '@/hooks/useFeed';
import {
  PostCard,
  PostCardSkeleton,
  StorySkeleton,
  Avatar,
  Modal,
  PrimaryButton,
  Toast,
  EmptyState,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Plus, Zap } from 'lucide-react-native';
import { formatAddress } from '@/utils/formatting';

export default function HomeScreen() {
  const { posts, creators, loading, refreshing, onRefresh, handleLike } = useFeed();
  const [tipModalPost, setTipModalPost] = useState<any | null>(null);
  const [selectedTipAmount, setSelectedTipAmount] = useState<number>(10);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const confirmTip = () => {
    if (tipModalPost) {
      setToastMessage(`Tipped ${selectedTipAmount} Sparks to creator! ⚡️`);
      setTipModalPost(null);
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Palette.primaryStart}
            colors={[Palette.primaryStart]}
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            {/* Top Stories / Trending Creators Row */}
            <Text style={styles.sectionTitle}>Trending Creators</Text>
            {loading ? (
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
                    onPress={() => router.push({ pathname: '/profile', params: { address: creator.address } })}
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
                      {creator.username.startsWith('@') ? creator.username : `@${creator.username}`}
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
              displayName: formatAddress(item.author),
              caption: item.caption,
              imageUrl: item.imageUrl,
              timestamp: item.timestamp,
              likesCount: item.likesCount,
              commentsCount: item.commentsCount,
              hasLiked: item.hasLiked,
            }}
            onPress={() => router.push(`/post/${item.id}`)}
            onLike={() => handleLike(item.id)}
            onComment={() => router.push(`/post/${item.id}`)}
            onTip={() => setTipModalPost(item)}
            onShare={() => setToastMessage('Post link copied to clipboard')}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </View>
          ) : (
            <EmptyState
              title="Your Feed is Quiet"
              description="Follow creators on Polygon Amoy or share your first Web3 post to get started!"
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
          Send Sparks to support this content creator. Gasless transaction powered by Pimlico on Polygon Amoy.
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
          title={`Confirm Tip (${selectedTipAmount} Sparks)`}
          onPress={confirmTip}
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
    marginBottom: Spacing.xl,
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
});
