import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { mockPostService } from '@/services/mock/mockPostService';
import { mockWalletService } from '@/services/mock/mockWalletService';
import { MockComment } from '@/services/mock/mockData';

export function usePostDetails(postId: string) {
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<MockComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [superTipAmount, setSuperTipAmount] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [fetchedPost, fetchedComments] = await Promise.all([
        mockPostService.getPostById(postId),
        mockPostService.getComments(postId),
      ]);
      setPost(fetchedPost);
      setComments(fetchedComments);
    } catch (err: any) {
      setError(err?.message || 'Failed to load post details');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleLike = async () => {
    if (!post) return;
    try {
      const result = await mockPostService.toggleLike(post.id);
      setPost((prev) =>
        prev ? { ...prev, hasLiked: result.hasLiked, likesCount: result.likesCount } : null
      );
    } catch (err) {
      console.warn('Like error:', err);
    }
  };

  const handleAddComment = async (): Promise<boolean> => {
    if (!commentText.trim()) return false;
    try {
      setIsSubmitting(true);
      setError(null);

      // If tipping with super comment, deduct Sparks
      if (superTipAmount > 0 && post) {
        await mockWalletService.sendSparksTip(post.author, superTipAmount);
      }

      const newComment = await mockPostService.addComment(
        postId,
        commentText.trim(),
        superTipAmount > 0 ? superTipAmount : undefined
      );

      if (superTipAmount > 0) {
        setComments((prev) => [newComment, ...prev]);
      } else {
        setComments((prev) => [...prev, newComment]);
      }

      setPost((prev) =>
        prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : null
      );

      setCommentText('');
      setSuperTipAmount(0);
      return true;
    } catch (err: any) {
      setError(err?.message || 'Failed to post comment');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTipPost = async (amount: number): Promise<boolean> => {
    if (!post || amount <= 0) return false;
    try {
      await mockWalletService.sendSparksTip(post.author, amount);
      return true;
    } catch (err: any) {
      setError(err?.message || 'Failed to send Sparks tip');
      return false;
    }
  };

  return {
    post,
    comments,
    loading,
    error,
    commentText,
    setCommentText,
    superTipAmount,
    setSuperTipAmount,
    isSubmitting,
    handleLike,
    handleAddComment,
    handleTipPost,
    reload: loadDetails,
  };
}

