// mobile/src/app/(tabs)/search.tsx
// Real On-Chain & Platform Search Screen for Socio3 Mobile

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSearch } from '@/hooks/useSearch';
import {
  SearchBar,
  Avatar,
  AppCard,
  SecondaryButton,
  PostCard,
  EmptyState,
  ErrorState,
  Badge,
  Toast,
  TipSheet,
  TipRecipient,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress } from '@/utils/formatting';
import { User, Image as ImageIcon, Sparkles } from 'lucide-react-native';

export default function SearchScreen() {
  const {
    query,
    setQuery,
    activeTab,
    setActiveTab,
    userResults,
    postResults,
    loading,
    error,
    searchSuggestions,
    clearSearch,
    retrySearch,
  } = useSearch();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [tipTarget, setTipTarget] = useState<{ recipient: TipRecipient; postId: string } | null>(
    null
  );

  return (
    <View style={styles.screen}>
      <View style={styles.searchBarWrapper}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          onClear={clearSearch}
          placeholder="Search creators, hashtags, or posts..."
        />

        {/* Tab switch */}
        <View style={styles.tabSwitch}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === 'users' && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab('users')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'users' }}
            accessibilityLabel="Search Creators tab"
          >
            <User
              size={14}
              color={activeTab === 'users' ? '#000000' : Palette.textSecondary}
            />
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'users' && styles.tabButtonTextActive,
              ]}
            >
              Creators
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === 'posts' && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab('posts')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'posts' }}
            accessibilityLabel="Search Posts tab"
          >
            <ImageIcon
              size={14}
              color={activeTab === 'posts' ? '#000000' : Palette.textSecondary}
            />
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'posts' && styles.tabButtonTextActive,
              ]}
            >
              Posts
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Loading state */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={Palette.primaryStart} />
            <Text style={styles.loadingText}>Searching Socio3 on Polygon Amoy...</Text>
          </View>
        ) : error ? (
          <ErrorState
            title="Search Error"
            message={error}
            onRetry={retrySearch}
          />
        ) : !query.trim() ? (
          /* Search Suggestions & Trending Tags */
          <View style={styles.suggestionsContainer}>
            <View style={styles.suggestionsHeader}>
              <Sparkles size={16} color={Palette.accentGold} />
              <Text style={styles.sectionTitle}>Popular Topics & Creators</Text>
            </View>
            <View style={styles.tagsWrap}>
              {searchSuggestions.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  onPress={() => setQuery(tag)}
                  activeOpacity={0.7}
                  accessibilityLabel={`Search tag ${tag}`}
                >
                  <Badge label={tag} variant="subtle" style={styles.tagBadge} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : activeTab === 'users' ? (
          /* User Results */
          userResults.length > 0 ? (
            userResults.map((user) => (
              <AppCard
                key={user.address}
                style={styles.userCard}
                onPress={() =>
                  router.push(`/user/${user.address}`)
                }
              >
                <Avatar
                  name={user.displayName || user.username}
                  imageUrl={user.avatarUrl}
                  size="md"
                />
                <View style={styles.userInfo}>
                  <Text style={styles.displayName}>
                    {user.displayName || user.username}
                  </Text>
                  <Text style={styles.handle}>
                    {user.username
                      ? user.username.startsWith('@')
                        ? user.username
                        : `@${user.username}`
                      : formatAddress(user.address)}
                  </Text>
                  <Text style={styles.address}>{formatAddress(user.address)}</Text>
                  {user.followersCount !== undefined && user.followersCount > 0 ? (
                    <Text style={styles.followerCount}>
                      {user.followersCount} followers
                    </Text>
                  ) : null}
                </View>
                <SecondaryButton
                  title="View"
                  size="sm"
                  onPress={() =>
                    router.push(`/user/${user.address}`)
                  }
                />
              </AppCard>
            ))
          ) : (
            <EmptyState
              title="No Creators Found"
              description={`We couldn't find any creator matching "${query}".`}
            />
          )
        ) : (
          /* Post Results */
          postResults.length > 0 ? (
            postResults.map((post) => (
              <PostCard
                key={post.id}
                post={{
                  id: post.id,
                  author: post.author,
                  displayName: post.authorUsername || formatAddress(post.author),
                  caption: post.caption,
                  imageUrl: post.imageUrl,
                  timestamp: post.timestamp,
                  likesCount: post.likesCount || 0,
                  commentsCount: post.commentsCount || 0,
                  tipsAmount: post.tipsTotal,
                  hasLiked: post.hasLiked,
                }}
                onPress={() => router.push(`/post/${post.id}`)}
                onAuthorPress={() => router.push(`/user/${post.author}`)}
                onTip={() =>
                  setTipTarget({
                    recipient: {
                      address: post.author,
                      name: post.authorUsername || undefined,
                      avatarUrl: post.authorAvatarUrl,
                    },
                    postId: post.id,
                  })
                }
                onShare={() => setToastMessage('Post link copied to clipboard')}
              />
            ))
          ) : (
            <EmptyState
              title="No Posts Found"
              description={`No posts matched your search for "${query}".`}
            />
          )
        )}
      </ScrollView>

      <TipSheet
        visible={Boolean(tipTarget)}
        onClose={() => setTipTarget(null)}
        recipient={tipTarget?.recipient}
        postId={tipTarget?.postId}
      />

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
  searchBarWrapper: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
    backgroundColor: Palette.background,
  },
  tabSwitch: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  tabButtonText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.xs,
  },
  tabButtonTextActive: {
    color: '#000000',
  },
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: Spacing['2xl'],
    gap: Spacing.sm,
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
  suggestionsContainer: {
    paddingTop: Spacing.sm,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tagBadge: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  userInfo: {
    flex: 1,
    marginLeft: Spacing.md,
    marginRight: Spacing.sm,
  },
  displayName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  handle: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 1,
  },
  address: {
    color: Palette.textMuted,
    fontFamily: FontFamily.monoRegular,
    fontSize: 10,
    marginTop: 2,
  },
  followerCount: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
});
