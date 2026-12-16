// mobile/src/hooks/useUpload.ts
// Real Upload hook connected to IPFS upload, AI suggestions, and gasless PostContract creation

import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { postRepository } from '@/repositories/postRepository';
import { aiService, AiSuggestions } from '@/services/aiService';
import { useAuth } from '@/context/AuthContext';

export interface SelectedMedia {
  uri: string;
  type: 'image' | 'video';
  filename: string;
  width?: number;
  height?: number;
}

export function useUpload() {
  const { smartAccountClient } = useAuth();
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [showLikeCount, setShowLikeCount] = useState(true);

  // Upload Progress & State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [publishedPostId, setPublishedPostId] = useState<string | null>(null);

  // AI Suggestions
  const [aiSuggestions, setAiSuggestions] = useState<AiSuggestions | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const pickMedia = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Permission to access photos & videos is required to create a post.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: true,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const isVideo = asset.type === 'video' || asset.uri.endsWith('.mp4') || asset.uri.endsWith('.mov');
        const filename = asset.fileName || (isVideo ? `video_${Date.now()}.mp4` : `photo_${Date.now()}.jpg`);

        setSelectedMedia({
          uri: asset.uri,
          type: isVideo ? 'video' : 'image',
          filename,
          width: asset.width,
          height: asset.height,
        });
        setUploadError(null);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to select media from gallery');
    }
  };

  const clearSelectedMedia = () => {
    setSelectedMedia(null);
  };

  const fetchAiSuggestions = async () => {
    if (!caption.trim() && !selectedMedia) {
      setUploadError('Add some text or select media first to get AI suggestions.');
      return;
    }

    try {
      setSuggestLoading(true);
      const suggestions = await aiService.getSuggestions(caption);
      if (suggestions) {
        setAiSuggestions(suggestions);
      } else {
        // Fallback default suggestions for Web3 social
        setAiSuggestions({
          hashtags: ['#Socio3', '#Web3', '#Polygon', '#Amoy'],
          topics: ['Decentralized Social', 'Crypto', 'NFTs'],
        });
      }
    } catch (err: any) {
      console.warn('[useUpload] AI suggest notice:', err);
    } finally {
      setSuggestLoading(false);
    }
  };

  const applyHashtag = (hashtag: string) => {
    const cleanTag = hashtag.startsWith('#') ? hashtag : `#${hashtag}`;
    setCaption((prev) => (prev ? `${prev.trim()} ${cleanTag}` : cleanTag));
  };

  const handleUpload = async (): Promise<boolean> => {
    if (!caption.trim() && !selectedMedia) {
      setUploadError('Please add a caption or select media to publish.');
      return false;
    }

    if (!smartAccountClient) {
      setUploadError('Smart account is not connected. Please log in.');
      return false;
    }

    try {
      setIsUploading(true);
      setUploadError(null);
      setUploadProgress(10);
      setStatusMessage('Preparing post payload...');

      const result = await postRepository.createPost({
        mediaUri: selectedMedia?.uri || null,
        caption: caption.trim(),
        smartAccountClient,
        onProgress: (step, percent) => {
          setStatusMessage(step);
          setUploadProgress(percent);
        },
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to publish post');
      }

      setPublishedPostId(result.postId || null);
      setUploadSuccess(true);
      setUploadProgress(100);
      setStatusMessage('Post published successfully!');

      // Reset form
      setCaption('');
      setSelectedMedia(null);
      setAiSuggestions(null);
      return true;
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to publish post');
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const resetStatus = () => {
    setUploadSuccess(false);
    setUploadError(null);
    setUploadProgress(0);
    setStatusMessage('');
  };

  return {
    selectedMedia,
    selectedImage: selectedMedia?.uri || null, // Backwards compatibility for UI
    caption,
    setCaption,
    allowComments,
    setAllowComments,
    showLikeCount,
    setShowLikeCount,
    pickMedia,
    pickImage: pickMedia, // Backwards compatibility alias
    clearSelectedMedia,
    clearSelectedImage: clearSelectedMedia, // Backwards compatibility alias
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
  };
}
