// mobile/src/components/ui/TipSheet.tsx
// One tip flow for the whole app, like the web TipModal: the creator is filled in
// from the post or profile, you pick an amount and tap send. When opened without a
// creator (wallet), you search by username or paste an address instead of typing it.

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Zap, Check, AlertCircle, ClipboardPaste, X } from 'lucide-react-native';
import { Modal } from './Modal';
import { Avatar } from './Avatar';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { SearchBar } from './Inputs';
import { useAuth } from '@/context/AuthContext';
import { useSparksBalance, setSparksBalance, refreshSparksBalance } from '@/hooks/useSparksBalance';
import { sparksRepository } from '@/repositories/sparksRepository';
import { searchRepository } from '@/repositories/searchRepository';
import { isValidAddress } from '@/services/sparksService';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { formatAddress, formatSparks } from '@/utils/formatting';

export interface TipRecipient {
  address: string;
  name?: string;
  avatarUrl?: string | null;
}

export interface TipSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Creator to tip. Leave empty to let the user pick one (search or paste). */
  recipient?: TipRecipient | null;
  postId?: string | null;
  onTipped?: (amount: number) => void;
}

const PRESETS = [10, 25, 50, 100, 250, 500];
// Same rate the web app shows: 1 Spark = ₹0.50
const INR_PER_SPARK = 0.5;

const displayName = (r: TipRecipient) => {
  if (r.name) return r.name.startsWith('@') || r.name.startsWith('0x') ? r.name : `@${r.name}`;
  return formatAddress(r.address);
};

