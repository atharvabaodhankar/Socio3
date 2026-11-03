// backend/routes/sparks.js
// Sparks In-App Economy Routes

import express from 'express';
import {
  getUserSparks,
  claimWelcomeSparks,
  tipCreatorWithSparks,
  requestWithdrawalToUpi,
  getUserSparksTransactions,
  getTopSupporters
} from '../services/sparksService.js';

const router = express.Router();

/**
 * GET /api/sparks/top-supporters/:creatorAddress
 * Query Firestore spark_transactions for tips received by toAddress == creatorAddress
 * Returns top 3 to 5 supporters with rank (Gold, Silver, Bronze)
 */
router.get('/top-supporters/:creatorAddress', async (req, res) => {
  try {
    const { creatorAddress } = req.params;
    if (!creatorAddress) {
      return res.status(400).json({ error: 'creatorAddress is required' });
    }

    const supporters = await getTopSupporters(creatorAddress);
    res.status(200).json({
      success: true,
      creatorAddress: creatorAddress.toLowerCase(),
      supporters
    });
  } catch (err) {
    console.error('[Sparks Route] Error getting top supporters:', err);
    res.status(500).json({ error: 'Failed to fetch top supporters: ' + err.message });
  }
});

/**
 * GET /api/sparks/transactions/:address
 * Get user's Sparks transactions (tips, purchases, withdrawals, bonuses)
 */
router.get('/transactions/:address', async (req, res) => {
  try {
    const { address } = req.params;
    if (!address) {
      return res.status(400).json({ error: 'Address is required' });
    }

    const txs = await getUserSparksTransactions(address);
    res.status(200).json(txs);
  } catch (err) {
    console.error('[Sparks Route] Error getting transactions:', err);
    res.status(500).json({ error: 'Failed to fetch transactions: ' + err.message });
  }
});

/**
 * GET /api/sparks/balance/:address
 * Get current Sparks balance and statistics for a user
 */
router.get('/balance/:address', async (req, res) => {
  try {
    const { address } = req.params;
    if (!address) {
      return res.status(400).json({ error: 'Address is required' });
    }

    const data = await getUserSparks(address);
    res.status(200).json(data);
  } catch (err) {
    console.error('[Sparks Route] Error getting balance:', err);
    res.status(500).json({ error: 'Failed to fetch sparks balance: ' + err.message });
  }
});

/**
 * POST /api/sparks/claim-welcome
 * Claim 50 Free Welcome Sparks for new profile
 */
router.post('/claim-welcome', async (req, res) => {
  try {
    const { userAddress } = req.body;
    if (!userAddress) {
      return res.status(400).json({ error: 'userAddress is required' });
    }

    const result = await claimWelcomeSparks(userAddress);
    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (err) {
    console.error('[Sparks Route] Claim welcome error:', err);
    res.status(500).json({ error: 'Failed to claim welcome sparks: ' + err.message });
  }
});

/**
 * POST /api/sparks/tip
 * Tip a creator with Sparks (Off-chain instant micro-transaction with zero gas)
 */
router.post('/tip', async (req, res) => {
  try {
    const {
      fromAddress,
      toAddress,
      amount,
      postId,
      message,
      fromName,
      toName
    } = req.body;

    if (!fromAddress || !toAddress || !amount) {
      return res.status(400).json({ error: 'Missing fromAddress, toAddress, or amount' });
    }

    const result = await tipCreatorWithSparks({
      fromAddress,
      toAddress,
      amount,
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
 * Creator requests payout of Sparks to their UPI ID
 */
router.post('/withdraw', async (req, res) => {
  try {
    const {
      userAddress,
      sparksAmount,
      upiId,
      userName
    } = req.body;

    if (!userAddress || !sparksAmount || !upiId) {
      return res.status(400).json({ error: 'Missing userAddress, sparksAmount, or upiId' });
    }

    const result = await requestWithdrawalToUpi({
      userAddress,
      sparksAmount,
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
