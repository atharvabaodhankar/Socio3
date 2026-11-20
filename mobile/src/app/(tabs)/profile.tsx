import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { useProfile } from '@/hooks/useProfile';
import {
  AppCard,
  Avatar,
  PrimaryButton,
  SecondaryButton,
  Modal,
  InputField,
  Toast,
  EmptyState,
  SmartAccountStatus,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress } from '@/utils/formatting';
import { Zap, ShieldCheck, Edit3, Heart, Grid, Wallet } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.sm * 2) / 3;

export default function ProfileScreen() {
  const { address } = useLocalSearchParams<{ address?: string }>();
  const {
    profile,
    posts,
    loading,
    isFollowing,
    isOwnProfile,
    handleToggleFollow,
    handleUpdateProfile,
  } = useProfile(address);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openEditModal = () => {
    if (profile) {
      setEditUsername(profile.username);
      setEditBio(profile.bio || '');
      setIsEditModalOpen(true);
    }
  };

  const saveProfileEdits = async () => {
    await handleUpdateProfile({
      username: editUsername.trim(),
      bio: editBio.trim(),
    });
    setIsEditModalOpen(false);
    setToastMessage('Profile updated successfully!');
  };

  if (!profile) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Cover / Header Section */}
        <View style={styles.coverArea}>
          <View style={styles.coverGradient} />
          <View style={styles.avatarWrapper}>
            <Avatar
              name={profile.displayName || profile.username}
              imageUrl={profile.avatarUrl}
              size="xl"
            />
          </View>
        </View>

        {/* User Identity Info */}
        <View style={styles.identityContainer}>
          <Text style={styles.displayName}>{profile.displayName || profile.username}</Text>
          <Text style={styles.handle}>@{profile.username}</Text>

          <View style={styles.addressPill}>
            <Text style={styles.addressText}>{formatAddress(profile.address)}</Text>
            <View style={styles.smartAccountBadge}>
              <ShieldCheck size={12} color={Palette.accentGold} />
              <Text style={styles.smartAccountText}>ERC-4337</Text>
            </View>
          </View>

          {profile.bio ? <Text style={styles.bioText}>{profile.bio}</Text> : null}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{posts.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{profile.followersCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{profile.followingCount}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
        </View>

        {/* Primary Profile Actions */}
        <View style={styles.actionRow}>
          {isOwnProfile ? (
            <>
              <SecondaryButton
                title="Edit Profile"
                icon={<Edit3 size={16} color={Palette.textPrimary} />}
                onPress={openEditModal}
                style={styles.flexBtn}
              />
              <SecondaryButton
                title="Wallet"
                icon={<Wallet size={16} color={Palette.accentGold} />}
                onPress={() => router.push('/wallet')}
                style={styles.flexBtn}
              />
            </>
          ) : (
            <>
              <PrimaryButton
                title={isFollowing ? 'Following' : 'Follow'}
                onPress={handleToggleFollow}
                style={styles.flexBtn}
              />
              <SecondaryButton
                title="Tip Sparks"
                icon={<Zap size={16} color={Palette.accentGold} />}
                onPress={() => router.push('/wallet')}
                style={styles.flexBtn}
              />
            </>
          )}
        </View>

        {/* Web3 Smart Account Card */}
        {isOwnProfile && <SmartAccountStatus />}

        {/* Sparks Ledger Banner */}
        <AppCard style={styles.sparksBanner} variant="accent">
          <View style={styles.sparksRow}>
            <Zap size={24} color={Palette.accentGold} fill={Palette.accentGold} />
            <View style={styles.sparksTextGroup}>
              <Text style={styles.sparksHeading}>Sparks Creator Economy</Text>
              <Text style={styles.sparksSub}>
                {profile.totalTipsReceived || 0} Sparks earned from peer-to-peer microtips
              </Text>
            </View>
          </View>
        </AppCard>

        {/* Posts Tab Grid */}
        <View style={styles.postsHeader}>
          <Grid size={16} color={Palette.textPrimary} />
          <Text style={styles.postsTitle}>Posts ({posts.length})</Text>
        </View>

        {posts.length > 0 ? (
          <View style={styles.postsGrid}>
            {posts.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={styles.gridCell}
                activeOpacity={0.8}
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
                  <View style={styles.gridCellPlaceholder}>
                    <Text style={styles.gridCellText} numberOfLines={3}>
                      {post.caption}
                    </Text>
                  </View>
                )}
                <View style={styles.cellLikesOverlay}>
                  <Heart size={10} color="#ffffff" fill="#ffffff" />
                  <Text style={styles.cellLikesCount}>{post.likesCount || 0}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={{ paddingHorizontal: Spacing.xl }}>
            <EmptyState
              title="No Posts Yet"
              description="Posts shared by this creator will appear in this decentralized gallery."
            />
          </View>
        )}
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Profile"
      >
        <InputField
          label="Username"
          value={editUsername}
          onChangeText={setEditUsername}
          placeholder="your_username"
        />
        <InputField
          label="Bio"
          value={editBio}
          onChangeText={setEditBio}
          placeholder="Write a brief bio..."
          multiline
          numberOfLines={3}
        />
        <PrimaryButton
          title="Save Changes"
          onPress={saveProfileEdits}
          style={{ marginTop: Spacing.md }}
        />
      </Modal>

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
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
  container: {
    paddingBottom: Spacing['4xl'],
  },
  coverArea: {
    height: 120,
    position: 'relative',
    marginBottom: 44,
  },
  coverGradient: {
    width: '100%',
    height: 120,
    backgroundColor: Palette.surfaceElevated,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  avatarWrapper: {
    position: 'absolute',
    bottom: -40,
    left: Spacing.xl,
    padding: 4,
    borderRadius: 44,
    backgroundColor: Palette.background,
  },
  identityContainer: {
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  displayName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.xl,
  },
  handle: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
    marginTop: 2,
  },
  addressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  addressText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
  },
  smartAccountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  smartAccountText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
  },
  bioText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.base,
    marginTop: Spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.borderSubtle,
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.lg,
  },
  statLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: Palette.borderSubtle,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  flexBtn: {
    flex: 1,
  },
  sparksBanner: {
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.xl,
    padding: Spacing.md,
  },
  sparksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  sparksTextGroup: {
    flex: 1,
  },
  sparksHeading: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  sparksSub: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  postsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  postsTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  gridCell: {
    width: GRID_SIZE,
    height: GRID_SIZE,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceElevated,
    overflow: 'hidden',
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridCellPlaceholder: {
    flex: 1,
    padding: Spacing.xs + 2,
    justifyContent: 'center',
  },
  gridCellText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 10,
    lineHeight: 14,
  },
  cellLikesOverlay: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  cellLikesCount: {
    color: '#ffffff',
    fontFamily: FontFamily.bodyMedium,
    fontSize: 9,
  },
});
