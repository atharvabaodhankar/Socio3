// mobile/src/services/aiService.ts
// Real AI Suggestion & Post Enrichment Service for Socio3 Mobile

import { apiClient } from './apiClient';

export interface AiSuggestions {
  captions?: string[];
  hashtags?: string[];
  topics?: string[];
}

export const aiService = {
  /**
   * Request AI caption and hashtag suggestions while composing a post (POST /api/ai/suggest)
   */
  async getSuggestions(caption: string, imageHash?: string): Promise<AiSuggestions | null> {
    if (!caption && !imageHash) return null;

    try {
      const res = await apiClient.post<AiSuggestions>(
        '/api/ai/suggest',
        {
          caption: caption || undefined,
          imageHash: imageHash || undefined,
        },
        { timeoutMs: 7000 }
      );

      if (res.ok && res.data) {
        return res.data;
      }
      return null;
    } catch (err) {
      console.warn('[AiService] getSuggestions error:', err);
      return null;
    }
  },

  /**
   * Non-blocking background post enrichment (POST /api/ai/enrich-post)
   */
  async enrichPost(
    postId: string,
    caption: string,
    imageHash?: string,
    authorAddress?: string
  ): Promise<void> {
    if (!postId) return;
    try {
      await apiClient.post(
        '/api/ai/enrich-post',
        {
          postId: String(postId),
          caption,
          imageHash: imageHash || null,
          authorAddress,
        },
        { timeoutMs: 5000 }
      );
    } catch {
      // Non-blocking enrichment
    }
  },
};

