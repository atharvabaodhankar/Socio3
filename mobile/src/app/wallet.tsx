import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { ScreenContainer, Card, Button } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { Zap, ShieldCheck, ArrowUpRight, Gift } from 'lucide-react-native';

export default function WalletScreen() {
  return (
    <ScreenContainer noPadding>
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.balanceLabel}>Total Sparks Balance</Text>
            <View style={styles.networkBadge}>
              <Text style={styles.networkText}>Polygon Amoy</Text>
            </View>
          </View>
          <View style={styles.balanceValueRow}>
            <Zap size={32} color={Palette.accentGold} />
            <Text style={styles.balanceValue}>50</Text>
            <Text style={styles.sparksSymbol}>SPARKS</Text>
          </View>
          <Text style={styles.balanceHint}>
            Used for microtipping content creators with zero gas fees.
          </Text>
        </Card>

        <Card style={styles.claimCard}>
          <View style={styles.claimHeader}>
            <Gift size={24} color={Palette.accentGold} />
            <View style={styles.claimTextContainer}>
              <Text style={styles.claimTitle}>Welcome Sparks</Text>
              <Text style={styles.claimSubtitle}>
                Claim 50 free Sparks once when creating your account!
              </Text>
            </View>
          </View>
          <Button
            title="Claim 50 Free Sparks"
            onPress={() => {}}
            variant="outline"
            style={styles.claimButton}
          />
        </Card>

        <View style={styles.historySection}>
          <Text style={styles.historyTitle}>Transaction History</Text>
          <Card style={styles.emptyHistory}>
            <Text style={styles.emptyHistoryText}>No transactions yet</Text>
            <Text style={styles.emptyHistorySub}>
              Tips and reward claims will appear in this ledger.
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
  balanceCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Palette.surfaceCard,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  balanceLabel: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
  networkBadge: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  networkText: {
    color: Palette.tabActive,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  balanceValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  balanceValue: {
    color: Palette.textPrimary,
    fontSize: 36,
    fontWeight: Typography.weights.bold,
  },
  sparksSymbol: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  balanceHint: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.xs,
  },
  claimCard: {
    marginBottom: Spacing.xl,
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    borderColor: 'rgba(245, 158, 11, 0.2)',
  },
  claimHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  claimTextContainer: {
    flex: 1,
  },
  claimTitle: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  claimSubtitle: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  claimButton: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  historySection: {
    marginTop: Spacing.sm,
  },
  historyTitle: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    marginBottom: Spacing.md,
  },
  emptyHistory: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing['2xl'],
  },
  emptyHistoryText: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginBottom: 4,
  },
  emptyHistorySub: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
  },
});

