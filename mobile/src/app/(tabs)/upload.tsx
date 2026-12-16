// mobile/src/app/(tabs)/upload.tsx
// Post Creation Screen with IPFS Upload, AI Suggestions, and Gasless Smart Account Execution

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useUpload } from '@/hooks/useUpload';
import { useAuth } from '@/context/AuthContext';
import { AppCard, PrimaryButton, InputField, Modal, Toast, AuthPrompt } from '@/components/ui';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { FontFamily } from '@/theme/fonts';
import {
  ImagePlus,
  X,
  Zap,
  CheckCircle2,
  Sparkles,
  Hash,
  Video,
} from 'lucide-react-native';

export default function UploadScreen() {
  const {
    selectedMedia,
    caption,
    setCaption,
    allowComments,
    setAllowComments,
    showLikeCount,
    setShowLikeCount,
    pickMedia,
    clearSelectedMedia,
    handleUpload,
    isUploading,
    uploadProgress,
    statusMessage,
    uploadError,
    uploadSuccess,
    publishedPostId,
    aiSuggestions,
    suggestLoading,
    fetchAiSuggestions,
    applyHashtag,
    resetStatus,
  } = useUpload();

  const { isAuthenticated } = useAuth();

  const onSubmit = async () => {
    await handleUpload();
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.screen}>
        <AuthPrompt
          title="Sign In to Create Posts"
          subtitle="You need an active Web3 smart account to upload media to IPFS and publish gasless posts on Polygon Amoy."
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Media Selection / Preview Area */}
        {selectedMedia ? (
          <View style={styles.previewContainer}>
            {selectedMedia.type === 'video' ? (
              <View style={styles.videoPlaceholder}>
                <Video size={48} color={Palette.primaryStart} />
                <Text style={styles.videoFilename}>{selectedMedia.filename}</Text>
                <Text style={styles.videoBadge}>Video Attached</Text>
              </View>
            ) : (
              <Image
                source={{ uri: selectedMedia.uri }}
                style={styles.previewImage}
                contentFit="cover"
                transition={200}
              />
            )}
            <TouchableOpacity
              style={styles.removeImageBtn}
              onPress={clearSelectedMedia}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Remove selected media"
            >
              <X size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.pickerBox}
            activeOpacity={0.8}
            onPress={pickMedia}
            accessibilityLabel="Select media from gallery"
          >
            <View style={styles.pickerIconCircle}>
              <ImagePlus size={32} color={Palette.primaryStart} />
            </View>
            <Text style={styles.pickerTitle}>Select Photo or Video</Text>
            <Text style={styles.pickerSubtitle}>Tap to choose image or video from your gallery</Text>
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

        {/* AI Suggestions Toolbar */}
        <View style={styles.aiHeader}>
          <TouchableOpacity
            style={styles.aiButton}
            onPress={fetchAiSuggestions}
            disabled={suggestLoading}
            activeOpacity={0.7}
          >
            {suggestLoading ? (
              <ActivityIndicator size="small" color={Palette.primaryStart} />
            ) : (
              <Sparkles size={16} color={Palette.primaryStart} />
            )}
            <Text style={styles.aiButtonText}>
              {suggestLoading ? 'Generating...' : 'AI Suggestions'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* AI Suggestion Chips */}
        {aiSuggestions?.hashtags && aiSuggestions.hashtags.length > 0 ? (
          <View style={styles.chipsContainer}>
            <Text style={styles.chipsLabel}>Suggested Tags:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
              {aiSuggestions.hashtags.map((tag, idx) => (
                <TouchableOpacity
                  key={`tag-${idx}`}
                  style={styles.chip}
                  onPress={() => applyHashtag(tag)}
                  activeOpacity={0.7}
                >
                  <Hash size={12} color={Palette.primaryStart} />
                  <Text style={styles.chipText}>{tag.replace(/^#/, '')}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Gasless Amoy Sponsorship Badge */}
        <AppCard style={styles.gaslessCard} variant="accent">
          <Zap size={22} color={Palette.accentGold} fill={Palette.accentGold} />
          <View style={styles.gaslessInfo}>
            <Text style={styles.gaslessTitle}>Gasless Publishing Active</Text>
            <Text style={styles.gaslessSub}>
              Transactions sponsored via Pimlico ERC-4337 smart account on Polygon Amoy. 0 POL gas required.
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
              <Text style={styles.progressLabel}>{statusMessage || 'Publishing to Polygon Amoy...'}</Text>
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
          disabled={isUploading || (!caption.trim() && !selectedMedia)}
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
            Your post {publishedPostId ? `#${publishedPostId} ` : ''}has been confirmed on Polygon Amoy and pinned to IPFS!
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
    height: 190,
    borderRadius: Radii.xl,
    borderWidth: 2,
    borderColor: Palette.borderDefault,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceCardGlass,
    marginBottom: Spacing.lg,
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
    marginBottom: Spacing.lg,
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.surfaceElevated,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  videoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  videoFilename: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.sm,
  },
  videoBadge: {
    color: Palette.primaryStart,
    fontFamily: FontFamily.monoMedium,
    fontSize: Typography.sizes.xs,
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
    marginBottom: Spacing.md,
  },
  captionInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: Spacing.sm,
  },
  aiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: 'rgba(102, 126, 234, 0.3)',
  },
  aiButtonText: {
    color: Palette.primaryStart,
    fontFamily: FontFamily.bodyMedium,
    fontSize: Typography.sizes.xs,
  },
  chipsContainer: {
    marginBottom: Spacing.lg,
  },
  chipsLabel: {
    color: Palette.textMuted,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
    marginBottom: Spacing.xs,
  },
  chipsScroll: {
    flexDirection: 'row',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.surfaceElevated,
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radii.full,
    marginRight: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  chipText: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.bodyRegular,
    fontSize: Typography.sizes.xs,
  },
  gaslessCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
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
    marginBottom: Spacing.lg,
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
