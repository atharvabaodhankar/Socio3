import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { ScreenContainer, Card, Button } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { Heart, MessageCircle, Share2, Zap } from 'lucide-react-native';

export default function PostDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <ScreenContainer noPadding>
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.card}>
          <View style={styles.authorRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>A</Text>
            </View>
            <View>
              <Text style={styles.authorName}>@creator</Text>
              <Text style={styles.postId}>Post #{id || '0'}</Text>
            </View>
          </View>

          <Text style={styles.caption}>
            Post content, on-chain IPFS media, and decentralized interactions will appear here.
          </Text>

          <View style={styles.actionsBar}>
            <View style={styles.actionItem}>
              <Heart size={20} color={Palette.textSecondary} />
              <Text style={styles.actionText}>Like</Text>
            </View>
            <View style={styles.actionItem}>
              <MessageCircle size={20} color={Palette.textSecondary} />
              <Text style={styles.actionText}>Comment</Text>
            </View>
            <View style={styles.actionItem}>
              <Zap size={20} color={Palette.accentGold} />
              <Text style={styles.actionText}>Tip Sparks</Text>
            </View>
          </View>
        </Card>

        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>Comments (0)</Text>
          <Text style={styles.commentsEmpty}>Real-time comments will load from Firestore.</Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  card: {
    marginBottom: Spacing.xl,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.primaryStart,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  authorName: {
    color: Palette.textPrimary,
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.base,
  },
  postId: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
  },
  caption: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.base,
    lineHeight: Typography.lineHeights.base,
    marginBottom: Spacing.lg,
  },
  actionsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.borderSubtle,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  actionText: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
  commentsSection: {
    paddingHorizontal: Spacing.xs,
  },
  commentsTitle: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    marginBottom: Spacing.sm,
  },
  commentsEmpty: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.sm,
  },
});

