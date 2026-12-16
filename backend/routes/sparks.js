// backend/routes/sparks.js
// Sparks In-App Economy Routes with Privy Authentication & Input Validation

import express from 'express';
import {
  getUserSparks,
  claimWelcomeSparks,
  tipCreatorWithSparks,
  requestWithdrawalToUpi,
  getUserSparksTransactions,
  getTopSupporters
} from '../services/sparksService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

/**
 * Validate standard Ethereum hex address
 */
const isValidAddress = (addr) => typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr.trim());

/**
 * GET /api/sparks/top-supporters/:creatorAddress
 * Query top supporters for a creator
 */
router.get('/top-supporters/:creatorAddress', async (req, res) => {
  try {
    const { creatorAddress } = req.params;
    if (!creatorAddress || !isValidAddress(creatorAddress)) {
      return res.status(400).json({ error: 'Valid creatorAddress is required' });
    }

    const supporters = await getTopSupporters(creatorAddress);
    res.status(200).json({
      success: true,
      creatorAddress: creatorAddress.toLowerCase(),
      supporters
    });
  } catch (err) {
    console.error('[Sparks Route] Error getting top supporters:', err.message);
    res.status(500).json({ error: 'Failed to fetch top supporters' });
  }
});

/**
 * GET /api/sparks/transactions/:address
 * Get user's Sparks transactions
 */
router.get('/transactions/:address', async (req, res) => {
  try {
    const { address } = req.params;
    if (!address || !isValidAddress(address)) {
      return res.status(400).json({ error: 'Valid wallet address is required' });
    }

    const txs = await getUserSparksTransactions(address);
    res.status(200).json(txs);
  } catch (err) {
    console.error('[Sparks Route] Error getting transactions:', err.message);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

/**
 * GET /api/sparks/balance/:address
 * Get current Sparks balance and statistics for a user
 */
router.get('/balance/:address', async (req, res) => {
  try {
    const { address } = req.params;
    if (!address || !isValidAddress(address)) {
      return res.status(400).json({ error: 'Valid wallet address is required' });
    }

    const data = await getUserSparks(address);
    res.status(200).json(data);
  } catch (err) {
    console.error('[Sparks Route] Error getting balance:', err.message);
    res.status(500).json({ error: 'Failed to fetch sparks balance' });
  }
});

/**
 * POST /api/sparks/claim-welcome
 * Claim 50 Free Welcome Sparks (Protected)
 */
router.post('/claim-welcome', requireAuth, async (req, res) => {
  try {
    let targetAddress = req.body.userAddress;

    // If authenticated via Privy and caller didn't provide userAddress or provided smart account,
    // fallback to user's verified primary wallet
    if (!targetAddress && req.user?.allowedWallets?.length > 0) {
      targetAddress = req.user.allowedWallets[0];
    }

    if (!targetAddress || !isValidAddress(targetAddress)) {
      return res.status(400).json({ error: 'Valid userAddress is required' });
    }

    const result = await claimWelcomeSparks(targetAddress);
    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (err) {
    console.error('[Sparks Route] Claim welcome error:', err.message);
    res.status(500).json({ error: 'Failed to claim welcome sparks' });
  }
});

/**
 * POST /api/sparks/tip
 * Tip a creator with Sparks (Protected)
 */
router.post('/tip', requireAuth, async (req, res) => {
  try {
    const {
      toAddress,
      amount,
      postId,
      message,
      fromName,
      toName
    } = req.body;

    let fromAddress = req.body.fromAddress;
    if (!fromAddress && req.user?.allowedWallets?.length > 0) {
      fromAddress = req.user.allowedWallets[0];
    }

    if (!fromAddress || !isValidAddress(fromAddress)) {
      return res.status(400).json({ error: 'Valid fromAddress is required' });
    }

    if (!toAddress || !isValidAddress(toAddress)) {
      return res.status(400).json({ error: 'Valid toAddress is required' });
    }

    const tipAmount = parseInt(amount, 10);
    if (isNaN(tipAmount) || tipAmount <= 0) {
      return res.status(400).json({ error: 'amount must be a positive integer' });
    }

    const result = await tipCreatorWithSparks({
      fromAddress,
      toAddress,
      amount: tipAmount,
      postId,
      message,
      fromName,
      toName
    });

    res.status(200).json(result);
  } catch (err) {
    console.error('[Sparks Route] Tip error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/sparks/withdraw
 * Creator requests payout of Sparks to their UPI ID (Protected)
 */
router.post('/withdraw', requireAuth, async (req, res) => {
  try {
    const {
      sparksAmount,
      upiId,
      userName
    } = req.body;

    let userAddress = req.body.userAddress;
    if (!userAddress && req.user?.allowedWallets?.length > 0) {
      userAddress = req.user.allowedWallets[0];
    }

    if (!userAddress || !isValidAddress(userAddress)) {
      return res.status(400).json({ error: 'Valid userAddress is required' });
    }

    const amount = parseInt(sparksAmount, 10);
    if (isNaN(amount) || amount < 100) {
      return res.status(400).json({ error: 'sparksAmount must be at least 100 Sparks' });
    }

    if (!upiId || !upiId.includes('@')) {
      return res.status(400).json({ error: 'Valid upiId is required' });
    }

    const result = await requestWithdrawalToUpi({
      userAddress,
      sparksAmount: amount,
      upiId,
      userName
    });

    res.status(200).json(result);
  } catch (err) {
    console.error('[Sparks Route] Withdraw error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

export default router;
