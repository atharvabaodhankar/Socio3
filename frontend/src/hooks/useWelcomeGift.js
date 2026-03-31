import { useState, useEffect } from 'react';
import { checkUserNeedsPOL, requestTestPOLAdmin } from '../services/faucetService';
import { hasUserBeenWelcomed, markUserAsWelcomed } from '../services/firebaseService';
import { NETWORK_CONFIG } from '../config/contracts';

export const useWelcomeGift = (provider, userAddress) => {
  const [showWelcomeGift, setShowWelcomeGift] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);
  const [giftResult, setGiftResult] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const checkAndGiftUser = async () => {
      if (!provider || !userAddress || hasChecked || isProcessing) return;

      try {
        setIsProcessing(true);
        const chainId = NETWORK_CONFIG.chainId;
        
        // Check if user has been welcomed before using Firebase
        const hasBeenWelcomed = await hasUserBeenWelcomed(userAddress, chainId);
        
        if (hasBeenWelcomed) {
          console.log(`[WelcomeGift] User already welcomed on chain ${chainId}:`, userAddress);
          setHasChecked(true);
          setIsProcessing(false);
          return;
        }

        console.log('[WelcomeGift] New user detected, checking balance...');

        // Check if user needs POL
        const needsPOL = await checkUserNeedsPOL(provider, userAddress);
        
        if (needsPOL) {
          console.log('[WelcomeGift] User needs POL, sending welcome gift automatically...');
          
          // Automatically send POL to the new user
          const result = await requestTestPOLAdmin(userAddress);
          setGiftResult(result);
          
          // Mark user as welcomed in Firebase with gift result
          await markUserAsWelcomed(userAddress, result, chainId);
          
          if (result.success) {
            console.log(`[WelcomeGift] Gift sent successfully on chain ${chainId}:`, result);
            // Show the success modal
            setShowWelcomeGift(true);
          } else {
            console.error(`[WelcomeGift] Failed to send gift on chain ${chainId}:`, result.error);
            // Still show modal so user knows we tried
            setShowWelcomeGift(true);
          }
        } else {
          // Mark as welcomed even if they don't need POL
          await markUserAsWelcomed(userAddress, { success: false, reason: 'sufficient_balance' }, chainId);
          console.log(`[WelcomeGift] User has sufficient balance on chain ${chainId}, marked as welcomed`);
        }
        
        setHasChecked(true);
      } catch (error) {
        console.error('[WelcomeGift] Error processing new user:', error);
        // Mark as welcomed to prevent retry loops on error
        const chainId = NETWORK_CONFIG.chainId;
        await markUserAsWelcomed(userAddress, { success: false, error: error.message }, chainId);
        setHasChecked(true);
      } finally {
        setIsProcessing(false);
      }
    };

    // Delay check to ensure wallet is fully connected
    const timer = setTimeout(checkAndGiftUser, 2000);
    
    return () => clearTimeout(timer);
  }, [provider, userAddress, hasChecked, isProcessing]);

  const handleGiftReceived = (result) => {
    // This is now handled automatically in the useEffect
    setGiftResult(result);
  };

  const handleCloseGift = async () => {
    setShowWelcomeGift(false);
    
    // Ensure user is marked as welcomed if not already done
    if (userAddress) {
      const chainId = NETWORK_CONFIG.chainId;
      const hasBeenWelcomed = await hasUserBeenWelcomed(userAddress, chainId);
      if (!hasBeenWelcomed) {
        await markUserAsWelcomed(userAddress, giftResult, chainId);
      }
    }
  };

  return {
    showWelcomeGift,
    giftResult,
    isProcessing,
    handleGiftReceived,
    handleCloseGift
  };
};