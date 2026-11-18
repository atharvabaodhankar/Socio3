import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { ScreenContainer, Card, Button } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing } from '@/theme/spacing';
import { ImagePlus, Zap } from 'lucide-react-native';

export default function UploadScreen() {
  return (
    <ScreenContainer noPadding>
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.uploadCard}>
          <View style={styles.uploadBox}>
            <ImagePlus size={36} color={Palette.primaryStart} />
            <Text style={styles.uploadPrompt}>Select Media to Upload</Text>
            <Text style={styles.uploadHint}>Images and short videos stored permanently on IPFS</Text>
          </View>
        </Card>

        <Card style={styles.gaslessNotice}>
          <Zap size={20} color={Palette.accentGold} />
          <View style={styles.gaslessTextContainer}>
            <Text style={styles.gaslessTitle}>Gasless Publishing</Text>
            <Text style={styles.gaslessSubtitle}>
              Transactions are sponsored via Pimlico ERC-4337 smart accounts on Polygon Amoy. You pay 0 gas.
            </Text>
          </View>
        </Card>

        <Button
          title="Publish Post"
          onPress={() => {}}
          disabled
          style={styles.publishButton}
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
  uploadCard: {
    marginBottom: Spacing.lg,
  },
  uploadBox: {
    height: 180,
    borderWidth: 2,
    borderColor: Palette.borderSubtle,
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  uploadPrompt: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginTop: Spacing.sm,
  },
  uploadHint: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
    marginTop: 4,
  },
  gaslessNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.2)',
    marginBottom: Spacing.xl,
  },
  gaslessTextContainer: {
    flex: 1,
  },
  gaslessTitle: {
    color: Palette.accentGold,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  gaslessSubtitle: {
    color: Palette.textSecondary,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  publishButton: {
    marginTop: Spacing.sm,
  },
});

