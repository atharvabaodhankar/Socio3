import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useUpload } from '@/hooks/useUpload';
import { AppCard, PrimaryButton, InputField, Modal, Toast } from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import { ImagePlus, X, Zap, CheckCircle2 } from 'lucide-react-native';

export default function UploadScreen() {
  const {
    selectedImage,
    caption,
    setCaption,
    pickImage,
    clearSelectedImage,
    handleUpload,
    isUploading,
    uploadProgress,
    uploadError,
    uploadSuccess,
    resetStatus,
  } = useUpload();

  const [allowComments, setAllowComments] = useState(true);
  const [showLikeCount, setShowLikeCount] = useState(true);

  const onSubmit = async () => {
    await handleUpload();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Media Selection Area */}
        {selectedImage ? (
          <View style={styles.previewContainer}>
            <Image
              source={{ uri: selectedImage }}
              style={styles.previewImage}
              contentFit="cover"
              transition={200}
            />
            <TouchableOpacity
              style={styles.removeImageBtn}
              onPress={clearSelectedImage}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Remove selected image"
            >
              <X size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.pickerBox}
            activeOpacity={0.8}
            onPress={pickImage}
            accessibilityLabel="Select media from gallery"
          >
            <View style={styles.pickerIconCircle}>
              <ImagePlus size={32} color={Palette.primaryStart} />
            </View>
            <Text style={styles.pickerTitle}>Select Photo or Media</Text>
            <Text style={styles.pickerSubtitle}>Tap to choose image from your gallery</Text>
          </TouchableOpacity>
        )}

        {/* Caption Input */}
        <InputField
          label="Caption"
          placeholder="What's happening in Web3? Use #hashtags to index..."
          value={caption}
          onChangeText={setCaption}
          multiline
          numberOfLines={4}
          containerStyle={styles.captionField}
          style={styles.captionInput}
        />

        {/* Gasless Amoy Badge */}
        <AppCard style={styles.gaslessCard} variant="accent">
          <Zap size={22} color={Palette.accentGold} fill={Palette.accentGold} />
          <View style={styles.gaslessInfo}>
            <Text style={styles.gaslessTitle}>Gasless Publishing Active</Text>
            <Text style={styles.gaslessSub}>
              All transactions are sponsored via Pimlico ERC-4337 smart accounts on Polygon Amoy. You pay 0 gas.
            </Text>
          </View>
        </AppCard>

        {/* Advanced Settings */}
        <AppCard style={styles.settingsCard} variant="subtle">
          <View style={styles.settingRow}>
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Allow Comments</Text>
              <Text style={styles.settingHint}>Let followers reply and send Super Comments</Text>
            </View>
            <Switch
              value={allowComments}
              onValueChange={setAllowComments}
              thumbColor={allowComments ? Palette.primaryStart : Palette.textMuted}
              trackColor={{ false: '#222222', true: 'rgba(102, 126, 234, 0.4)' }}
            />
          </View>

          <View style={[styles.settingRow, { marginTop: Spacing.md }]}>
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Show Like Count</Text>
              <Text style={styles.settingHint}>Display total likes count on your post</Text>
            </View>
            <Switch
              value={showLikeCount}
              onValueChange={setShowLikeCount}
              thumbColor={showLikeCount ? Palette.primaryStart : Palette.textMuted}
              trackColor={{ false: '#222222', true: 'rgba(102, 126, 234, 0.4)' }}
            />
          </View>
        </AppCard>

        {/* Upload Progress Indicator */}
        {isUploading ? (
          <View style={styles.progressContainer}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Publishing to Polygon Amoy & IPFS...</Text>
              <Text style={styles.progressPercent}>{uploadProgress}%</Text>
            </View>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
            </View>
          </View>
        ) : null}

        {/* Publish Action Button */}
        <PrimaryButton
          title={isUploading ? 'Publishing...' : 'Publish Post'}
          onPress={onSubmit}
          loading={isUploading}
          disabled={isUploading || (!caption.trim() && !selectedImage)}
          style={styles.publishBtn}
        />
      </ScrollView>

      {/* Success Modal */}
      <Modal
        visible={uploadSuccess}
        onClose={() => {
          resetStatus();
          router.push('/(tabs)');
        }}
        type="success"
        title="Post Published!"
      >
        <View style={styles.modalContent}>
          <CheckCircle2 size={48} color={Palette.success} style={{ marginBottom: Spacing.md }} />
          <Text style={styles.modalSuccessText}>
            Your post has been successfully indexed and shared with the Socio3 community!
          </Text>
          <PrimaryButton
            title="View in Feed"
            onPress={() => {
              resetStatus();
              router.push('/(tabs)');
            }}
            style={{ width: '100%', marginTop: Spacing.xl }}
          />
        </View>
      </Modal>

      {/* Error Toast */}
      {uploadError ? (
        <Toast
          visible={Boolean(uploadError)}
          message={uploadError}
          type="error"
          onDismiss={resetStatus}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
  pickerBox: {
    height: 200,
    borderRadius: Radii.xl,
    borderWidth: 2,
    borderColor: Palette.borderDefault,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceCardGlass,
    marginBottom: Spacing.xl,
  },
  pickerIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  pickerTitle: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.base,
  },
  pickerSubtitle: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  previewContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  removeImageBtn: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionField: {
    marginBottom: Spacing.xl,
  },
  captionInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  gaslessCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  gaslessInfo: {
    flex: 1,
  },
  gaslessTitle: {
    color: Palette.accentGold,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: Typography.sizes.sm,
  },
  gaslessSub: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  settingsCard: {
    marginBottom: Spacing.xl,
    padding: Spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingText: {
    flex: 1,
    marginRight: Spacing.md,
  },
  settingLabel: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  settingHint: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  progressContainer: {
    marginBottom: Spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  progressLabel: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  progressPercent: {
    color: Palette.primaryStart,
    fontFamily: FontFamily.monoMedium,
    fontSize: Typography.sizes.xs,
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.surfaceElevated,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Palette.primaryStart,
  },
  publishBtn: {
    marginTop: Spacing.sm,
  },
  modalContent: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  modalSuccessText: {
    color: Palette.textSecondary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.base,
  },
});
