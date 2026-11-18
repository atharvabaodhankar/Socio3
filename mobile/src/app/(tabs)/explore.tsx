import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useExplore, ExploreTab } from '@/hooks/useExplore';
import { AppCard, Avatar, SecondaryButton, Toast, EmptyState } from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Flame, Zap, Clock, Heart } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.md) / 2;

export default function ExploreScreen() {
  const { activeTab, setActiveTab, posts, creators, loading, refreshing, onRefresh } = useExplore();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const TABS: { id: ExploreTab; label: string; icon: React.ReactNode }[] = [
    { id: 'trending', label: 'Trending', icon: <Flame size={14} color={activeTab === 'trending' ? '#000000' : Palette.textSecondary} /> },
    { id: 'tipped', label: 'Top Tipped', icon: <Zap size={14} color={activeTab === 'tipped' ? '#000000' : Palette.accentGold} /> },
    { id: 'recent', label: 'Recent', icon: <Clock size={14} color={activeTab === 'recent' ? '#000000' : Palette.textSecondary} /> },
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
          <Text style={styles.sectionTitle}>Popular Creators</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.creatorsScroll}
        >
          {creators.slice(0, 8).map((creator) => (
            <AppCard key={creator.address} style={styles.creatorCard} variant="elevated">
              <Avatar
                name={creator.displayName || creator.username}
                imageUrl={creator.avatarUrl}
                size="md"
              />
              <Text style={styles.creatorName} numberOfLines={1}>
                {creator.displayName}
              </Text>
              <Text style={styles.creatorHandle}>
                {creator.username.startsWith('@') ? creator.username : `@${creator.username}`}
              </Text>
              <SecondaryButton
                title="Follow"
                size="sm"
                onPress={() => setToastMessage(`Following ${creator.username}`)}
                style={styles.followBtn}
              />
            </AppCard>
          ))}
        </ScrollView>

        {/* Content Media Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Discover Posts</Text>
        </View>

        {posts.length > 0 ? (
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
                      {post.caption}
                    </Text>
                  </View>
                )}
                {/* Bottom stats overlay */}
                <View style={styles.gridOverlay}>
                  <View style={styles.gridStat}>
                    <Heart size={12} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.gridStatText}>{post.likesCount || 0}</Text>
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
    marginBottom: Spacing.md,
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
    width: 140,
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
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'flex-end',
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
});
