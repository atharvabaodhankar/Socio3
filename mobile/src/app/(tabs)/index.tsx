import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { ScreenContainer, Card, Button } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { Sparkles, MessageCircle, Heart } from 'lucide-react-native';

const DEMO_POSTS = [
  {
    id: '1',
    author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
    username: 'atharva',
    caption: 'Welcome to Socio3 Mobile on Polygon Amoy! Gasless social media powered by ERC-4337.',
    timestamp: Date.now() - 3600000,
    likes: 12,
    comments: 4,
  },
  {
    id: '2',
    author: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
    username: 'crypto_creator',
    caption: 'Tip your favorite creators directly with Sparks! ⚡️ Microtipping made frictionless.',
    timestamp: Date.now() - 7200000,
    likes: 28,
    comments: 9,
  },
];

export default function HomeScreen() {
  return (
    <ScreenContainer noPadding>
      <FlatList
        data={DEMO_POSTS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.badge}>
              <Sparkles size={14} color={Palette.accentGold} />
              <Text style={styles.badgeText}>Polygon Amoy Testnet</Text>
            </View>
            <Text style={styles.heroText}>Decentralized Social Feed</Text>
            <Text style={styles.subText}>
              Gasless transactions, embedded wallets, and creator tipping.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push(`/post/${item.id}`)}
          >
            <Card style={styles.postCard}>
              <View style={styles.postHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.username[0].toUpperCase()}</Text>
                </View>
                <View>
                  <Text style={styles.username}>@{item.username}</Text>
                  <Text style={styles.authorAddress}>
                    {item.author.slice(0, 6)}...{item.author.slice(-4)}
                  </Text>
                </View>
              </View>
              <Text style={styles.caption}>{item.caption}</Text>
              <View style={styles.actionsRow}>
                <View style={styles.actionItem}>
                  <Heart size={16} color={Palette.textSecondary} />
                  <Text style={styles.actionText}>{item.likes}</Text>
                </View>
                <View style={styles.actionItem}>
                  <MessageCircle size={16} color={Palette.textSecondary} />
                  <Text style={styles.actionText}>{item.comments}</Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        )}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  header: {
    marginBottom: Spacing.xl,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.25)',
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: 9999,
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  badgeText: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  heroText: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    letterSpacing: -0.5,
  },
  subText: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.sm,
    marginTop: 4,
  },
  postCard: {
    marginBottom: Spacing.md,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.primaryStart,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    color: Palette.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  username: {
    color: Palette.textPrimary,
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.base,
  },
  authorAddress: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
  },
  caption: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.base,
    lineHeight: Typography.lineHeights.base,
    marginBottom: Spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xl,
    paddingTop: Spacing.sm,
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
  },
});

