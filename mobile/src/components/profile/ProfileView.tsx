// mobile/src/components/profile/ProfileView.tsx
// Socio3 profile (view, create, edit, follow, tip). Used by the Profile tab (your own
// profile) and by /user/[address] (any creator), so opening a creator never changes
// what the Profile tab shows.

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/context/AuthContext';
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
  AuthPrompt,
  TipSheet,
} from '@/components/ui';
import { useSparksBalance } from '@/hooks/useSparksBalance';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatSparks } from '@/utils/formatting';
import {
  Zap,
  ShieldCheck,
  Edit3,
  Heart,
  Grid,
  Wallet,
  Camera,
  Check,
  X,
  UserPlus,
  UserCheck,
  LogOut,
} from 'lucide-react-native';

// 3-column grid, like the web profile
const GRID_COLUMNS = 3;
const GRID_GAP = 3;

export interface ProfileViewProps {
  /** Creator to show. Leave empty for the signed-in user's own profile. */
  address?: string;
  /** Extra bottom padding for screens that are not above the tab bar. */
  padBottomInset?: boolean;
}

export function ProfileView({ address, padBottomInset = false }: ProfileViewProps) {
  const { isAuthenticated, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const gridSize = Math.floor(
    (screenWidth - Spacing.xl * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS
  );
  const [isTipOpen, setIsTipOpen] = useState(false);
  const {
    profile,
    posts,
    loading,
    saving,
    isFollowing,
    followLoading,
    isOwnProfile,
    hasProfile,
    handleToggleFollow,
    handleSaveProfile,
    validateUsername,
  } = useProfile(address);

  // Sparks this creator has earned (same number the web profile shows)
  const { balance: profileSparks } = useSparksBalance(profile?.address);

  // Edit/Create Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [selectedAvatarUri, setSelectedAvatarUri] = useState<string | null>(null);

  // Real-time Username Availability State
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const debounceTimerRef = useRef<any>(null);

  // Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const openEditModal = () => {
    if (profile) {
      setEditUsername(profile.username.replace(/^@/, ''));
      setEditDisplayName(profile.displayName || '');
      setEditBio(profile.bio || '');
      setSelectedAvatarUri(null);
      setUsernameStatus('idle');
      setIsEditModalOpen(true);
    }
  };

  // Real-time debounced username validation
  const handleUsernameChange = (val: string) => {
    const clean = val.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    setEditUsername(clean);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (!clean || clean.length < 3 || clean.length > 20) {
      setUsernameStatus(clean.length > 0 ? 'invalid' : 'idle');
      return;
    }

    setUsernameStatus('checking');
    debounceTimerRef.current = setTimeout(async () => {
      const isAvail = await validateUsername(clean);
      setUsernameStatus(isAvail ? 'available' : 'taken');
    }, 450);
  };

  // Pick avatar from device library
  const handlePickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedAvatarUri(result.assets[0].uri);
      }
    } catch (err) {
      console.warn('Avatar pick error:', err);
    }
  };

  // Save profile gaslessly
  const saveProfileEdits = async () => {
    if (!editUsername || editUsername.length < 3 || editUsername.length > 20) {
      setToastMessage('Username must be 3-20 alphanumeric characters');
      setToastType('error');
      return;
    }

    if (usernameStatus === 'taken') {
      setToastMessage('Username is already taken. Please choose another.');
      setToastType('error');
      return;
    }

    const res = await handleSaveProfile({
      username: editUsername,
      displayName: editDisplayName.trim() || editUsername,
      bio: editBio.trim(),
      avatarUri: selectedAvatarUri || undefined,
    });

    if (res.success) {
      setIsEditModalOpen(false);
      setToastMessage(
        hasProfile
          ? 'Profile updated successfully on Polygon Amoy! ⚡️'
          : 'Welcome to Socio3! Web3 profile created gaslessly! ⚡️'
      );
      setToastType('success');
    } else {
      setToastMessage(res.error || 'Failed to publish profile transaction');
      setToastType('error');
    }
  };

  // If user is visiting their own profile tab without being logged in
  if (!address && !isAuthenticated) {
    return (
      <View style={styles.screen}>
        <AuthPrompt
          title="Sign In to Socio3"
          subtitle="Connect your Google account to create your on-chain decentralized profile, earn Sparks, and post gaslessly on Polygon Amoy."
        />
      </View>
    );
  }

  if (loading && !profile) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={Palette.tabActive} />
        <Text style={styles.loadingText}>Syncing Profile from Polygon Amoy...</Text>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState
          title="Creator Not Found"
          description="Could not resolve on-chain account for this address."
          actionTitle="Back to Feed"
          onAction={() => router.push('/')}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          padBottomInset && { paddingBottom: Spacing['4xl'] + insets.bottom },
        ]}
      >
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
          <Text style={styles.handle}>
            {profile.username.startsWith('@') ? profile.username : `@${profile.username}`}
          </Text>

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
              <PrimaryButton
                title={hasProfile ? 'Edit Profile' : 'Create Profile'}
                icon={<Edit3 size={16} color="#000000" />}
                onPress={openEditModal}
                style={styles.flexBtn}
              />
              <SecondaryButton
                title="Wallet"
                icon={<Wallet size={16} color={Palette.accentGold} />}
                onPress={() => router.push('/wallet')}
                style={styles.flexBtn}
              />
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={logout}
                activeOpacity={0.7}
                accessibilityLabel="Sign out"
              >
                <LogOut size={16} color={Palette.textMuted} />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <PrimaryButton
                title={isFollowing ? 'Following' : 'Follow'}
                loading={followLoading}
                disabled={followLoading}
                icon={
                  isFollowing ? (
                    <UserCheck size={16} color="#000000" />
                  ) : (
                    <UserPlus size={16} color="#000000" />
                  )
                }
                onPress={handleToggleFollow}
                style={styles.flexBtn}
              />
              <SecondaryButton
                title="Tip Sparks"
                icon={<Zap size={16} color={Palette.accentGold} />}
                onPress={() => setIsTipOpen(true)}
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
                {formatSparks(profileSparks?.totalEarned || 0)} Sparks earned from tips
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
                style={[styles.gridCell, { width: gridSize, height: gridSize }]}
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
              description="Posts shared by this creator on Polygon Amoy will appear here."
            />
          </View>
        )}
      </ScrollView>

      {/* Tip this creator: recipient is filled in, no address to type */}
      <TipSheet
        visible={isTipOpen}
        onClose={() => setIsTipOpen(false)}
        recipient={{
          address: profile.address,
          name: profile.username,
          avatarUrl: profile.avatarUrl,
        }}
      />

      {/* Edit / Create Profile Modal */}
      <Modal
        visible={isEditModalOpen}
        onClose={() => !saving && setIsEditModalOpen(false)}
        title={hasProfile ? 'Edit Profile' : 'Create Web3 Profile'}
      >
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
          {/* Avatar Upload Preview */}
          <View style={styles.avatarUploadContainer}>
            <View style={styles.avatarUploadWrapper}>
              <Avatar
                name={editDisplayName || editUsername || 'User'}
                imageUrl={selectedAvatarUri || profile.avatarUrl}
                size="xl"
              />
              <TouchableOpacity
                style={styles.cameraBadge}
                onPress={handlePickAvatar}
                disabled={saving}
                accessibilityLabel="Upload avatar photo"
              >
                <Camera size={14} color="#000000" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={handlePickAvatar} disabled={saving}>
              <Text style={styles.changePhotoText}>Change Profile Photo</Text>
            </TouchableOpacity>
          </View>

          {/* Username Input with Validation Feedback */}
          <View style={styles.inputGroup}>
            <InputField
              label="Username"
              value={editUsername}
              onChangeText={handleUsernameChange}
              placeholder="e.g. satoshi_amoy"
              autoCapitalize="none"
              editable={!saving}
            />
            <View style={styles.validationRow}>
              {usernameStatus === 'checking' && (
                <View style={styles.validationStatusRow}>
                  <ActivityIndicator size="small" color={Palette.tabActive} />
                  <Text style={styles.validationCheckingText}>Checking on-chain availability...</Text>
                </View>
              )}
              {usernameStatus === 'available' && (
                <View style={styles.validationStatusRow}>
                  <Check size={14} color={Palette.success} strokeWidth={2.5} />
                  <Text style={styles.validationAvailableText}>Available on Polygon Amoy</Text>
                </View>
              )}
              {usernameStatus === 'taken' && (
                <View style={styles.validationStatusRow}>
                  <X size={14} color={Palette.error} strokeWidth={2.5} />
                  <Text style={styles.validationTakenText}>Username is already registered</Text>
                </View>
              )}
              {usernameStatus === 'invalid' && (
                <Text style={styles.validationTakenText}>Must be 3-20 letters, numbers, or underscores</Text>
              )}
            </View>
          </View>

          <InputField
            label="Display Name"
            value={editDisplayName}
            onChangeText={setEditDisplayName}
            placeholder="e.g. Satoshi Nakamoto"
            editable={!saving}
          />

          <InputField
            label="Bio"
            value={editBio}
            onChangeText={setEditBio}
            placeholder="Tell the Socio3 community about yourself..."
            multiline
            numberOfLines={3}
            editable={!saving}
          />

          <PrimaryButton
            title={
              saving
                ? 'Submitting to Amoy...'
                : hasProfile
                ? 'Save Profile Changes'
                : 'Create Profile (Gasless)'
            }
            onPress={saveProfileEdits}
            loading={saving}
            disabled={saving || usernameStatus === 'taken' || usernameStatus === 'checking'}
            style={{ marginTop: Spacing.lg, marginBottom: Spacing.sm }}
          />
        </ScrollView>
      </Modal>

      {/* Action Toast */}
      <Toast
        visible={Boolean(toastMessage)}
        message={toastMessage || ''}
        type={toastType}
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
    padding: Spacing.xl,
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    marginTop: Spacing.md,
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
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.xl,
  },
  handle: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    marginTop: 2,
  },
  addressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  addressText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  smartAccountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 179, 0, 0.12)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 179, 0, 0.3)',
  },
  smartAccountText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodySemiBold,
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
    marginHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.surfaceElevated,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
    marginBottom: Spacing.lg,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyBold,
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
    marginBottom: Spacing.lg,
  },
  flexBtn: {
    flex: 1,
  },
  sparksBanner: {
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  sparksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
  },
  sparksTextGroup: {
    flex: 1,
  },
  sparksHeading: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyBold,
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
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    paddingHorizontal: Spacing.xl,
  },
  gridCell: {
    borderRadius: Radii.sm,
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
  gridCellPlaceholder: {
    flex: 1,
    padding: Spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridCellText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
  },
  cellLikesOverlay: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: Radii.sm,
  },
  cellLikesCount: {
    color: '#ffffff',
    fontFamily: FontFamily.bodyMedium,
    fontSize: 9,
  },
  avatarUploadContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatarUploadWrapper: {
    position: 'relative',
    marginBottom: Spacing.xs,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Palette.tabActive,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.background,
  },
  changePhotoText: {
    color: Palette.tabActive,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  inputGroup: {
    marginBottom: Spacing.xs,
  },
  validationRow: {
    marginTop: -Spacing.xs,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  validationStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  validationCheckingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  validationAvailableText: {
    color: Palette.success,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  validationTakenText: {
    color: Palette.error,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  logoutBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceCard,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
