import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import {
  PrimaryButton,
  SecondaryButton,
  IconButton,
  AppCard,
  Avatar,
  PostCard,
  Modal,
  BottomSheet,
  InputField,
  SearchBar,
  LoadingIndicator,
  PostCardSkeleton,
  EmptyState,
  ErrorState,
  Divider,
  Badge,
  Toast,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { Sparkles, Heart, Bell, Send } from 'lucide-react-native';

export default function DesignSystemScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [inputValue, setInputValue] = useState('');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.sectionHeader}>Typography & Headings</Text>
      <Text style={styles.headingDisplay}>Display Sora Bold</Text>
      <Text style={styles.bodyText}>Body Inter Regular - Clean and readable Web3 mobile typography.</Text>
      <Text style={styles.monoText}>0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b</Text>

      <Divider label="Buttons" />
      <View style={styles.row}>
        <PrimaryButton
          title="Gradient Button"
          onPress={() => setToastVisible(true)}
          icon={<Sparkles size={16} color="#ffffff" />}
          style={styles.flexItem}
        />
        <SecondaryButton
          title="Secondary"
          onPress={() => {}}
          style={styles.flexItem}
        />
      </View>
      <View style={[styles.row, { marginTop: Spacing.md }]}>
        <IconButton
          icon={<Heart size={20} color={Palette.error} />}
          onPress={() => {}}
          variant="glass"
        />
        <IconButton
          icon={<Bell size={20} color={Palette.accentGold} />}
          onPress={() => {}}
          variant="solid"
        />
        <IconButton
          icon={<Send size={20} color={Palette.primaryStart} />}
          onPress={() => {}}
          variant="ghost"
        />
      </View>

      <Divider label="Badges" />
      <View style={styles.badgeRow}>
        <Badge label="Polygon Amoy" variant="primary" />
        <Badge label="50 Sparks" variant="gold" icon={<Sparkles size={12} color={Palette.accentGold} />} />
        <Badge label="Verified" variant="success" />
        <Badge label="Reported" variant="error" />
      </View>

      <Divider label="Avatars" />
      <View style={styles.avatarRow}>
        <Avatar name="Atharva" size="sm" />
        <Avatar name="Socio3" size="md" />
        <Avatar name="Creator" size="lg" />
        <Avatar name="Radhika" size="xl" />
      </View>

      <Divider label="Inputs & Search" />
      <SearchBar
        value={searchValue}
        onChangeText={setSearchValue}
        placeholder="Live search preview..."
      />
      <View style={{ height: Spacing.md }} />
      <InputField
        label="Username"
        placeholder="Enter your Web3 username"
        value={inputValue}
        onChangeText={setInputValue}
        hint="Available on Polygon Amoy profile contract"
      />

      <Divider label="Modals & Overlays" />
      <View style={styles.row}>
        <SecondaryButton
          title="Open Modal"
          onPress={() => setModalVisible(true)}
          style={styles.flexItem}
        />
        <SecondaryButton
          title="Open Bottom Sheet"
          onPress={() => setSheetVisible(true)}
          style={styles.flexItem}
        />
      </View>

      <Divider label="Post Card Component" />
      <PostCard
        post={{
          id: '101',
          author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
          displayName: 'atharva.socio3',
          caption: 'Live test of Socio3 design system on React Native! Matching the exact website aesthetic.',
          timestamp: Date.now() - 3600000,
          likesCount: 24,
          commentsCount: 6,
          tipsAmount: 15,
          hasLiked: true,
        }}
        onLike={() => {}}
        onComment={() => {}}
        onTip={() => {}}
      />

      <Divider label="Skeleton Loader" />
      <PostCardSkeleton />

      <Divider label="States" />
      <EmptyState
        title="No Posts Discovered"
        description="Follow creators on Polygon Amoy to see fresh decentralized content."
        actionTitle="Explore Trending"
        onAction={() => {}}
      />
      <View style={{ height: Spacing.lg }} />
      <ErrorState
        title="Network Connection Failed"
        message="Could not connect to Polygon Amoy RPC. Please check your network connection."
        onRetry={() => {}}
      />

      {/* Interactive Modal Component */}
      <Modal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="Tip Creator with Sparks"
      >
        <Text style={styles.modalText}>
          You are sending 10 Sparks to @atharva. Transactions are sponsored via Pimlico ERC-4337 smart accounts.
        </Text>
        <PrimaryButton
          title="Confirm Tip (10 Sparks)"
          onPress={() => setModalVisible(false)}
          style={{ marginTop: Spacing.lg }}
        />
      </Modal>

      {/* Interactive BottomSheet Component */}
      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Post Options"
      >
        <Text style={styles.modalText}>
          Manage post visibility, report inappropriate content, or share on-chain permalink.
        </Text>
        <SecondaryButton
          title="Share Post"
          onPress={() => setSheetVisible(false)}
          style={{ marginTop: Spacing.md }}
        />
      </BottomSheet>

      {/* Interactive Toast Notification */}
      <Toast
        visible={toastVisible}
        message="Action triggered successfully!"
        type="success"
        onDismiss={() => setToastVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  sectionHeader: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.xl,
    marginBottom: Spacing.sm,
  },
  headingDisplay: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes['2xl'],
    marginBottom: 4,
  },
  bodyText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.base,
    marginBottom: Spacing.xs,
  },
  monoText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  flexItem: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  modalText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.base,
  },
});

