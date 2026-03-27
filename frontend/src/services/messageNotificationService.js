import { db } from '../config/firebase';
import { 
  collection, 
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  serverTimestamp,
  updateDoc,
  Timestamp,
  orderBy
} from 'firebase/firestore';

const MESSAGE_READ_STATUS_COLLECTION = 'messageReadStatus';

// Mark a chat as read for a user
export const markChatAsRead = async (userAddress, chatId) => {
  try {
    const readStatusRef = doc(db, MESSAGE_READ_STATUS_COLLECTION, `${userAddress.toLowerCase()}_${chatId}`);
    
    // Use current timestamp to avoid serverTimestamp placeholder issues
    const now = Timestamp.now();
    
    const readStatusData = {
      userAddress: userAddress.toLowerCase(),
      chatId,
      lastReadAt: now,
      updatedAt: now
    };
    
    await setDoc(readStatusRef, readStatusData, { merge: true });
  } catch (error) {
    console.error('[MessageNotification] Error marking chat as read:', error);
    throw error;
  }
};

// Get last read timestamp for a chat
export const getLastReadTimestamp = async (userAddress, chatId) => {
  try {
    const readStatusRef = doc(db, MESSAGE_READ_STATUS_COLLECTION, `${userAddress.toLowerCase()}_${chatId}`);
    const readStatusDoc = await getDoc(readStatusRef);
    
    if (readStatusDoc.exists()) {
      return readStatusDoc.data().lastReadAt;
    }
    return null;
  } catch (error) {
    console.error('Error getting last read timestamp:', error);
    return null;
  }
};

// Subscribe to unread message count for a user
export const subscribeToUnreadCount = (userAddress, chatsData, callback) => {
  if (!userAddress || !chatsData || chatsData.length === 0) {
    callback(0);
    return () => {};
  }

  try {
    const unsubscribers = [];
    let unreadCounts = {};
    const lastReadCache = {}; // Cache to avoid repeated Firebase reads
    let readyChats = new Set(); // Track which chats have loaded read status

    const calculateTotal = () => {
      const totalUnread = Object.values(unreadCounts).reduce((sum, count) => sum + count, 0);
      callback(totalUnread);
    };

    chatsData.forEach(chat => {
      // Subscribe to read status FIRST to ensure it's loaded before counting messages
      const readStatusRef = doc(db, MESSAGE_READ_STATUS_COLLECTION, `${userAddress.toLowerCase()}_${chat.id}`);
      const readStatusUnsubscribe = onSnapshot(readStatusRef, (readDoc) => {
        if (readDoc.exists()) {
          lastReadCache[chat.id] = readDoc.data().lastReadAt;
        } else {
          lastReadCache[chat.id] = null;
        }
        readyChats.add(chat.id);
      });

      // Subscribe to messages in this chat's subcollection
      const messagesRef = collection(db, 'chats', chat.id, 'messages');
      const messagesQuery = query(
        messagesRef,
        orderBy('timestamp', 'desc')
      );

      const messagesUnsubscribe = onSnapshot(messagesQuery, (snapshot) => {
        // Wait for read status to be loaded before counting
        if (!readyChats.has(chat.id)) {
          return;
        }

        // Use cached last read timestamp
        const lastReadTimestamp = lastReadCache[chat.id];
        
        // Count unread messages (messages from others after last read)
        let unreadInChat = 0;
        snapshot.forEach((doc) => {
          const message = doc.data();
          const isFromOther = message.sender?.toLowerCase() !== userAddress.toLowerCase();
          
          // If no last read timestamp, count all messages from others
          if (!lastReadTimestamp) {
            if (isFromOther) {
              unreadInChat++;
            }
          } else {
            // Only count messages that came after last read
            const messageTime = message.timestamp?.toMillis ? message.timestamp.toMillis() : Date.now();
            const lastReadTime = lastReadTimestamp.toMillis ? lastReadTimestamp.toMillis() : 0;
            const isUnread = messageTime > lastReadTime;
            
            if (isFromOther && isUnread) {
              unreadInChat++;
            }
          }
        });

        unreadCounts[chat.id] = unreadInChat;
        calculateTotal();
      });

      unsubscribers.push(readStatusUnsubscribe);
      unsubscribers.push(messagesUnsubscribe);
    });

    // Return cleanup function
    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  } catch (error) {
    console.error('[MessageNotification] Error subscribing to unread count:', error);
    callback(0);
    return () => {};
  }
};

// Get unread count for a specific chat
export const getUnreadCountForChat = async (userAddress, chatId, messages) => {
  try {
    const lastReadTimestamp = await getLastReadTimestamp(userAddress, chatId);
    
    if (!lastReadTimestamp) {
      // If never read, count all messages from others
      return messages.filter(msg => 
        msg.sender?.toLowerCase() !== userAddress.toLowerCase()
      ).length;
    }

    // Count messages from others after last read
    return messages.filter(msg => {
      const isFromOther = msg.sender?.toLowerCase() !== userAddress.toLowerCase();
      const isUnread = msg.timestamp && msg.timestamp.toMillis() > lastReadTimestamp.toMillis();
      return isFromOther && isUnread;
    }).length;
  } catch (error) {
    console.error('Error getting unread count for chat:', error);
    return 0;
  }
};
