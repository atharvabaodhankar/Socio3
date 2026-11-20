// mobile/src/app/(tabs)/explore.tsx
// Real Explore Screen connecting to The Graph & Trending Engine

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useExplore, ExploreTab } from '@/hooks/useExplore';
import {
  AppCard,
  Avatar,
  SecondaryButton,
  Toast,
  EmptyState,
  ErrorState,
  Badge,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatSparks } from '@/utils/formatting';
import { Flame, Zap, Clock, Heart, Users } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.md) / 2;

export default function ExploreScreen() {
  const {
    activeTab,
    setActiveTab,
    posts,
    creators,
    loading,
    refreshing,
    error,
    onRefresh,
    retry,
  } = useExplore();

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const TABS: { id: ExploreTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'trending',
      label: 'Trending',
      icon: (
        <Flame
          size={14}
          color={activeTab === 'trending' ? '#000000' : Palette.textSecondary}
        />
      ),
    },
    {
      id: 'tipped',
      label: 'Top Tipped',
      icon: (
        <Zap
          size={14}
          color={activeTab === 'tipped' ? '#000000' : Palette.accentGold}
        />
      ),
    },
    {
      id: 'recent',
      label: 'Recent',
      icon: (
        <Clock
          size={14}
          color={activeTab === 'recent' ? '#000000' : Palette.textSecondary}
        />
      ),
    },
  ];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Palette.primaryStart}
            colors={[Palette.primaryStart]}
          />
        }
      >
        {/* Category Tabs */}
        <View style={styles.tabsContainer}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.8}
                style={[styles.tabChip, isActive && styles.tabChipActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${tab.label} posts tab`}
              >
                {tab.icon}
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Popular Creators to Follow */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Users size={16} color={Palette.accentGold} />
            <Text style={styles.sectionTitle}>Popular Creators</Text>
          </View>
          <Badge label="On-Chain" variant="subtle" />
        </View>

        {creators.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.creatorsScroll}
          >
            {creators.slice(0, 10).map((creator) => (
              <TouchableOpacity
                key={creator.address}
                activeOpacity={0.85}
                onPress={() =>
                  router.push({
                    pathname: '/profile',
                    params: { address: creator.address },
                  })
                }
              >
                <AppCard style={styles.creatorCard} variant="elevated">
                  <Avatar
                    name={creator.displayName || creator.username}
                    imageUrl={creator.avatarUrl}
                    size="md"
                  />
                  <Text style={styles.creatorName} numberOfLines={1}>
                    {creator.displayName || creator.username}
                  </Text>
                  <Text style={styles.creatorHandle} numberOfLines={1}>
                    {creator.username
                      ? creator.username.startsWith('@')
                        ? creator.username
                        : `@${creator.username}`
                      : formatAddress(creator.address)}
                  </Text>
                  <Text style={styles.creatorFollowers}>
                    {creator.followersCount || 0} followers
                  </Text>
                  <SecondaryButton
                    title="View Profile"
                    size="sm"
                    onPress={() =>
                      router.push({
                        pathname: '/profile',
                        params: { address: creator.address },
                      })
                    }
                    style={styles.followBtn}
                  />
                </AppCard>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {/* Content Media Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Discover Posts</Text>
          <Badge
            label={
              activeTab === 'trending'
                ? 'Most Liked'
                : activeTab === 'tipped'
                ? 'Highest Tips'
                : 'Latest'
            }
            variant="primary"
          />
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Palette.primaryStart} />
            <Text style={styles.loadingText}>Fetching real explore content...</Text>
          </View>
        ) : error && posts.length === 0 ? (
          <ErrorState
            title="Unable to Load Posts"
            message={error}
            onRetry={retry}
          />
        ) : posts.length > 0 ? (
          <View style={styles.gridContainer}>
            {posts.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={styles.gridItem}
                activeOpacity={0.85}
                onPress={() => router.push(`/post/${post.id}`)}
                accessibilityLabel={`View post ${post.id}`}
              >
                {post.imageUrl ? (
                  <Image
                    source={{ uri: post.imageUrl }}
                    style={styles.gridImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.gridTextPlaceholder}>
                    <Text style={styles.gridCaption} numberOfLines={4}>
                      {post.caption || 'Web3 post on Polygon Amoy'}
                    </Text>
                  </View>
                )}
                {/* Bottom stats overlay */}
                <View style={styles.gridOverlay}>
                  <View style={styles.gridStatsRow}>
                    <View style={styles.gridStat}>
                      <Heart size={12} color="#ffffff" fill="#ffffff" />
                      <Text style={styles.gridStatText}>{post.likesCount || 0}</Text>
                    </View>
                    {post.tipsTotal && post.tipsTotal > 0 ? (
                      <View style={styles.gridStat}>
                        <Zap size={12} color={Palette.accentGold} fill={Palette.accentGold} />
                        <Text style={[styles.gridStatText, { color: Palette.accentGold }]}>
                          {formatSparks(post.tipsTotal)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <EmptyState
            title="No Posts in this Category"
            description="Be the first to post under this category on Polygon Amoy!"
            actionTitle="Create Post"
            onAction={() => router.push('/upload')}
          />
        )}
      </ScrollView>

      <Toast
        visible={Boolean(toastMessage)}
        message={toastMessage || ''}
        type="info"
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
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  tabsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  tabChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.md - 2,
    backgroundColor: Palette.surfaceElevated,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  tabChipActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  tabLabel: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.xs,
  },
  tabLabelActive: {
    color: '#000000',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
    letterSpacing: -0.3,
  },
  creatorsScroll: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  creatorCard: {
    width: 144,
    alignItems: 'center',
    padding: Spacing.md,
  },
  creatorName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  creatorHandle: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginBottom: 4,
  },
  creatorFollowers: {
    color: Palette.accentGold,
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    marginBottom: Spacing.md,
  },
  followBtn: {
    width: '100%',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  gridItem: {
    width: GRID_ITEM_SIZE,
    height: GRID_ITEM_SIZE,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridTextPlaceholder: {
    flex: 1,
    padding: Spacing.md,
    justifyContent: 'center',
    backgroundColor: Palette.surfaceDark,
  },
  gridCaption: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    lineHeight: 18,
  },
  gridOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
  },
  gridStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridStatText: {
    color: '#ffffff',
    fontFamily: FontFamily.bodyMedium,
    fontSize: 10,
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing['3xl'],
    gap: Spacing.md,
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
});
