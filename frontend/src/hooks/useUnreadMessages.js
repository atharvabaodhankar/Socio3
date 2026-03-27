import { useState, useEffect, useMemo } from 'react';
import { subscribeToUnreadCount } from '../services/messageNotificationService';

export const useUnreadMessages = (userAddress, chats) => {
  const [unreadCount, setUnreadCount] = useState(0);

  // Memoize chat IDs to prevent unnecessary re-subscriptions
  const chatIds = useMemo(() => {
    if (!chats || chats.length === 0) return '';
    return chats.map(c => c.id).sort().join(',');
  }, [chats]);

  useEffect(() => {
    if (!userAddress || !chats || chats.length === 0) {
      setUnreadCount(0);
      return;
    }

    const unsubscribe = subscribeToUnreadCount(userAddress, chats, (count) => {
      setUnreadCount(count);
    });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [userAddress, chatIds, chats]);

  return { unreadCount };
};