export const TipSheet: React.FC<TipSheetProps> = ({
  visible,
  onClose,
  recipient,
  postId,
  onTipped,
}) => {
  const { account, user, isAuthenticated, login, getAccessToken } = useAuth();
  const { balance } = useSparksBalance(isAuthenticated ? account : null);

  const [picked, setPicked] = useState<TipRecipient | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TipRecipient[]>([]);
  const [searching, setSearching] = useState(false);
  const [amount, setAmount] = useState('25');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const target = recipient?.address ? recipient : picked;
  const canPick = !recipient?.address;

  // Fresh form each time the sheet opens
  useEffect(() => {
    if (visible) {
      setPicked(null);
      setQuery('');
      setResults([]);
      setAmount('25');
      setMessage('');
      setError(null);
      setSent(null);
      if (account) refreshSparksBalance(account);
    }
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [visible, account]);

  // Creator search (username), or a pasted/typed address
  useEffect(() => {
    if (!canPick || target) return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearching(false);
      return;
    }
    if (isValidAddress(q)) {
      setResults([{ address: q.toLowerCase() }]);
      setSearching(false);
      return;
    }
    if (q.length < 2) return;

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const users = await searchRepository.searchUsers(q.replace(/^@/, ''), 8);
        if (!cancelled) {
          setResults(
            (users || []).map((u) => ({
              address: u.address,
              name: u.username,
              avatarUrl: u.avatarUrl,
            }))
          );
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, canPick, target]);

  const pasteAddress = async () => {
    try {
      const text = (await Clipboard.getStringAsync()).trim();
      if (isValidAddress(text)) {
        setPicked({ address: text.toLowerCase() });
        setError(null);
      } else {
        setQuery(text);
        setError(text ? 'Clipboard does not hold a wallet address' : 'Clipboard is empty');
      }
    } catch {
      setError('Could not read the clipboard');
    }
  };

  const numAmount = parseInt(amount, 10);
  const validAmount = !isNaN(numAmount) && numAmount > 0;
  const available = balance?.balance ?? null;
  const insufficient = validAmount && available !== null && numAmount > available;
  const isSelf = Boolean(
    target && account && target.address.toLowerCase() === account.toLowerCase()
  );

  const send = async () => {
    Keyboard.dismiss();
    if (!target || !account || !validAmount || insufficient || isSelf) return;

    try {
      setSending(true);
      setError(null);
      const token = await getAccessToken();
      const res = await sparksRepository.tipCreator(
        {
          fromAddress: account,
          toAddress: target.address,
          amount: numAmount,
          postId: postId || undefined,
          message: message.trim() || undefined,
          fromName: user?.username || undefined,
          toName: target.name || undefined,
        },
        token
      );

      if (!res.success) {
        setError(res.error || 'Tip failed. Please try again.');
        return;
      }

      if (typeof res.senderBalance === 'number') {
        setSparksBalance(account, res.senderBalance);
      } else {
        refreshSparksBalance(account, { force: true });
      }
      setSent(numAmount);
      onTipped?.(numAmount);
      closeTimer.current = setTimeout(onClose, 1600);
    } catch (err: any) {
      setError(err?.message || 'Tip failed. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const goBuySparks = () => {
    onClose();
    router.push('/wallet');
  };

  return (
    <Modal visible={visible} onClose={() => !sending && onClose()} title="Tip with Sparks">
      {sent !== null && target ? (
        <View style={styles.successBox}>
          <View style={styles.successIcon}>
            <Check size={28} color="#000000" strokeWidth={3} />
          </View>
          <Text style={styles.successTitle}>{formatSparks(sent)} Sparks sent</Text>
          <Text style={styles.successSub}>to {displayName(target)} ⚡️</Text>
        </View>
      ) : !isAuthenticated || !account ? (
        <View>
          <Text style={styles.helpText}>Sign in to tip creators with Sparks.</Text>
          <PrimaryButton title="Sign in" onPress={login} style={{ marginTop: Spacing.lg }} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Recipient */}
          {target ? (
            <View style={styles.recipientRow}>
              <Avatar name={target.name || target.address} imageUrl={target.avatarUrl} size="md" />
              <View style={styles.recipientInfo}>
                <Text style={styles.recipientName} numberOfLines={1}>
                  {displayName(target)}
                </Text>
                <Text style={styles.recipientAddress}>{formatAddress(target.address)}</Text>
              </View>
              {canPick ? (
                <TouchableOpacity
                  onPress={() => setPicked(null)}
                  style={styles.changeBtn}
                  accessibilityLabel="Choose a different creator"
                >
                  <X size={16} color={Palette.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View>
              <Text style={styles.sectionLabel}>Who do you want to tip?</Text>
              <View style={styles.searchRow}>
                <SearchBar
                  value={query}
                  onChangeText={(t) => {
                    setQuery(t);
                    setError(null);
                  }}
                  onClear={() => setQuery('')}
                  placeholder="Search username or 0x address"
                  containerStyle={{ flex: 1 }}
                />
                <TouchableOpacity
                  onPress={pasteAddress}
                  style={styles.pasteBtn}
                  accessibilityLabel="Paste address from clipboard"
                >
                  <ClipboardPaste size={18} color={Palette.textPrimary} />
                </TouchableOpacity>
              </View>
              {searching ? (
                <ActivityIndicator color={Palette.tabActive} style={{ marginVertical: Spacing.md }} />
              ) : results.length > 0 ? (
                results.map((r) => (
                  <TouchableOpacity
                    key={r.address}
                    style={styles.resultRow}
                    onPress={() => {
                      setPicked(r);
                      setError(null);
                    }}
                    accessibilityLabel={`Tip ${displayName(r)}`}
                  >
                    <Avatar name={r.name || r.address} imageUrl={r.avatarUrl} size="sm" />
                    <View style={styles.recipientInfo}>
                      <Text style={styles.recipientName} numberOfLines={1}>
                        {displayName(r)}
                      </Text>
                      <Text style={styles.recipientAddress}>{formatAddress(r.address)}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              ) : query.trim().length >= 2 ? (
                <Text style={styles.helpText}>No creators found</Text>
              ) : (
                <Text style={styles.helpText}>
                  Tip: the fastest way is the ⚡ button on any post or profile.
                </Text>
              )}
            </View>
          )}

          {target ? (
            <>
              {/* Amount */}
              <View style={styles.amountHeader}>
                <Text style={styles.sectionLabel}>Amount</Text>
                <Text style={styles.balanceText}>
                  You have {available === null ? '…' : formatSparks(available)} ⚡
                </Text>
              </View>
              <View style={styles.chipRow}>
                {PRESETS.map((preset) => {
                  const active = numAmount === preset;
                  return (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => setAmount(String(preset))}
                      style={[styles.chip, active && styles.chipActive]}
                      accessibilityLabel={`${preset} Sparks`}
                    >
                      <Zap
                        size={13}
                        color={active ? '#000000' : Palette.accentGold}
                        fill={active ? '#000000' : Palette.accentGold}
                      />
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{preset}</Text>
                      <Text style={[styles.chipInr, active && styles.chipTextActive]}>
                        ₹{preset * INR_PER_SPARK}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, ''))}
                placeholder="Custom amount"
                placeholderTextColor={Palette.textMuted}
                keyboardType="number-pad"
                style={styles.input}
                accessibilityLabel="Custom Sparks amount"
              />
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Say something nice (optional)"
                placeholderTextColor={Palette.textMuted}
                maxLength={200}
                style={styles.input}
                accessibilityLabel="Message to the creator"
              />

              {isSelf ? (
                <View style={styles.warningRow}>
                  <AlertCircle size={14} color={Palette.error} />
                  <Text style={styles.warningText}>You can't tip yourself</Text>
                </View>
              ) : null}
              {insufficient ? (
                <View style={styles.warningRow}>
                  <AlertCircle size={14} color={Palette.error} />
                  <Text style={styles.warningText}>Not enough Sparks for this tip</Text>
                </View>
              ) : null}
            </>
          ) : null}

          {error ? (
            <View style={styles.warningRow}>
              <AlertCircle size={14} color={Palette.error} />
              <Text style={styles.warningText}>{error}</Text>
            </View>
          ) : null}

          {target ? (
            insufficient ? (
              <SecondaryButton
                title="Get more Sparks"
                icon={<Zap size={16} color={Palette.accentGold} />}
                onPress={goBuySparks}
                style={{ marginTop: Spacing.md }}
              />
            ) : (
              <PrimaryButton
                title={sending ? 'Sending…' : `Send ${validAmount ? formatSparks(numAmount) : 0} Sparks`}
                onPress={send}
                loading={sending}
                disabled={sending || !validAmount || isSelf}
                style={{ marginTop: Spacing.md }}
                accessibilityLabel="Send tip"
              />
            )
          ) : null}
        </ScrollView>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  scroll: {
    maxHeight: 520,
  },
  sectionLabel: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
    marginBottom: Spacing.sm,
  },
  helpText: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    marginVertical: Spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pasteBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radii.lg,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
  },
  recipientInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  recipientName: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  recipientAddress: {
    color: Palette.textMuted,
    fontFamily: FontFamily.monoRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  changeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceCardGlass,
  },
  amountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  balanceText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
    marginBottom: Spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    width: '31%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  chipActive: {
    backgroundColor: Palette.accentGold,
    borderColor: Palette.accentGold,
  },
  chipText: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodyBold,
    fontSize: Typography.sizes.sm,
  },
  chipInr: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
  },
  chipTextActive: {
    color: '#000000',
  },
  input: {
    marginTop: Spacing.md,
    height: 46,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.surfaceInput,
    paddingHorizontal: Spacing.md,
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.base,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
  },
  warningText: {
    color: Palette.error,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
    flex: 1,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.accentGold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  successTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    fontSize: Typography.sizes.xl,
  },
  successSub: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.base,
    marginTop: 4,
  },
});
