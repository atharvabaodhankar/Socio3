// mobile/src/hooks/usePostDetails.ts
// Post Details hook connected through the repository layer

import { useState, useEffect, useCallback } from 'react';
import { Post, Comment } from '@/types/post';
import { postRepository } from '@/repositories/postRepository';
import { commentRepository } from '@/repositories/commentRepository';
import { likeRepository } from '@/repositories/likeRepository';
import { sparksRepository } from '@/repositories/sparksRepository';
import { useAuth } from '@/context/AuthContext';

export function usePostDetails(postId: string) {
  const { user, account, smartAccountClient, getAccessToken } = useAuth();
  // Same address as the Wallet screen and the web app (smart account first),
  // so likes, comments and tips all belong to one identity. Null when signed out.
  const currentAddress = account;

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

      // Load post, comments, on-chain like status, and live count in parallel
      const [graphPost, fetchedComments, hasLikedPost, onChainLikesCount] = await Promise.all([
        postRepository.getPostById(postId),
        commentRepository.getComments(postId),
        currentAddress ? likeRepository.hasLiked(postId, currentAddress) : Promise.resolve(false),
        likeRepository.getLikesCount(postId),
      ]);

      if (graphPost) {
        setPost({
          ...graphPost,
          hasLiked: hasLikedPost,
          likesCount: onChainLikesCount > 0 ? onChainLikesCount : graphPost.likesCount,
        });
      } else {
        setError('Post not found on Polygon Amoy');
      }

      setComments(fetchedComments);
    } catch (err: any) {
      console.warn(`[usePostDetails] Error for ${postId}:`, err.message);
      setError(err?.message || 'Failed to load post');
    } finally {
      setLoading(false);
    }
  }, [postId, currentAddress]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  // Real-time Firestore comments listener with automatic cleanup
  useEffect(() => {
    if (!postId) return;

    const unsubscribe = commentRepository.subscribeToComments(postId, (realTimeComments) => {
      setComments(realTimeComments);
      setPost((prev) => (prev ? { ...prev, commentsCount: realTimeComments.length } : null));
    });

    return () => {
      unsubscribe();
    };
  }, [postId]);

  const handleLike = async () => {
    if (!post) return;
    if (!currentAddress) {
      setError('Please sign in to like posts');
      return;
    }
    const currentLikes = post.likesCount ?? 0;
    const wasLiked = Boolean(post.hasLiked);
    const nextLiked = !wasLiked;
    const nextLikes = nextLiked ? currentLikes + 1 : Math.max(0, currentLikes - 1);

    // 1. Optimistic UI update
    setPost((prev) =>
      prev
        ? {
            ...prev,
            hasLiked: nextLiked,
            likesCount: nextLikes,
          }
        : null
    );

    // 2. Dispatch to repository with automatic rollback on error
    try {
      await likeRepository.toggleLike(
        post.id,
        wasLiked,
        currentAddress,
        smartAccountClient,
        post.author,
        {
          caption: post.caption,
          imageUrl: post.imageUrl,
        }
      );
    } catch (err) {
      console.warn(`[usePostDetails] handleLike failed for #${post.id}, rolling back:`, err);
      setPost((prev) =>
        prev
          ? {
              ...prev,
              hasLiked: wasLiked,
              likesCount: currentLikes,
            }
          : null
      );
    }
  };

  const handleAddComment = async (): Promise<boolean> => {
    if (!commentText.trim()) return false;
    if (!currentAddress) {
      setError('Please sign in to comment');
      return false;
    }
    try {
      setIsSubmitting(true);
      setError(null);

      // If tipping with super comment, send real Sparks tip
      if (superTipAmount > 0 && post) {
        const token = await getAccessToken();
        await sparksRepository.tipCreator(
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

      const newComment = await commentRepository.addComment(
        postId,
        currentAddress,
        commentText.trim(),
        user?.username || 'You',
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
    if (!currentAddress) {
      setError('Please sign in to send Sparks');
      return false;
    }
    try {
      const token = await getAccessToken();
      const res = await sparksRepository.tipCreator(
        {
          fromAddress: currentAddress,
          toAddress: post.author,
          amount,
          postId: post.id,
        },
        token
      );
      if (!res.success) {
        setError(res.error || 'Failed to send Sparks tip');
        return false;
      }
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
