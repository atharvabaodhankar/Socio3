// mobile/src/hooks/usePostDetails.ts
// Post Details hook connected to The Graph Subgraph & real Sparks tipping

import { useState, useEffect, useCallback } from 'react';
import { Post, Comment } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { sparksService } from '@/services/sparksService';
import { useAuth } from '@/context/AuthContext';

export function usePostDetails(postId: string) {
  const { user, getAccessToken } = useAuth();
  const currentAddress = user?.address || '0xf5caf845421a21d2326f3ba04fb99ed0f75b8465';

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [superTipAmount, setSuperTipAmount] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Attempt to load real on-chain post from The Graph Subgraph
      const graphPost = await theGraphService.getPostById(postId);

      if (graphPost) {
        setPost(graphPost);
      } else {
        setError('Post not found on Polygon Amoy');
      }
    } catch (err: any) {
      console.warn(`[usePostDetails] Subgraph query error for ${postId}:`, err.message);
      setError(err?.message || 'Failed to load post');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleLike = async () => {
    if (!post) return;
    setPost((prev) => {
      if (!prev) return null;
      const currentLikes = prev.likesCount ?? 0;
      return {
        ...prev,
        hasLiked: !prev.hasLiked,
        likesCount: prev.hasLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1,
      };
    });
  };

  const handleAddComment = async (): Promise<boolean> => {
    if (!commentText.trim()) return false;
    try {
      setIsSubmitting(true);
      setError(null);

      // If tipping with super comment, send real Sparks tip
      if (superTipAmount > 0 && post) {
        const token = await getAccessToken();
        await sparksService.tipCreator(
          {
            fromAddress: currentAddress,
            toAddress: post.author,
            amount: superTipAmount,
            postId: post.id,
            message: commentText.trim(),
          },
          token
        );
      }

      const newComment: Comment = {
        id: `comment_${Date.now()}`,
        postId,
        author: currentAddress,
        username: user?.username || 'You',
        avatarUrl: user?.avatarUrl,
        text: commentText.trim(),
        timestamp: Date.now(),
        sparksTip: superTipAmount > 0 ? superTipAmount : undefined,
      };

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
      const token = await getAccessToken();
      const res = await sparksService.tipCreator(
        {
          fromAddress: currentAddress,
          toAddress: post.author,
          amount,
          postId: post.id,
        },
        token
      );
      return res.success;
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
