// mobile/src/app/wallet.tsx
// Real Sparks In-App Economy & Smart Account Wallet Screen

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Keyboard,
} from 'react-native';
import { useWallet } from '@/hooks/useWallet';
import {
  AppCard,
  PrimaryButton,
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
import { isValidAddress } from '@/services/sparksService';
import {
  Zap,
  Gift,
  ShieldCheck,
  Copy,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Send,
  Award,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react-native';

const PREDEFINED_SPARKS = ['10', '25', '50', '100', '250', '500'];

export default function WalletScreen() {
  const {
    balanceData,
    transactions,
    topSupporters,
    loading,
    claiming,
    tipping,
    message,
    error,
    claimWelcome,
    sendTip,
    clearMessage,
    reloadWallet,
  } = useWallet();

  const [refreshing, setRefreshing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('25');
  const [tipMessage, setTipMessage] = useState('');
  const [localFeedback, setLocalFeedback] = useState<string | null>(null);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reloadWallet();
    setRefreshing(false);
  }, [reloadWallet]);

  const copyToClipboard = (text: string, key: string) => {
    setCopiedKey(key);
    setLocalFeedback(`Copied address: ${formatAddress(text)}`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSendTip = async () => {
    Keyboard.dismiss();
    const cleanTo = recipient.trim();
    if (!cleanTo || !amount) return;

    if (!isValidAddress(cleanTo)) {
      setLocalFeedback('Please enter a valid 40-character Ethereum address');
      return;
    }

    const numAmount = parseInt(amount, 10);
    if (isNaN(numAmount) || numAmount <= 0) {
      setLocalFeedback('Please enter a positive amount of Sparks');
      return;
    }

    if (balanceData && balanceData.balance < numAmount) {
      setLocalFeedback(
        `Insufficient Sparks. You have ${balanceData.balance} Sparks, but need ${numAmount}.`
      );
      return;
    }

    const success = await sendTip({
      toAddress: cleanTo,
      amount: numAmount,
      message: tipMessage.trim() || undefined,
    });

    if (success) {
      setLocalFeedback(`Sent ${numAmount} Sparks to ${formatAddress(cleanTo)}! ⚡️`);
      setIsSendModalOpen(false);
      setRecipient('');
      setAmount('25');
      setTipMessage('');
    }
  };

  const numAmount = parseInt(amount, 10);
  const isInsufficient = Boolean(
    balanceData && !isNaN(numAmount) && numAmount > balanceData.balance
  );
  const isRecipientSelf = Boolean(
    balanceData &&
      recipient.trim().toLowerCase() === balanceData.address.toLowerCase()
  );
  const isValidRecipient = isValidAddress(recipient.trim());

  if (loading && !refreshing && !balanceData) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={Palette.accentGold} />
        <Text style={styles.loadingText}>Syncing Sparks ledger & smart account...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Palette.accentGold}
            colors={[Palette.accentGold]}
          />
        }
      >
        {/* Sparks Balance Hero Card */}
        <AppCard style={styles.heroCard} variant="accent">
          <View style={styles.heroHeader}>
            <Text style={styles.heroLabel}>Total Sparks Balance</Text>
            <Badge label="Polygon Amoy" variant="primary" />
          </View>
          <View style={styles.balanceRow}>
            <Zap size={36} color={Palette.accentGold} fill={Palette.accentGold} />
            <Text style={styles.balanceValue}>
              {balanceData ? formatSparks(balanceData.balance) : '0'}
            </Text>
            <Text style={styles.currencyCode}>SPARKS</Text>
          </View>
          <Text style={styles.heroSubtext}>
            Gasless Web3 social currency. Tip creators and post Super Comments with 0 gas fees.
          </Text>

          {/* Balance stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Earned</Text>
              <Text style={styles.statValue}>
                +{balanceData?.totalEarned ? formatSparks(balanceData.totalEarned) : '0'} ⚡️
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Spent</Text>
              <Text style={styles.statValue}>
                -{balanceData?.totalSpent ? formatSparks(balanceData.totalSpent) : '0'} ⚡️
              </Text>
            </View>
          </View>

          <View style={styles.heroActions}>
            <PrimaryButton
              title="Tip a Creator"
              icon={<Send size={16} color="#ffffff" />}
              onPress={() => setIsSendModalOpen(true)}
              style={styles.heroBtn}
              accessibilityLabel="Tip a Creator with Sparks"
            />
          </View>
        </AppCard>

        {/* Claim 50 Welcome Sparks Card */}
        {balanceData ? (
          !balanceData.welcomeClaimed ? (
            <AppCard style={styles.welcomeCard} variant="glass">
              <View style={styles.welcomeHeader}>
                <View style={styles.welcomeIconCircle}>
                  <Gift size={24} color={Palette.accentGold} />
                </View>
                <View style={styles.welcomeText}>
                  <Text style={styles.welcomeTitle}>Claim 50 Welcome Sparks</Text>
                  <Text style={styles.welcomeSubtitle}>
                    Get started with 50 free Sparks to tip your favorite creators!
                  </Text>
                </View>
              </View>
              <PrimaryButton
                title={claiming ? 'Claiming Sparks...' : 'Claim 50 Free Sparks'}
                onPress={claimWelcome}
                loading={claiming}
                disabled={claiming}
                accessibilityLabel="Claim 50 Free Welcome Sparks"
              />
            </AppCard>
          ) : (
            <AppCard style={styles.claimedCard} variant="subtle">
              <View style={styles.claimedRow}>
                <CheckCircle2 size={20} color={Palette.success} />
                <View style={styles.claimedTextGroup}>
                  <Text style={styles.claimedTitle}>Welcome Gift Claimed</Text>
                  <Text style={styles.claimedSub}>
                    50 Welcome Sparks credited to your account.
                  </Text>
                </View>
                <Badge label="+50 Sparks" variant="success" />
              </View>
            </AppCard>
          )
        ) : null}

        {/* Top Supporters / Patrons Section */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Award size={18} color={Palette.accentGold} />
            <Text style={styles.sectionTitle}>Top Supporters</Text>
          </View>
          <Badge label="Patron Leaderboard" variant="subtle" />
        </View>

        {topSupporters.length > 0 ? (
          <AppCard style={styles.supportersCard} variant="elevated">
            {topSupporters.map((s, idx) => (
              <View
                key={s.address || `supporter_${idx}`}
                style={[
                  styles.supporterRow,
                  idx < topSupporters.length - 1 && styles.supporterBorder,
                ]}
              >
                <View style={styles.rankCircle}>
                  <Text style={styles.rankNum}>{s.rank || idx + 1}</Text>
                </View>
                <View style={styles.supporterInfo}>
                  <Text style={styles.supporterName} numberOfLines={1}>
                    {s.name || formatAddress(s.address)}
                  </Text>
                  <Text style={styles.supporterAddress}>
                    {formatAddress(s.address, 6, 4)} • {s.tipCount} tip{s.tipCount !== 1 ? 's' : ''}
                  </Text>
                </View>
                <View style={styles.supporterSparksGroup}>
                  <Text style={styles.supporterSparks}>{formatSparks(s.totalSparks)}</Text>
                  <Text style={styles.supporterSparksLabel}>SPARKS</Text>
                  <Badge
                    label={s.tier}
                    variant={
                      s.tier === 'Gold'
                        ? 'gold'
                        : s.tier === 'Silver'
                        ? 'subtle'
                        : s.tier === 'Bronze'
                        ? 'primary'
                        : 'subtle'
                    }
                  />
                </View>
              </View>
            ))}
          </AppCard>
        ) : (
          <AppCard style={styles.emptyCard} variant="subtle">
            <Users size={28} color={Palette.textMuted} />
            <Text style={styles.emptyText}>No supporters yet</Text>
            <Text style={styles.emptySubtext}>
              Share content to earn Sparks tips and build your patron leaderboard!
            </Text>
          </AppCard>
        )}

        {/* Web3 Account Details Card */}
        {balanceData ? (
          <AppCard style={styles.accountCard} variant="elevated">
            <Text style={styles.cardTitle}>Account & Smart Wallet</Text>

            {/* Smart Account */}
            <View style={styles.accountRow}>
              <View style={styles.accountLabelGroup}>
                <View style={styles.accountIcon}>
                  <ShieldCheck size={18} color={Palette.accentGold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.accountLabel}>ERC-4337 Smart Account</Text>
                  <Text style={styles.accountValue} numberOfLines={1}>
                    {formatAddress(balanceData.address, 10, 8)}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => copyToClipboard(balanceData.address, 'smart')}
                style={styles.copyBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Copy smart account address"
              >
                {copiedKey === 'smart' ? (
                  <Check size={16} color={Palette.success} />
                ) : (
                  <Copy size={16} color={Palette.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
            <Text style={styles.gaslessNotice}>
              ✨ Gasless transactions sponsored by Pimlico Paymaster on Polygon Amoy
            </Text>
          </AppCard>
        ) : null}

        {/* Sparks Activity Ledger */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Activity History</Text>
          <Badge label="Amoy Verified" variant="subtle" />
        </View>

        {transactions.length > 0 ? (
          transactions.map((tx) => {
            const isWelcome = tx.type === 'welcome';
            const isCredit =
              tx.type === 'credit' ||
              isWelcome ||
              (balanceData &&
                tx.toAddress &&
                tx.toAddress.toLowerCase() === balanceData.address.toLowerCase());

            return (
              <AppCard key={tx.id} style={styles.txCard} variant="subtle">
                <View
                  style={[
                    styles.txIcon,
                    isWelcome
                      ? styles.txWelcomeIcon
                      : isCredit
                      ? styles.txCreditIcon
                      : styles.txDebitIcon,
                  ]}
                >
                  {isWelcome ? (
                    <Gift size={18} color={Palette.accentGold} />
                  ) : isCredit ? (
                    <ArrowDownLeft size={18} color={Palette.success} />
                  ) : (
                    <ArrowUpRight size={18} color={Palette.error} />
                  )}
                </View>
                <View style={styles.txInfo}>
                  <Text style={styles.txTitle}>
                    {isWelcome
                      ? 'Welcome Gift'
                      : tx.type === 'tip'
                      ? isCredit
                        ? `Tip Received${tx.fromName ? ` from ${tx.fromName}` : ''}`
                        : `Tip Sent${tx.toName ? ` to ${tx.toName}` : ''}`
                      : 'Sparks Transaction'}
                  </Text>
                  {tx.message ? (
                    <Text style={styles.txMessage} numberOfLines={1}>
                      &ldquo;{tx.message}&rdquo;
                    </Text>
                  ) : null}
                  <Text style={styles.txDate}>{formatRelativeTime(tx.timestamp)}</Text>
                </View>
                <Text
                  style={[
                    styles.txAmount,
                    isCredit ? styles.txAmountCredit : styles.txAmountDebit,
                  ]}
                >
                  {isCredit ? `+${tx.amount}` : `-${tx.amount}`} Sparks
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
          label="Recipient Address"
          placeholder="0x... (40 hex characters)"
          value={recipient}
          onChangeText={setRecipient}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {recipient.trim().length > 0 && !isValidRecipient ? (
          <View style={styles.warningRow}>
            <AlertCircle size={14} color={Palette.error} />
            <Text style={styles.warningText}>
              Must be a valid 40-character 0x Ethereum address
            </Text>
          </View>
        ) : null}

        {isRecipientSelf ? (
          <View style={styles.warningRow}>
            <AlertCircle size={14} color={Palette.error} />
            <Text style={styles.warningText}>Cannot tip your own account</Text>
          </View>
        ) : null}

        <View style={styles.balancePromptRow}>
          <Text style={styles.quickLabel}>Select Amount (Sparks)</Text>
          <Text style={styles.availableBalanceText}>
            Available: {balanceData ? formatSparks(balanceData.balance) : '0'} ⚡️
          </Text>
        </View>

        <View style={styles.chipRow}>
          {PREDEFINED_SPARKS.map((preset) => {
            const isSelected = amount === preset;
            return (
              <TouchableOpacity
                key={preset}
                onPress={() => setAmount(preset)}
                style={[styles.chip, isSelected && styles.chipSelected]}
                accessibilityRole="button"
                accessibilityLabel={`${preset} Sparks`}
              >
                <Text
                  style={[styles.chipText, isSelected && styles.chipTextSelected]}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <InputField
          label="Custom Sparks Amount"
          placeholder="Enter amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
        />

        {isInsufficient ? (
          <View style={styles.warningRow}>
            <AlertCircle size={14} color={Palette.error} />
            <Text style={styles.warningText}>
              Insufficient balance. You need {amount} Sparks.
            </Text>
          </View>
        ) : null}

        <InputField
          label="Message to Creator (Optional)"
          placeholder="Add an encouraging note..."
          value={tipMessage}
          onChangeText={setTipMessage}
        />

        <PrimaryButton
          title={tipping ? 'Sending Tip...' : `Send ${amount || '0'} Sparks ⚡️`}
          onPress={handleSendTip}
          loading={tipping}
          disabled={
            tipping ||
            !isValidRecipient ||
            isRecipientSelf ||
            isInsufficient ||
            !amount ||
            Number(amount) <= 0
          }
          style={{ marginTop: Spacing.md }}
          accessibilityLabel={`Confirm sending ${amount || '0'} Sparks`}
        />
      </Modal>

      <Toast
        visible={Boolean(localFeedback || message || error)}
        message={error || localFeedback || message || ''}
        type={error ? 'error' : 'info'}
        onDismiss={() => {
          setLocalFeedback(null);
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
    marginBottom: Spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surfaceDark,
    borderRadius: Radii.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: Palette.borderSubtle,
  },
  statLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statValue: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.monoMedium,
    fontSize: Typography.sizes.sm,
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
  claimedCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.md,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  claimedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  claimedTextGroup: {
    flex: 1,
  },
  claimedTitle: {
    color: Palette.success,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  claimedSub: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    marginTop: Spacing.xs,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  sectionTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.base,
  },
  supportersCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.md,
  },
  supporterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
  },
  supporterBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  rankCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: {
    color: Palette.accentGold,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.xs,
  },
  supporterInfo: {
    flex: 1,
  },
  supporterName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  supporterAddress: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 1,
  },
  supporterSparksGroup: {
    alignItems: 'flex-end',
    gap: 2,
  },
  supporterSparks: {
    color: Palette.accentGold,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.sm,
  },
  supporterSparksLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 9,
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
  gaslessNotice: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: Spacing.sm,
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
  txWelcomeIcon: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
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
  txMessage: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    fontStyle: 'italic',
    marginTop: 1,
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
    gap: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  emptyText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  emptySubtext: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
  balancePromptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  quickLabel: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  availableBalanceText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.monoMedium,
    fontSize: Typography.sizes.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.full,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  chipSelected: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderColor: Palette.accentGold,
  },
  chipText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  chipTextSelected: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyBold,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: -Spacing.sm,
    marginBottom: Spacing.sm,
  },
  warningText: {
    color: Palette.error,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
});
