// mobile/src/components/ui/SmartAccountStatus.tsx
// Comprehensive Web3 Account & Smart Account Status Component for Socio3 Mobile

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '@/context/AuthContext';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress } from '@/utils/formatting';
import { ENV } from '@/config/env';
import { ShieldCheck, Copy, Check, LogIn, LogOut, AlertCircle } from 'lucide-react-native';
import { AppCard } from './AppCard';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { Badge } from './Misc';

export const SmartAccountStatus: React.FC<{ style?: any }> = ({ style }) => {
  const {
    user,
    isAuthenticated,
    isLoading,
    isSmartAccountLoading,
    smartAccountAddress,
    smartAccountError,
    login,
    logout,
  } = useAuth();

  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = async (text: string, field: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <AppCard style={[styles.card, style]} variant="glass">
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ShieldCheck size={20} color={Palette.accentGold} />
          <Text style={styles.title}>Web3 Smart Account</Text>
        </View>
        <Badge
          label={isAuthenticated ? 'Connected' : 'Disconnected'}
          variant={isAuthenticated ? 'success' : 'subtle'}
        />
      </View>

      {/* Error Banner */}
      {smartAccountError ? (
        <View style={styles.errorBox}>
          <AlertCircle size={16} color={Palette.error} />
          <Text style={styles.errorText} numberOfLines={2}>
            {smartAccountError}
          </Text>
        </View>
      ) : null}

      {isAuthenticated && user ? (
        <View style={styles.content}>
          {/* Email / User Info */}
          {user.email ? (
            <View style={styles.infoRow}>
              <Text style={styles.label}>Google Account</Text>
              <Text style={styles.value} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          ) : null}

          {/* Embedded Wallet (EOA Signer) */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>Embedded Signer (EOA)</Text>
            <TouchableOpacity
              style={styles.addressBtn}
              onPress={() => copyToClipboard(user.address, 'eoa')}
              activeOpacity={0.7}
            >
              <Text style={styles.addressText}>{formatAddress(user.address, 6, 6)}</Text>
              {copiedField === 'eoa' ? (
                <Check size={14} color={Palette.success} />
              ) : (
                <Copy size={14} color={Palette.textMuted} />
              )}
            </TouchableOpacity>
          </View>

          {/* ERC-4337 Smart Account */}
          <View style={styles.infoRow}>
            <View style={styles.smartAccountLabelRow}>
              <Text style={styles.label}>Smart Account (ERC-4337)</Text>
              <Badge label="Pimlico Gasless" variant="gold" />
            </View>
            {isSmartAccountLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={Palette.primaryStart} />
                <Text style={styles.loadingStatusText}>Initializing on Amoy...</Text>
              </View>
            ) : smartAccountAddress ? (
              <TouchableOpacity
                style={styles.addressBtn}
                onPress={() => copyToClipboard(smartAccountAddress, 'smart')}
                activeOpacity={0.7}
              >
                <Text style={styles.addressText}>{formatAddress(smartAccountAddress, 6, 6)}</Text>
                {copiedField === 'smart' ? (
                  <Check size={14} color={Palette.success} />
                ) : (
                  <Copy size={14} color={Palette.textMuted} />
                )}
              </TouchableOpacity>
            ) : (
              <Text style={styles.pendingText}>Pending initialization</Text>
            )}
          </View>

          {/* Network details */}
          <View style={styles.detailsGrid}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Network</Text>
              <Text style={styles.detailValue}>Polygon Amoy</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Chain ID</Text>
              <Text style={styles.detailValue}>{ENV.CHAIN_ID}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>EntryPoint</Text>
              <Text style={styles.detailValue}>v0.6</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Sponsorship</Text>
              <Text style={[styles.detailValue, { color: Palette.success }]}>Active</Text>
            </View>
          </View>

          {/* Sign Out Button */}
          <SecondaryButton
            title="Sign Out"
            size="sm"
            onPress={logout}
            style={styles.actionBtn}
            icon={<LogOut size={16} color={Palette.textPrimary} />}
          />
        </View>
      ) : (
        <View style={styles.unauthContent}>
          <Text style={styles.unauthText}>
            Connect with Google to activate your embedded wallet and gasless ERC-4337 smart account
            on Polygon Amoy.
          </Text>
          <PrimaryButton
            title={isLoading ? 'Connecting...' : 'Sign In with Google'}
            loading={isLoading}
            onPress={login}
            style={styles.actionBtn}
            icon={<LogIn size={18} color="#000000" />}
          />
        </View>
      )}
    </AppCard>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    marginVertical: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
    color: Palette.textPrimary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    padding: Spacing.sm,
    borderRadius: Radii.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  errorText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    color: Palette.error,
    flex: 1,
  },
  content: {
    gap: Spacing.md,
  },
  infoRow: {
    gap: 4,
  },
  label: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
    color: Palette.textSecondary,
  },
  smartAccountLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  value: {
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.sm,
    color: Palette.textPrimary,
  },
  addressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surfaceElevated,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  addressText: {
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.sm,
    color: Palette.textPrimary,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  loadingStatusText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    color: Palette.textMuted,
  },
  pendingText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    color: Palette.textMuted,
    fontStyle: 'italic',
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: Radii.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
  },
  detailItem: {
    width: '50%',
    padding: Spacing.xs,
  },
  detailLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    color: Palette.textMuted,
  },
  detailValue: {
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
    color: Palette.textSecondary,
  },
  actionBtn: {
    marginTop: Spacing.sm,
  },
  unauthContent: {
    gap: Spacing.md,
  },
  unauthText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    color: Palette.textSecondary,
    lineHeight: 20,
  },
});
