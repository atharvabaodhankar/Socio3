import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { ScreenContainer, Card, Button } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { Wallet, ShieldCheck, UserCheck } from 'lucide-react-native';

export default function ProfileScreen() {
  return (
    <ScreenContainer noPadding>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>S3</Text>
          </View>
          <Text style={styles.displayName}>Socio3 User</Text>
          <Text style={styles.address}>0x7593...aA6b</Text>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <ShieldCheck size={12} color={Palette.accentGold} />
              <Text style={styles.badgeText}>ERC-4337 Smart Account</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
        </View>

        <Card style={styles.sparksBanner}>
          <View style={styles.sparksInfo}>
            <Text style={styles.sparksLabel}>Sparks Balance</Text>
            <Text style={styles.sparksValue}>50 ⚡️</Text>
          </View>
          <Button
            title="Open Wallet"
            onPress={() => router.push('/wallet')}
            variant="outline"
          />
        </Card>

        <Button
          title="Sign In with Google"
          onPress={() => {}}
          variant="primary"
          style={styles.authButton}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Palette.primaryStart,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  avatarLargeText: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
  },
  displayName: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
  },
  address: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  badgeRow: {
    marginTop: Spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.25)',
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  badgeText: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.borderSubtle,
    marginBottom: Spacing.xl,
  },
  statBox: {
    alignItems: 'center',
  },
  statValue: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  statLabel: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  sparksBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  sparksInfo: {
    flex: 1,
  },
  sparksLabel: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
  },
  sparksValue: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    marginTop: 2,
  },
  authButton: {
    marginTop: Spacing.sm,
  },
});

