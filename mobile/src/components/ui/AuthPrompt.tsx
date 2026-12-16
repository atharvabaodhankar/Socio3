// mobile/src/components/ui/AuthPrompt.tsx
// Dedicated Web3 Authentication & Onboarding Prompt for Socio3

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Globe,
  LogIn,
  CheckCircle2,
} from 'lucide-react-native';

export interface AuthPromptProps {
  title?: string;
  subtitle?: string;
  style?: ViewStyle;
  onLoginSuccess?: () => void;
}

export const AuthPrompt: React.FC<AuthPromptProps> = ({
  title = 'Join Socio3',
  subtitle = 'Decentralized social media with gasless smart accounts on Polygon Amoy.',
  style,
  onLoginSuccess,
}) => {
  const { login, isLoading } = useAuth();

  const handleLogin = async () => {
    try {
      await login();
      onLoginSuccess?.();
    } catch (err) {
      console.warn('[AuthPrompt] Login dismissed or failed:', err);
    }
  };

  return (
    <View style={[styles.container, style]}>
      {/* Brand Icon Header */}
      <View style={styles.iconCircle}>
        <Sparkles size={36} color={Palette.accentGold} />
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      {/* Feature Cards */}
      <View style={styles.featuresList}>
        <View style={styles.featureItem}>
          <View style={styles.featureIconWrap}>
            <Zap size={18} color={Palette.accentGold} />
          </View>
          <View style={styles.featureTextWrap}>
            <Text style={styles.featureTitle}>100% Gasless Posting</Text>
            <Text style={styles.featureSub}>
              ERC-4337 Smart Account sponsored by Pimlico paymaster. No MATIC required.
            </Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={styles.featureIconWrap}>
            <Sparkles size={18} color={Palette.primaryStart} />
          </View>
          <View style={styles.featureTextWrap}>
            <Text style={styles.featureTitle}>10 Free Welcome Sparks</Text>
            <Text style={styles.featureSub}>
              Claim instant Sparks to tip creators and support great content.
            </Text>
          </View>
        </View>

        <View style={styles.featureItem}>
          <View style={styles.featureIconWrap}>
            <Globe size={18} color="#38bdf8" />
          </View>
          <View style={styles.featureTextWrap}>
            <Text style={styles.featureTitle}>Decentralized & IPFS Powered</Text>
            <Text style={styles.featureSub}>
              Your media is pinned to IPFS and your social graph lives on-chain.
            </Text>
          </View>
        </View>
      </View>

      {/* Primary Google Login Button */}
      <TouchableOpacity
        style={[styles.loginBtn, isLoading && styles.loginBtnDisabled]}
        onPress={handleLogin}
        disabled={isLoading}
        activeOpacity={0.8}
        accessibilityLabel="Continue with Google"
      >
        {isLoading ? (
          <View style={styles.btnRow}>
            <ActivityIndicator size="small" color="#000000" />
            <Text style={styles.loginBtnText}>Connecting to Privy...</Text>
          </View>
        ) : (
          <View style={styles.btnRow}>
            {/* Google G Logo Badge */}
            <View style={styles.googleBadge}>
              <Text style={styles.googleG}>G</Text>
            </View>
            <Text style={styles.loginBtnText}>Continue with Google</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Non-custodial Security Guarantee */}
      <View style={styles.securityNote}>
        <ShieldCheck size={14} color={Palette.textMuted} />
        <Text style={styles.securityText}>
          Non-custodial embedded wallet powered by Privy. Your keys remain yours.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing['2xl'],
    backgroundColor: Palette.background,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
    lineHeight: 20,
  },
  featuresList: {
    width: '100%',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.surfaceCard,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTextWrap: {
    flex: 1,
  },
  featureTitle: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 14,
    color: Palette.textPrimary,
    marginBottom: 2,
  },
  featureSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Palette.textMuted,
    lineHeight: 16,
  },
  loginBtn: {
    width: '100%',
    height: 52,
    backgroundColor: '#ffffff',
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: Spacing.lg,
  },
  loginBtnDisabled: {
    opacity: 0.65,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  googleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#4285F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleG: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: FontFamily.headingBold,
  },
  loginBtnText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 15,
    color: '#000000',
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
  },
  securityText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Palette.textMuted,
    textAlign: 'center',
    flex: 1,
  },
});
