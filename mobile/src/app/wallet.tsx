import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useWallet } from '@/hooks/useWallet';
import {
  AppCard,
  PrimaryButton,
  SecondaryButton,
  Badge,
  Modal,
  InputField,
  Toast,
} from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatRelativeTime, formatSparks } from '@/utils/formatting';
import {
  Zap,
  Gift,
  ShieldCheck,
  Copy,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Send,
} from 'lucide-react-native';

export default function WalletScreen() {
  const {
    balanceData,
    transactions,
    loading,
    claiming,
    message,
    claimWelcome,
    clearMessage,
  } = useWallet();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('10');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const copyToClipboard = (text: string, key: string) => {
    setCopiedKey(key);
    setToastMessage(`Copied: ${formatAddress(text)}`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSendTip = () => {
    if (!recipient.trim() || !amount) return;
    setToastMessage(`Sent ${amount} Sparks to ${formatAddress(recipient.trim())}! ⚡️`);
    setIsSendModalOpen(false);
    setRecipient('');
  };

  if (loading || !balanceData) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={Palette.accentGold} />
        <Text style={styles.loadingText}>Syncing Sparks ledger...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Sparks Balance Hero Card */}
        <AppCard style={styles.heroCard} variant="accent">
          <View style={styles.heroHeader}>
            <Text style={styles.heroLabel}>Total Sparks Balance</Text>
            <Badge label="Polygon Amoy" variant="primary" />
          </View>
          <View style={styles.balanceRow}>
            <Zap size={36} color={Palette.accentGold} fill={Palette.accentGold} />
            <Text style={styles.balanceValue}>{formatSparks(balanceData.balance)}</Text>
            <Text style={styles.currencyCode}>SPARKS</Text>
          </View>
          <Text style={styles.heroSubtext}>
            Gasless Web3 social currency. Tip creators and post Super Comments with 0 gas fees.
          </Text>

          <View style={styles.heroActions}>
            <PrimaryButton
              title="Tip a Creator"
              icon={<Send size={16} color="#ffffff" />}
              onPress={() => setIsSendModalOpen(true)}
              style={styles.heroBtn}
            />
          </View>
        </AppCard>

        {/* Claim 50 Welcome Sparks Card */}
        {!balanceData.welcomeClaimed ? (
          <AppCard style={styles.welcomeCard} variant="glass">
            <View style={styles.welcomeHeader}>
              <View style={styles.welcomeIconCircle}>
                <Gift size={24} color={Palette.accentGold} />
              </View>
              <View style={styles.welcomeText}>
                <Text style={styles.welcomeTitle}>Claim 50 Welcome Sparks</Text>
                <Text style={styles.welcomeSubtitle}>
                  Get started with free Sparks to tip your favorite creators!
                </Text>
              </View>
            </View>
            <PrimaryButton
              title={claiming ? 'Claiming Sparks...' : 'Claim 50 Free Sparks'}
              onPress={claimWelcome}
              loading={claiming}
              disabled={claiming}
            />
          </AppCard>
        ) : null}

        {/* Web3 Account Details Card */}
        <AppCard style={styles.accountCard} variant="elevated">
          <Text style={styles.cardTitle}>Account & Smart Wallet</Text>

          {/* Smart Account */}
          <View style={styles.accountRow}>
            <View style={styles.accountLabelGroup}>
              <View style={styles.accountIcon}>
                <ShieldCheck size={18} color={Palette.accentGold} />
              </View>
              <View>
                <Text style={styles.accountLabel}>ERC-4337 Smart Account</Text>
                <Text style={styles.accountValue}>{formatAddress(balanceData.address, 10, 8)}</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => copyToClipboard(balanceData.address, 'smart')}
              style={styles.copyBtn}
            >
              {copiedKey === 'smart' ? (
                <Check size={16} color={Palette.success} />
              ) : (
                <Copy size={16} color={Palette.textSecondary} />
              )}
            </TouchableOpacity>
          </View>
        </AppCard>

        {/* Sparks Activity Ledger */}
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Activity History</Text>
          <Badge label="Amoy Verified" variant="subtle" />
        </View>

        {transactions.length > 0 ? (
          transactions.map((tx) => {
            const isCredit = tx.amount > 0;
            return (
              <AppCard key={tx.id} style={styles.txCard} variant="subtle">
                <View style={[styles.txIcon, isCredit ? styles.txCreditIcon : styles.txDebitIcon]}>
                  {isCredit ? (
                    <ArrowDownLeft size={18} color={Palette.success} />
                  ) : (
                    <ArrowUpRight size={18} color={Palette.error} />
                  )}
                </View>
                <View style={styles.txInfo}>
                  <Text style={styles.txTitle}>
                    {tx.type === 'welcome'
                      ? 'Welcome Gift'
                      : tx.type === 'tip'
                      ? isCredit
                        ? 'Tip Received'
                        : 'Tip Sent'
                      : 'Sparks Transaction'}
                  </Text>
                  <Text style={styles.txDate}>{formatRelativeTime(tx.timestamp)}</Text>
                </View>
                <Text style={[styles.txAmount, isCredit ? styles.txAmountCredit : styles.txAmountDebit]}>
                  {isCredit ? `+${tx.amount}` : tx.amount} Sparks
                </Text>
              </AppCard>
            );
          })
        ) : (
          <AppCard style={styles.emptyCard} variant="subtle">
            <Text style={styles.emptyText}>No Sparks activity yet</Text>
          </AppCard>
        )}
      </ScrollView>

      {/* Send Tip Modal */}
      <Modal
        visible={isSendModalOpen}
        onClose={() => setIsSendModalOpen(false)}
        title="Send Sparks Tip"
      >
        <InputField
          label="Recipient Address or Username"
          placeholder="0x... or @username"
          value={recipient}
          onChangeText={setRecipient}
        />
        <InputField
          label="Sparks Amount"
          placeholder="10"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
        />
        <PrimaryButton
          title={`Send ${amount || '0'} Sparks`}
          onPress={handleSendTip}
          disabled={!recipient.trim() || !amount}
          style={{ marginTop: Spacing.md }}
        />
      </Modal>

      <Toast
        visible={Boolean(toastMessage || message)}
        message={toastMessage || message || ''}
        type="info"
        onDismiss={() => {
          setToastMessage(null);
          clearMessage();
        }}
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
    gap: Spacing.md,
  },
  loadingText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  heroCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.xl,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  heroLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  balanceValue: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: 40,
    letterSpacing: -1,
  },
  currencyCode: {
    color: Palette.accentGold,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.lg,
    marginTop: 6,
  },
  heroSubtext: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    lineHeight: 18,
    marginBottom: Spacing.lg,
  },
  heroActions: {
    flexDirection: 'row',
  },
  heroBtn: {
    flex: 1,
  },
  welcomeCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.lg,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  welcomeIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeText: {
    flex: 1,
  },
  welcomeTitle: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  welcomeSubtitle: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  accountCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.lg,
  },
  cardTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
    marginBottom: Spacing.md,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surfaceDark,
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  accountLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  accountIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  accountValue: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.monoMedium,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  copyBtn: {
    padding: Spacing.sm,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  historyTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    padding: Spacing.md,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  txCreditIcon: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  txDebitIcon: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  txInfo: {
    flex: 1,
  },
  txTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  txDate: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  txAmount: {
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.sm,
  },
  txAmountCredit: {
    color: Palette.success,
  },
  txAmountDebit: {
    color: Palette.error,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  emptyText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
  },
});
