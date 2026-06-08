const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/**
 * Logs a user interaction with a post to build the User Interest Profile on the backend.
 * @param {string} userAddress - User's wallet address.
 * @param {string|number} postId - On-chain post ID.
 * @param {string} interactionType - 'view' | 'like' | 'comment' | 'tip'
 */
export const logInteraction = async (userAddress, postId, interactionType) => {
  if (!userAddress || !postId) return;

  try {
    const response = await fetch(`${SERVER_URL}/api/feed/interaction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userAddress: userAddress.toLowerCase(),
        postId: String(postId),
        interactionType,
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      console.warn('[Interaction API] Warning logging interaction:', data.error);
    }
  } catch (error) {
    console.error('[Interaction Service] Error logging interaction:', error.message);
  }
};
