import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { ScreenContainer, Card } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { TrendingUp, Flame } from 'lucide-react-native';

const TRENDING_TOPICS = ['#web3', '#crypto', '#polygon', '#amoy', '#socio3', '#erc4337', '#sparks'];

export default function ExploreScreen() {
  return (
    <ScreenContainer noPadding>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <TrendingUp size={18} color={Palette.primaryStart} />
            <Text style={styles.sectionTitle}>Trending Topics</Text>
          </View>
          <View style={styles.tagsContainer}>
            {TRENDING_TOPICS.map((tag) => (
              <View key={tag} style={styles.tagBadge}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Flame size={18} color={Palette.accentGold} />
            <Text style={styles.sectionTitle}>Trending Posts</Text>
          </View>
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Explore Trending Content</Text>
            <Text style={styles.emptySubtitle}>
              Curated posts ranked by the Socio3 backend indexing algorithm will load here.
            </Text>
          </Card>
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
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Palette.textPrimary,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tagBadge: {
    backgroundColor: Palette.surfaceElevated,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  tagText: {
    color: Palette.primaryStart,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
  emptyCard: {
    paddingVertical: Spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginBottom: 4,
  },
  emptySubtitle: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
});

