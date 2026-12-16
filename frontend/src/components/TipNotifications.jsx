import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import { 
  getTipMessagesForUser, 
  markTipAsRead, 
  getUnreadTipCount 
} from '../services/tipService';
import { getUserByAddress } from '../services/userMappingService';
import { getUserProfile, getDisplayName } from '../services/profileService';
import { getIPFSUrl } from '../config/pinata';
import { navigateToPost } from '../utils/postNavigation';
import { NETWORK_CONFIG } from '../config/contracts';
import { Loader2, MessageSquare, ExternalLink } from 'lucide-react';
import Modal from './Modal';

const TipNotifications = ({ isOpen, onClose }) => {
  const { account, formatAddress, provider } = useWeb3();
  const navigate = useNavigate();
  const [tips, setTips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [senderProfiles, setSenderProfiles] = useState({});

  useEffect(() => {
    if (isOpen && account) {
      loadTips();
      loadUnreadCount();
    }
  }, [isOpen, account]);

  const loadTips = async () => {
    if (!account) return;
    
    setLoading(true);
    try {
      const tipMessages = await getTipMessagesForUser(account);
      setTips(tipMessages);
      
      // Load sender profiles
      await loadSenderProfiles(tipMessages);
    } catch (error) {
      console.error('Error loading tips:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSenderProfiles = async (tipMessages) => {
    const profiles = {};
    
    for (const tip of tipMessages) {
      if (!profiles[tip.fromAddress]) {
        try {
          // First try Firebase
          let profile = await getUserByAddress(tip.fromAddress);
          
          // If not in Firebase, try blockchain
          if (!profile && provider) {
            const blockchainProfile = await getUserProfile(provider, tip.fromAddress);
            if (blockchainProfile && blockchainProfile.exists) {
              profile = blockchainProfile;
            }
          }
          
          profiles[tip.fromAddress] = profile;
        } catch (error) {
          console.error('Error loading profile for', tip.fromAddress, error);
          profiles[tip.fromAddress] = null;
        }
      }
    }
    
    setSenderProfiles(profiles);
  };

  const loadUnreadCount = async () => {
    if (!account) return;
    
    try {
      console.log('Loading unread count for account:', account);
      const count = await getUnreadTipCount(account);
      console.log('Unread count:', count);
      setUnreadCount(count);
    } catch (error) {
      console.error('Error loading unread count:', error);
    }
  };

  const handleMarkAsRead = async (tipId) => {
    try {
      await markTipAsRead(tipId);
      setTips(tips.map(tip => 
        tip.id === tipId ? { ...tip, read: true } : tip
      ));
      setUnreadCount(Math.max(0, unreadCount - 1));
    } catch (error) {
      console.error('Error marking tip as read:', error);
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Unknown time';
    
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const explorerTxUrl = (hash) =>
    hash && hash !== 'unknown' ? `${NETWORK_CONFIG.blockExplorer}/tx/${hash}` : null;

  const openProfile = (address) => {
    onClose();
    navigate(`/profile/${address}`);
  };

  const cleanMessage = (tip) => {
    // Clean up the old message format for post tips
    if (tip.tipType === 'post' && tip.message.includes('Tipped your post:')) {
      const cleaned = tip.message.replace(/^Tipped your post:\s*"?([^"]*)"?$/, '$1').trim();
      return cleaned === 'Post' || cleaned === '' ? 'Loved your post!' : `"${cleaned}"`;
    }
    return tip.tipType === 'profile' ? `"${tip.message}"` : tip.message;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tip Messages"
      subtitle={unreadCount > 0 ? `${unreadCount} new` : 'Messages from your supporters'}
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <div className="py-10 flex flex-col items-center gap-3 text-white/60">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p className="text-sm">Loading tip messages...</p>
        </div>
      ) : tips.length === 0 ? (
        <div className="py-10 text-center">
          <div className="w-14 h-14 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-6 h-6 text-white/40" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">No tips yet</h3>
          <p className="text-sm text-white/60">Tip messages from your supporters will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tips.map((tip) => {
            const senderProfile = senderProfiles[tip.fromAddress];
            const displayName = senderProfile
              ? getDisplayName(senderProfile, tip.fromAddress)
              : formatAddress(tip.fromAddress);
            const txUrl = explorerTxUrl(tip.transactionHash);

            return (
              <div
                key={tip.id}
                className={`p-4 rounded-xl border transition-colors ${
                  tip.read ? 'bg-white/5 border-white/10' : 'bg-white/10 border-white/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => openProfile(tip.fromAddress)}
                      className="w-11 h-11 shrink-0 bg-white/10 rounded-full flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-white/30 transition-all"
                      aria-label={`Open ${displayName}'s profile`}
                    >
                      {senderProfile?.profileImage ? (
                        <img
                          src={getIPFSUrl(senderProfile.profileImage, 80)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-white font-semibold text-sm">
                          {displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </button>

                    <div className="min-w-0">
                      <button
                        onClick={() => openProfile(tip.fromAddress)}
                        className="block text-white font-medium hover:text-white/80 transition-colors text-left truncate max-w-full"
                      >
                        {displayName}
                      </button>
                      {senderProfile?.username && senderProfile.username !== displayName && (
                        <p className="text-xs text-white/40">@{senderProfile.username}</p>
                      )}
                      <p className="text-xs text-white/40">
                        {formatTimestamp(tip.timestamp)}
                        {tip.tipType === 'post' ? ' · Post tip' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-emerald-400">+{tip.amount} POL</p>
                    {!tip.read && (
                      <button
                        onClick={() => handleMarkAsRead(tip.id)}
                        className="text-xs text-white/60 hover:text-white transition-colors mt-1"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>

                {tip.message && (
                  <p className="mt-3 bg-white/5 rounded-xl px-3 py-2.5 text-sm text-white/80">
                    {cleanMessage(tip)}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-4 text-xs">
                  <button
                    onClick={() => openProfile(tip.fromAddress)}
                    className="text-white/60 hover:text-white transition-colors"
                  >
                    View profile
                  </button>
                  {tip.tipType === 'post' && tip.postId && (
                    <button
                      onClick={() => {
                        onClose();
                        navigateToPost(navigate, tip.postId, tip.toAddress);
                      }}
                      className="text-white/60 hover:text-white transition-colors"
                    >
                      View post
                    </button>
                  )}
                  {txUrl && (
                    <a
                      href={txUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-white/60 hover:text-white transition-colors"
                    >
                      View transaction
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
};

export default TipNotifications;