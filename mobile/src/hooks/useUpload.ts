// mobile/src/hooks/useUpload.ts
// Upload hook connected to real IPFS upload & Pinata pinning service

import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { ipfsService } from '@/services/ipfsService';
import { mockPostService } from '@/services/mock/mockPostService';

export function useUpload() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Permission to access photos is required to upload media.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedImage(result.assets[0].uri);
        setUploadError(null);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to pick image');
    }
  };

  const clearSelectedImage = () => {
    setSelectedImage(null);
  };

  const handleUpload = async (): Promise<boolean> => {
    if (!caption.trim() && !selectedImage) {
      setUploadError('Please add a caption or select an image to post.');
      return false;
    }

    try {
      setIsUploading(true);
      setUploadError(null);
      setUploadProgress(20);

      let ipfsHash = '';
      if (selectedImage) {
        // Real IPFS upload and server-side NSFW moderation check
        setUploadProgress(50);
        const uploadResult = await ipfsService.uploadMedia(selectedImage);

        if (!uploadResult.success) {
          throw new Error(uploadResult.error || 'Failed to pin image to IPFS');
        }

        ipfsHash = uploadResult.ipfsHash || '';
        setUploadProgress(85);
      }

      // Record post locally / optimistically
      await mockPostService.createPost(caption, selectedImage || undefined);
      setUploadProgress(100);
      setUploadSuccess(true);

      // Reset form
      setCaption('');
      setSelectedImage(null);
      return true;
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to create post');
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const resetStatus = () => {
    setUploadSuccess(false);
    setUploadError(null);
    setUploadProgress(0);
  };

  return {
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
  };
}
